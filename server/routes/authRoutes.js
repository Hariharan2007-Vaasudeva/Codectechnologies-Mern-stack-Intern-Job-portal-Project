import crypto from 'node:crypto';
import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { db, sanitizeUser } from '../db/repository.js';
import {
  hashPassword,
  requireAuth,
  safeUrl,
  signAuthToken,
  timingSafeEqualStr,
  verifyPassword,
} from '../utils/auth.js';

const router = Router();

const ALLOWED_AVATAR_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_AVATAR_BYTES = 1.5 * 1024 * 1024;

const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_AVATAR_BYTES },
});

function detectImageMime(buffer) {
  if (!buffer || buffer.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return 'image/png';
  }
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  // WEBP: "RIFF"...."WEBP"
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Enter a valid email address').max(120),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  role: z.enum(['candidate', 'employer']).default('candidate'),
  companyName: z.string().trim().max(100).optional(),
  headline: z.string().trim().max(120).optional(),
  location: z.preprocess(
    (v) => (typeof v === 'string' ? v.trim() : ''),
    z.string().min(2, 'Please select a location').max(80)
  ),
});

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').max(120),
  password: z.string().min(1, 'Password is required').max(128),
});

const profileUpdateSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  headline: z.string().trim().max(120).optional(),
  location: z.string().trim().max(80).optional(),
  companyName: z.string().trim().max(100).optional(),
  companyWebsite: z.string().trim().max(200).optional(),
  bio: z.string().trim().max(1500).optional(),
  skills: z.array(z.string().trim().min(1).max(40)).max(40).optional(),
  experienceYears: z.number().min(0).max(50).optional(),
  linkedinUrl: z.string().trim().max(200).optional(),
});

const adminSetupSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(120),
  password: z.string().min(8, 'Admin password must be at least 8 characters').max(128),
});

const adminPasscodeSchema = z.object({
  email: z.string().trim().email().max(120),
  passcode: z.string().min(1).max(200),
});

router.post('/register', async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration data.' });
    return;
  }

  const { name, email, password, role, companyName, headline, location } = parsed.data;
  const existing = await db.findUserByEmail(email);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const passwordHash = await hashPassword(password);
  const user = await db.createUser({
    name,
    email,
    passwordHash,
    role,
    headline: headline || (role === 'employer' ? 'Hiring Team' : ''),
    location: location || '',
    companyName: companyName || '',
    companyWebsite: '',
    skills: [],
    experienceYears: 0,
    bio: '',
    avatarUrl: '',
    linkedinId: '',
    linkedinUrl: '',
    linkedinConnected: false,
    linkedinImportedAt: null,
    status: 'active',
  });

  const token = signAuthToken(user);
  res.status(201).json({ token, user: sanitizeUser(user) });
});

router.post('/login', async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid credentials.' });
    return;
  }

  const { email, password } = parsed.data;
  const user = await db.findUserByEmail(email);
  if (!user) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  if (user.status !== 'active') {
    res.status(403).json({ error: 'Your account is suspended. Please contact an administrator.' });
    return;
  }

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const token = signAuthToken(user);
  res.json({ token, user: sanitizeUser(user) });
});

router.get('/me', requireAuth, async (req, res) => {
  const resume = await db.findResumeByUserId(req.user._id);
  res.json({ user: sanitizeUser(req.user), resume });
});

router.put('/profile', requireAuth, async (req, res) => {
  const parsed = profileUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile update.' });
    return;
  }

  const patch = { ...parsed.data };
  if (typeof patch.companyWebsite === 'string') {
    patch.companyWebsite = safeUrl(patch.companyWebsite);
  }
  if (typeof patch.linkedinUrl === 'string') {
    patch.linkedinUrl = safeUrl(patch.linkedinUrl);
  }

  const updated = await db.updateUser(req.user._id, patch);
  if (!updated) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  res.json({ user: sanitizeUser(updated) });
});

router.post('/avatar', requireAuth, (req, res) => {
  avatarUpload.single('avatar')(req, res, async (err) => {
    if (err) {
      const msg =
        err.code === 'LIMIT_FILE_SIZE'
          ? 'Profile image must be 1.5 MB or smaller.'
          : 'Could not process uploaded image.';
      res.status(400).json({ error: msg });
      return;
    }

    const file = req.file;
    if (!file || !file.buffer) {
      res.status(400).json({ error: 'Please select a PNG, JPG, or WEBP image.' });
      return;
    }

    const detectedMime = detectImageMime(file.buffer);
    if (!detectedMime || !ALLOWED_AVATAR_MIMES.has(detectedMime)) {
      res.status(400).json({ error: 'Only PNG, JPG, and WEBP images are supported.' });
      return;
    }

    const dataUrl = `data:${detectedMime};base64,${file.buffer.toString('base64')}`;
    const updated = await db.updateUser(req.user._id, { avatarUrl: dataUrl });
    if (!updated) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    res.json({ user: sanitizeUser(updated) });
  });
});

