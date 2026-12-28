import crypto from 'node:crypto';
import { Router } from 'express';
import { db, sanitizeUser } from '../db/repository.js';
import { requireAuth } from '../utils/auth.js';
import {
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  consumeOAuthState,
  createOAuthState,
  deleteSessionToken,
  getRedirectUri,
  getSessionToken,
  isAllowedRequestOrigin,
  renderOAuthCallbackHtml,
  saveSessionToken,
} from '../utils/oauthHelpers.js';

const LINKEDIN_AUTHORIZE_URL = 'https://www.linkedin.com/oauth/v2/authorization';
const LINKEDIN_TOKEN_URL = 'https://www.linkedin.com/oauth/v2/accessToken';
const LINKEDIN_USERINFO_URL = 'https://api.linkedin.com/v2/userinfo';
const LINKEDIN_SCOPE = 'openid profile email';

const COOKIE_BASE = {
  httpOnly: true,
  secure: true,
  sameSite: 'none',
};

const SESSION_COOKIE_OPTIONS = { ...COOKIE_BASE, path: '/' };
const STATE_COOKIE_OPTIONS = { ...COOKIE_BASE, path: '/auth/callback' };

async function fetchLinkedInProfile(accessToken) {
  const resp = await fetch(LINKEDIN_USERINFO_URL, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!resp.ok) {
    throw new Error(`LinkedIn API returned HTTP ${resp.status}`);
  }
  const profile = await resp.json();
  return {
    linkedinId: profile.sub || '',
    name: profile.name || [profile.given_name, profile.family_name].filter(Boolean).join(' '),
    email: profile.email || '',
    picture: profile.picture || '',
    locale: typeof profile.locale === 'string' ? profile.locale : profile.locale?.country || '',
  };
}

const router = Router();

router.get('/api/auth/linkedin/status', (req, res) => {
  const configured = Boolean(
    process.env.LINKEDIN_CLIENT_ID && process.env.LINKEDIN_CLIENT_SECRET
  );
  const sid = req.cookies?.[SESSION_COOKIE_NAME];
  const connected = Boolean(getSessionToken(sid));
  res.json({
    configured,
    connected,
    redirectUri: getRedirectUri('/auth/callback'),
  });
});

router.get('/api/auth/url', (_req, res) => {
  const clientId = (process.env.LINKEDIN_CLIENT_ID || '').trim();
  if (!clientId) {
    res.status(400).json({
      error:
        'LinkedIn API credentials are not configured yet. Add LINKEDIN_CLIENT_ID and LINKEDIN_CLIENT_SECRET in Settings > Secrets.',
    });
    return;
  }

  const { state, nonce } = createOAuthState();
  res.cookie(STATE_COOKIE_NAME, nonce, {
    ...STATE_COOKIE_OPTIONS,
    maxAge: 10 * 60 * 1000,
  });

  const params = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: getRedirectUri('/auth/callback'),
    scope: LINKEDIN_SCOPE,
    state,
  });

  res.json({ url: `${LINKEDIN_AUTHORIZE_URL}?${params.toString()}` });
});

router.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
  const error = typeof req.query.error === 'string' ? req.query.error : undefined;
  const errorDesc =
    typeof req.query.error_description === 'string' ? req.query.error_description : undefined;
  const code = typeof req.query.code === 'string' ? req.query.code : undefined;
  const state = typeof req.query.state === 'string' ? req.query.state : undefined;
  const stateNonce = req.cookies?.[STATE_COOKIE_NAME];

  res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_OPTIONS);

  if (error || !code || !consumeOAuthState(state, stateNonce)) {
    const rawMsg = (errorDesc || error || 'Invalid or expired OAuth state')
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'")
      .replace(/&amp;/g, '&');
    const friendlyMsg = /scope\s+["']?openid["']?\s+is not authorized/i.test(rawMsg)
      ? 'Scope "openid" is not authorized for your LinkedIn app. Open the LinkedIn Developer Portal → your app → Products tab, and request access to "Sign In with LinkedIn using OpenID Connect".'
      : rawMsg;
    res
      .status(400)
      .type('html')
      .send(renderOAuthCallbackHtml(false, friendlyMsg));
    return;
  }

  try {
    const tokenResp = await fetch(LINKEDIN_TOKEN_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: getRedirectUri('/auth/callback'),
        client_id: process.env.LINKEDIN_CLIENT_ID || '',
        client_secret: process.env.LINKEDIN_CLIENT_SECRET || '',
      }),
    });

    const tokenData = await tokenResp.json();
    if (!tokenResp.ok || !tokenData.access_token) {
      throw new Error(tokenData.error_description || tokenData.error || 'Token exchange failed');
    }

    const sessionId = crypto.randomBytes(32).toString('hex');
    saveSessionToken(sessionId, tokenData.access_token);
    res.cookie(SESSION_COOKIE_NAME, sessionId, {
      ...SESSION_COOKIE_OPTIONS,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.type('html').send(renderOAuthCallbackHtml(true));
  } catch (err) {
    console.error('LinkedIn OAuth callback error:', err);
    res.status(500).type('html').send(renderOAuthCallbackHtml(false, 'LinkedIn token exchange failed'));
  }
});

router.get('/api/auth/status', (req, res) => {
  const sid = req.cookies?.[SESSION_COOKIE_NAME];
  res.json({ connected: Boolean(getSessionToken(sid)) });
});

router.get('/api/auth/linkedin/profile', async (req, res) => {
  const sid = req.cookies?.[SESSION_COOKIE_NAME];
  const accessToken = getSessionToken(sid);
  if (!accessToken) {
    res.status(401).json({ error: 'LinkedIn is not connected.' });
    return;
  }

  try {
    const profile = await fetchLinkedInProfile(accessToken);
    res.json({ profile });
  } catch (err) {
    console.error('LinkedIn profile fetch error:', err);
    res.status(500).json({ error: 'Unable to fetch LinkedIn profile. Try reconnecting.' });
  }
});

router.post('/api/auth/linkedin/import', requireAuth, async (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }

  const sid = req.cookies?.[SESSION_COOKIE_NAME];
  const accessToken = getSessionToken(sid);
  if (!accessToken) {
    res.status(401).json({ error: 'Connect your LinkedIn account first.' });
    return;
  }

  try {
    const profile = await fetchLinkedInProfile(accessToken);
    const updated = await db.updateUser(req.user._id, {
      name: profile.name || req.user.name,
      avatarUrl: profile.picture || req.user.avatarUrl,
      linkedinId: profile.linkedinId || req.user.linkedinId,
      linkedinConnected: true,
      linkedinImportedAt: new Date().toISOString(),
    });

    res.json({
      user: updated ? sanitizeUser(updated) : sanitizeUser(req.user),
      imported: {
        name: profile.name,
        email: profile.email,
        picture: profile.picture,
      },
    });
  } catch (err) {
    console.error('LinkedIn profile import error:', err);
    res.status(500).json({ error: 'Failed to import profile from LinkedIn.' });
  }
});

router.post('/api/auth/logout', (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const sid = req.cookies?.[SESSION_COOKIE_NAME];
  deleteSessionToken(sid);
  res.clearCookie(SESSION_COOKIE_NAME, SESSION_COOKIE_OPTIONS);
  res.json({ ok: true });
});

export default router;
