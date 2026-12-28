import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Check, ExternalLink, FileText, Linkedin, LogOut, RefreshCw, Trash2, User } from 'lucide-react';
import { apiRequest } from '../lib/api.js';
import { formatDateShort, matchToneClass, statusLabel, statusTextClass } from '../lib/format.js';
import { ALL_LOCATIONS } from '../lib/locations.js';

export function CandidateDashboard({
  user,
  onUserUpdated,
  onOpenAuth,
  onSelectTab,
  refreshSignal,
}) {
  const [applications, setApplications] = useState([]);
  const [resume, setResume] = useState(null);
  const [loading, setLoading] = useState(false);

  const [headline, setHeadline] = useState(user?.headline || '');
  const [location, setLocation] = useState(user?.location || '');
  const [skillsText, setSkillsText] = useState((user?.skills || []).join(', '));
  const [experienceYears, setExperienceYears] = useState(user?.experienceYears || 0);
  const [linkedinUrl, setLinkedinUrl] = useState(user?.linkedinUrl || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const [liStatus, setLiStatus] = useState(null);
  const [liConnecting, setLiConnecting] = useState(false);
  const [liImporting, setLiImporting] = useState(false);
  const [liError, setLiError] = useState(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const avatarInputRef = useRef(null);
  const popupRef = useRef(null);
  const pollTimerRef = useRef(null);

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const fetchLinkedInStatus = useCallback(async () => {
    try {
      const res = await apiRequest('/api/auth/linkedin/status');
      setLiStatus(res);
    } catch {
      return;
    }
  }, []);

  useEffect(() => {
    fetchLinkedInStatus();
  }, [fetchLinkedInStatus]);

  useEffect(() => {
    setHeadline(user?.headline || '');
    setLocation(user?.location || '');
    setSkillsText((user?.skills || []).join(', '));
    setExperienceYears(user?.experienceYears || 0);
    setLinkedinUrl(user?.linkedinUrl || '');
    setBio(user?.bio || '');
  }, [user]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    setLoading(true);
    Promise.all([
      apiRequest('/api/applications/mine'),
      apiRequest('/api/resumes/mine'),
    ])
      .then(([appRes, resRes]) => {
        if (!active) return;
        setApplications(appRes.applications);
        setResume(resRes.resume);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user, refreshSignal]);

  useEffect(() => {
    const handleMessage = (event) => {
      if (event.origin !== window.location.origin) return;
      if (!popupRef.current || event.source !== popupRef.current) return;
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        popupRef.current = null;
        setLiConnecting(false);
        setLiError(null);
        fetchLinkedInStatus();
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        setLiConnecting(false);
        setLiError(event.data.error || 'LinkedIn authentication failed.');
      }
    };
    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPolling();
    };
  }, [fetchLinkedInStatus, stopPolling]);

  const handleConnectLinkedIn = async () => {
    setLiError(null);
    setLiConnecting(true);
    try {
      const res = await fetch('/api/auth/url', { credentials: 'include' });
      const data = await res.json();
      if (!res.ok || !data.url) {
        throw new Error(data.error || 'Failed to initiate LinkedIn OAuth.');
      }

      const popup = window.open(data.url, 'linkedin_oauth_popup', 'width=600,height=700');
      if (!popup) {
        setLiConnecting(false);
        setLiError('Please allow popups for this site to connect your LinkedIn account.');
        return;
      }
      popupRef.current = popup;
      stopPolling();
      pollTimerRef.current = window.setInterval(async () => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        setLiConnecting(false);
        try {
          const statusRes = await fetch('/api/auth/status', { credentials: 'include' });
          if (statusRes.ok) {
            const { connected } = await statusRes.json();
            if (connected) fetchLinkedInStatus();
          }
        } catch {
          return;
        }
      }, 500);
    } catch (err) {
      setLiConnecting(false);
      setLiError(err instanceof Error ? err.message : 'Unable to start LinkedIn sign-in.');
    }
  };

  const handleImportLinkedIn = async () => {
    setLiError(null);
    setLiImporting(true);
    try {
      const res = await apiRequest('/api/auth/linkedin/import', { method: 'POST' });
      onUserUpdated(res.user);
      setFeedback({ type: 'ok', text: `Imported LinkedIn profile for ${res.imported.name}.` });
    } catch (err) {
      setLiError(err instanceof Error ? err.message : 'Failed to import LinkedIn profile.');
    } finally {
      setLiImporting(false);
    }
  };

  const handleDisconnectLinkedIn = async () => {
    setLiError(null);
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
      fetchLinkedInStatus();
      setFeedback({ type: 'ok', text: 'LinkedIn account disconnected.' });
    } catch (err) {
      setLiError(err instanceof Error ? err.message : 'Could not disconnect LinkedIn.');
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    setFeedback(null);
    try {
      const skills = skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await apiRequest('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({
          headline,
          location,
          skills,
          experienceYears: Number(experienceYears) || 0,
          linkedinUrl,
          bio,
        }),
      });
      onUserUpdated(res.user);
      setFeedback({ type: 'ok', text: 'Candidate profile updated.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save profile.',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAvatarUpload = async (file) => {
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setFeedback({ type: 'err', text: 'Please choose a PNG, JPG, or WEBP image.' });
      return;
    }
    if (file.size > 1.5 * 1024 * 1024) {
      setFeedback({ type: 'err', text: 'Profile image must be 1.5 MB or smaller.' });
      return;
    }
    setUploadingAvatar(true);
    setFeedback(null);
    try {
      const formData = new FormData();
      formData.append('avatar', file);
      const res = await apiRequest('/api/auth/avatar', {
        method: 'POST',
        body: formData,
      });
      onUserUpdated(res.user);
      setFeedback({ type: 'ok', text: 'Profile photo updated.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to upload profile photo.',
      });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setUploadingAvatar(true);
    setFeedback(null);
    try {
      const res = await apiRequest('/api/auth/avatar', { method: 'DELETE' });
      onUserUpdated(res.user);
      setFeedback({ type: 'ok', text: 'Profile photo removed.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to remove profile photo.',
      });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleWithdraw = async (appId) => {
    try {
      await apiRequest(`/api/applications/${appId}/withdraw`, { method: 'PATCH' });
      setApplications((prev) =>
        prev.map((a) => (a._id === appId ? { ...a, status: 'withdrawn' } : a))
      );
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to withdraw application.',
      });
    }
  };

  if (!user) {
    return (
      <div className="max-w-4xl mx-auto px-6 py-16">
        <div className="bg-white border border-[#DCE1DB] rounded-lg p-10 text-center shadow-sm">
          <p className="text-xs font-semibold text-[#0E5A46] tracking-[0.06em] uppercase">Candidate Workspace</p>
          <h1 className="font-display text-2xl font-bold text-[#111C18] mt-2">
            Track applications, manage your resume, and import from LinkedIn.
          </h1>
          <p className="text-sm text-[#4C5A54] mt-3 max-w-lg mx-auto leading-relaxed">
            Create a candidate account to save your parsed resume skills, view match percentages on every job listing, and follow application stages in real time.
          </p>
          <div className="mt-7 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-5 py-2.5 text-sm font-semibold text-[#F4F5F2] bg-[#111C18] rounded-md hover:bg-[#0E5A46] transition-colors cursor-pointer"
            >
              Sign In / Register
            </button>
            <button
              type="button"
              onClick={() => onSelectTab('match')}
              className="px-5 py-2.5 text-sm font-semibold text-[#111C18] border border-[#DCE1DB] rounded-md hover:bg-[#F4F5F2] cursor-pointer"
            >
              Try Resume Matcher
            </button>
          </div>
        </div>
      </div>
    );
  }

  const activeApps = applications.filter((a) => a.status !== 'withdrawn');
  const interviews = applications.filter((a) => a.status === 'interview' || a.status === 'shortlisted');
  const offers = applications.filter((a) => a.status === 'offered');

  return (
    <div className="max-w-7xl mx-auto px-6 py-10 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 pb-8 border-b border-[#DCE1DB]">
        <div className="flex items-center gap-4">
          <input
            ref={avatarInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleAvatarUpload(file);
              e.target.value = '';
            }}
          />
          <div className="relative shrink-0">
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.name}
                referrerPolicy="no-referrer"
                className="w-16 h-16 rounded-full object-cover border border-[#DCE1DB] bg-[#E7ECE7]"
              />
            ) : (
              <div
                aria-label={`${user.name} has no profile photo`}
                className="w-16 h-16 rounded-full bg-[#111C18] text-emerald-300 border border-[#DCE1DB] flex items-center justify-center font-display text-lg font-bold select-none"
              >
                {user.name
                  ? user.name
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((part) => part[0]?.toUpperCase() || '')
                      .join('') || <User className="w-6 h-6" />
                  : <User className="w-6 h-6" />}
              </div>
            )}
            <button
              type="button"
              disabled={uploadingAvatar}
              onClick={() => avatarInputRef.current?.click()}
              title={user.avatarUrl ? 'Change profile photo' : 'Upload profile photo'}
              aria-label={user.avatarUrl ? 'Change profile photo' : 'Upload profile photo'}
              className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-[#0E5A46] text-white border-2 border-[#F4F5F2] flex items-center justify-center hover:bg-[#0A4435] disabled:opacity-60 cursor-pointer"
            >
              <Camera className="w-3 h-3" />
            </button>
          </div>
          <div>
            <p className="text-xs text-[#55635D]">Candidate Dashboard &middot; {user.email}</p>
            <h1 className="font-display text-2xl font-bold text-[#111C18]">{user.name}</h1>
            <p className="text-xs text-[#4C5A54] mt-0.5">
              {user.headline || 'Add a headline to highlight your focus'}
              {user.location ? ` · ${user.location}` : ''}
            </p>
            <div className="mt-1.5 flex items-center gap-3 text-[11px] font-semibold">
              <button
                type="button"
                disabled={uploadingAvatar}
                onClick={() => avatarInputRef.current?.click()}
                className="text-[#0E5A46] hover:underline disabled:opacity-60 cursor-pointer"
              >
                {uploadingAvatar
                  ? 'Uploading…'
                  : user.avatarUrl
                  ? 'Change photo'
                  : 'Add photo'}
              </button>
              {user.avatarUrl && (
                <button
                  type="button"
                  disabled={uploadingAvatar}
                  onClick={handleRemoveAvatar}
                  className="text-[#55635D] hover:text-red-700 inline-flex items-center gap-1 disabled:opacity-60 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  Remove
                </button>
              )}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onSelectTab('match')}
          className="px-4 py-2 text-xs font-semibold text-white bg-[#0E5A46] rounded-md hover:bg-[#0A4435] whitespace-nowrap shrink-0 cursor-pointer"
        >
          Update Resume Match
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-8 pb-8 border-b border-[#DCE1DB]">
        <div>
          <p className="font-mono text-2xl font-semibold text-[#111C18] tabular-nums">{activeApps.length}</p>
          <p className="text-xs text-[#55635D] mt-1">Active applications</p>
        </div>
        <div>
          <p className="font-mono text-2xl font-semibold text-[#111C18] tabular-nums">{interviews.length}</p>
          <p className="text-xs text-[#55635D] mt-1">Shortlisted / interviews</p>
        </div>
        <div>
          <p className="font-mono text-2xl font-semibold text-[#0E5A46] tabular-nums">{offers.length}</p>
          <p className="text-xs text-[#55635D] mt-1">Offers received</p>
        </div>
        <div>
          <p className="font-mono text-2xl font-semibold text-[#111C18] tabular-nums">
            {resume?.skills.length ?? user.skills.length}
          </p>
          <p className="text-xs text-[#55635D] mt-1">Indexed profile skills</p>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={`px-4 py-3 text-xs rounded-md border ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-lg font-bold text-[#111C18]">Your Applications</h2>
          <button
            type="button"
            onClick={() => onSelectTab('jobs')}
            className="text-xs font-semibold text-[#0E5A46] hover:underline cursor-pointer"
          >
            Browse open roles
          </button>
        </div>

        <div className="bg-white border border-[#DCE1DB] rounded-lg overflow-hidden">
          {loading ? (
            <div className="p-8 text-xs text-[#55635D]">Loading applications…</div>
          ) : applications.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-semibold text-[#111C18]">No applications yet</p>
              <p className="text-xs text-[#55635D] mt-1">
                Explore approved roles and apply with your saved skills and resume profile.
              </p>
              <button
                type="button"
                onClick={() => onSelectTab('jobs')}
                className="mt-4 px-4 py-2 text-xs font-semibold text-[#F4F5F2] bg-[#111C18] rounded-md hover:bg-[#0E5A46] transition-colors cursor-pointer"
              >
                Explore Jobs
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F4F5F2] border-b border-[#DCE1DB] text-[#55635D] font-semibold">
                  <tr>
                    <th className="py-3 px-4">Role &amp; Company</th>
                    <th className="py-3 px-4">Work Mode</th>
                    <th className="py-3 px-4 text-right">Match</th>
                    <th className="py-3 px-4">Stage</th>
                    <th className="py-3 px-4">Applied</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF0EC]">
                  {applications.map((app) => (
                    <tr key={app._id} className="hover:bg-[#F4F5F2]/60">
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-[#111C18]">{app.jobTitle}</p>
                        <p className="text-[#55635D] mt-0.5">{app.company}</p>
                      </td>
                      <td className="py-3.5 px-4 text-[#4C5A54]">{app.workMode}</td>
                      <td className={`py-3.5 px-4 text-right font-mono font-semibold tabular-nums ${matchToneClass(app.matchScore)}`}>
                        {app.matchScore}%
                      </td>
                      <td className={`py-3.5 px-4 font-semibold ${statusTextClass(app.status)}`}>
                        {statusLabel(app.status)}
                      </td>
                      <td className="py-3.5 px-4 text-[#55635D] font-mono tabular-nums">
                        {formatDateShort(app.createdAt)}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        {app.status !== 'withdrawn' && app.status !== 'rejected' ? (
                          <button
                            type="button"
                            onClick={() => handleWithdraw(app._id)}
                            className="text-[#55635D] hover:text-red-700 font-medium cursor-pointer"
                          >
                            Withdraw
                          </button>
                        ) : (
                          <span className="text-[#C4CDC7]">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      <div className="grid lg:grid-cols-12 gap-8 items-start">
        <form onSubmit={handleSaveProfile} className="lg:col-span-7 bg-white border border-[#DCE1DB] rounded-lg p-6 space-y-4">
          <h2 className="font-display text-base font-bold text-[#111C18] pb-3 border-b border-[#EDF0EC]">
            Candidate Profile
          </h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="cand-headline" className="block text-xs font-semibold text-[#111C18] mb-1">
                Professional Headline
              </label>
              <input
                id="cand-headline"
                type="text"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder="Full-Stack Engineer (MERN)"
                className="w-full h-9 px-3 text-xs border border-[#DCE1DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0E5A46]"
              />
            </div>
            <div>
              <label htmlFor="cand-location" className="block text-xs font-semibold text-[#111C18] mb-1">
                Location
              </label>
              <input
                id="cand-location"
                list="cand-location-options"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Select or type a city"
                className="w-full h-9 px-3 text-xs border border-[#DCE1DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0E5A46]"
              />
              <datalist id="cand-location-options">
                {ALL_LOCATIONS.map((city) => (
                  <option key={city} value={city} />
                ))}
              </datalist>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="cand-years" className="block text-xs font-semibold text-[#111C18] mb-1">
                Years of Experience
              </label>
              <input
                id="cand-years"
                type="number"
                min={0}
                max={50}
                value={experienceYears}
                onChange={(e) => setExperienceYears(Number(e.target.value))}
                className="w-full h-9 px-3 text-xs font-mono border border-[#DCE1DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0E5A46]"
              />
            </div>
            <div>
              <label htmlFor="cand-li-url" className="block text-xs font-semibold text-[#111C18] mb-1">
                LinkedIn Profile URL
              </label>
              <input
                id="cand-li-url"
                type="text"
                value={linkedinUrl}
                onChange={(e) => setLinkedinUrl(e.target.value)}
                placeholder="https://linkedin.com/in/username"
                className="w-full h-9 px-3 text-xs border border-[#DCE1DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0E5A46]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="cand-skills" className="block text-xs font-semibold text-[#111C18] mb-1">
              Skills (comma-separated)
            </label>
            <input
              id="cand-skills"
              type="text"
              value={skillsText}
              onChange={(e) => setSkillsText(e.target.value)}
              placeholder="React, Node.js, Express, MongoDB, JavaScript"
              className="w-full h-9 px-3 text-xs border border-[#DCE1DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0E5A46]"
            />
          </div>

          <div>
            <label htmlFor="cand-bio" className="block text-xs font-semibold text-[#111C18] mb-1">
              Summary
            </label>
            <textarea
              id="cand-bio"
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Summarize your technical focus and recent achievements."
              className="w-full p-3 text-xs border border-[#DCE1DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0E5A46]"
            />
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={savingProfile}
              className="px-4 py-2 text-xs font-semibold text-[#F4F5F2] bg-[#111C18] rounded-md hover:bg-[#0E5A46] transition-colors disabled:opacity-60 cursor-pointer"
            >
              {savingProfile ? 'Saving…' : 'Save Profile'}
            </button>
          </div>
        </form>

        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-[#DCE1DB] rounded-lg p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#EDF0EC]">
              <div className="flex items-center gap-2">
                <Linkedin className="w-4 h-4 text-[#0A66C2]" />
                <h2 className="font-display text-base font-bold text-[#111C18]">LinkedIn Profile Import</h2>
              </div>
              {liStatus?.connected && (
                <span className="text-xs font-semibold text-[#0E5A46] inline-flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" />
                  Connected
                </span>
              )}
            </div>

            {liError && (
              <div role="alert" className="p-3 text-xs bg-red-50 border border-red-200 text-red-800 rounded-md">
                {liError}
              </div>
            )}

            {liStatus?.connected ? (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={liImporting}
                  onClick={handleImportLinkedIn}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#0A66C2] rounded-md hover:bg-[#095199] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  {liImporting ? 'Importing…' : 'Import Profile Now'}
                </button>
                <button
                  type="button"
                  onClick={handleDisconnectLinkedIn}
                  className="px-3 py-2 text-xs font-semibold text-[#32403A] border border-[#DCE1DB] rounded-md hover:bg-[#F4F5F2] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Disconnect
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={liConnecting}
                onClick={handleConnectLinkedIn}
                className="w-full h-10 text-xs font-semibold text-white bg-[#0A66C2] rounded-md hover:bg-[#095199] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <Linkedin className="w-4 h-4" />
                {liConnecting ? 'Waiting for LinkedIn…' : 'Connect LinkedIn'}
              </button>
            )}
          </div>

          <div className="bg-white border border-[#DCE1DB] rounded-lg p-6 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#0E5A46]" />
                <h2 className="font-display text-sm font-bold text-[#111C18]">Saved Resume</h2>
              </div>
              <button
                type="button"
                onClick={() => onSelectTab('match')}
                className="text-xs font-semibold text-[#0E5A46] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                Replace
                <ExternalLink className="w-3 h-3" />
              </button>
            </div>
            {resume ? (
              <div className="text-xs text-[#4C5A54] space-y-1.5">
                <p className="font-semibold text-[#111C18]">{resume.fileName}</p>
                <p>
                  {resume.skills.length} skills extracted &middot; {resume.experienceYears} yrs experience
                </p>
                {resume.updatedAt && (
                  <p className="text-[#72817A] font-mono">Updated {formatDateShort(resume.updatedAt)}</p>
                )}
              </div>
            ) : (
              <p className="text-xs text-[#55635D]">
                No resume uploaded yet. Parse a PDF, DOCX, or text resume in Match Resume to enable automatic scoring.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