router.delete('/avatar', requireAuth, async (req, res) => {
  const updated = await db.updateUser(req.user._id, { avatarUrl: '' });
  if (!updated) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  res.json({ user: sanitizeUser(updated) });
});

router.get('/admin/status', async (_req, res) => {
  const envPasscodeSet = Boolean((process.env.ADMIN_PASSCODE || '').trim());
  const adminCount = await db.countAdmins();
  res.json({
    envPasscodeConfigured: envPasscodeSet,
    needsFirstRunSetup: !envPasscodeSet && adminCount === 0,
    hasClaimedAdmin: adminCount > 0,
  });
});

router.post('/admin/setup', async (req, res) => {
  const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
  if (envPasscode) {
    res.status(403).json({
      error: 'ADMIN_PASSCODE is configured on the server. Use Admin passcode sign-in instead.',
    });
    return;
  }

  const existingAdmins = await db.countAdmins();
  if (existingAdmins > 0) {
    res.status(403).json({
      error: 'An administrator account has already been claimed. Sign in with your admin email and password.',
    });
    return;
  }

  const parsed = adminSetupSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid admin setup input.' });
    return;
  }

  const { name, email, password } = parsed.data;
  const existingUser = await db.findUserByEmail(email);
  const passwordHash = await hashPassword(password);

  let adminUser;
  if (existingUser) {
    adminUser = await db.updateUser(existingUser._id, {
      name,
      role: 'admin',
      passwordHash,
      status: 'active',
    });
  } else {
    adminUser = await db.createUser({
      name,
      email,
      passwordHash,
      role: 'admin',
      headline: 'Portal Administrator',
      location: '',
      companyName: 'SGH Tech',
      companyWebsite: '',
      skills: [],
      experienceYears: 0,
      bio: '',
      avatarUrl: '',
      linkedinId: '',
      linkedinUrl: '',
      linkedinConnected: false,
      linkedinImportedAt: null,
      status: 'active',
    });
  }

  if (!adminUser) {
    res.status(500).json({ error: 'Failed to initialize admin account.' });
    return;
  }

  await db.addModerationLog({
    adminId: adminUser._id,
    adminEmail: adminUser.email,
    action: 'admin_claimed',
    targetType: 'system',
    targetId: adminUser._id,
    targetLabel: adminUser.email,
    reason: 'Initial administrator account claimed via first-run setup.',
  });

  const token = signAuthToken(adminUser);
  res.status(201).json({ token, user: sanitizeUser(adminUser) });
});

router.post('/admin/passcode-login', async (req, res) => {
  const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
  if (!envPasscode) {
    res.status(400).json({ error: 'ADMIN_PASSCODE is not configured on the server.' });
    return;
  }

  const parsed = adminPasscodeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Email and admin passcode are required.' });
    return;
  }

  if (!timingSafeEqualStr(parsed.data.passcode, envPasscode)) {
    res.status(401).json({ error: 'Invalid admin passcode.' });
    return;
  }

  let adminUser = await db.findUserByEmail(parsed.data.email);
  if (!adminUser) {
    const randomHash = await hashPassword(crypto.randomBytes(24).toString('hex'));
    adminUser = await db.createUser({
      name: 'Portal Administrator',
      email: parsed.data.email,
      passwordHash: randomHash,
      role: 'admin',
      headline: 'Portal Administrator',
      location: '',
      companyName: 'SGH Tech',
      companyWebsite: '',
      skills: [],
      experienceYears: 0,
      bio: '',
      avatarUrl: '',
      linkedinId: '',
      linkedinUrl: '',
      linkedinConnected: false,
      linkedinImportedAt: null,
      status: 'active',
    });
  } else if (adminUser.role !== 'admin') {
    adminUser = await db.updateUser(adminUser._id, { role: 'admin', status: 'active' });
  }

  if (!adminUser) {
    res.status(500).json({ error: 'Failed to authenticate admin.' });
    return;
  }

  const token = signAuthToken(adminUser);
  res.json({ token, user: sanitizeUser(adminUser) });
});

export default router;
