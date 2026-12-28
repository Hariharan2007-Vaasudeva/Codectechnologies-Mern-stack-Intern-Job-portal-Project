import { useCallback, useEffect, useState } from 'react';
import { ShieldCheck, Trash2 } from 'lucide-react';
import { apiRequest, setAuthToken } from '../lib/api.js';
import { formatDateShort, formatSalary, statusLabel, statusTextClass } from '../lib/format.js';
import { PasswordField } from './PasswordField.jsx';

export function AdminDashboard({ user, onAuthenticated, onDataChanged }) {
  const [adminStatus, setAdminStatus] = useState(null);
  const [subTab, setSubTab] = useState('jobs');

  const [stats, setStats] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [users, setUsers] = useState([]);
  const [logs, setLogs] = useState([]);
  const [jobFilter, setJobFilter] = useState('all');
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passcode, setPasscode] = useState('');
  const [authError, setAuthError] = useState(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    apiRequest('/api/auth/admin/status')
      .then(setAdminStatus)
      .catch(() => {});
  }, [user]);

  const loadOverview = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const res = await apiRequest('/api/admin/overview');
      setStats(res.stats);
      setJobs(res.jobs);
      setUsers(res.users);
      setLogs(res.logs);
    } catch (err) {
      setFeedback({ type: 'err', text: err.message || 'Unable to load admin overview.' });
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleAdminSetup = async (e) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      const res = await apiRequest('/api/auth/admin/setup', {
        method: 'POST',
        body: JSON.stringify({ name, email, password }),
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Setup failed.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleAdminPasscode = async (e) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      const res = await apiRequest('/api/auth/admin/passcode-login', {
        method: 'POST',
        body: JSON.stringify({ email, passcode }),
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Invalid admin passcode.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleAdminLogin = async (e) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      const res = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      if (res.user.role !== 'admin') {
        throw new Error('This account does not have administrator privileges.');
      }
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Admin sign-in failed.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleModerateJob = async (job, moderationStatus) => {
    try {
      await apiRequest(`/api/admin/jobs/${job._id}/moderate`, {
        method: 'PATCH',
        body: JSON.stringify({
          moderationStatus,
          moderationNote:
            moderationStatus === 'approved'
              ? 'Approved for public listing.'
              : moderationStatus === 'flagged'
              ? 'Flagged for compensation or policy review.'
              : 'Rejected during moderation.',
        }),
      });
      setFeedback({ type: 'ok', text: `Marked "${job.title}" as ${moderationStatus}.` });
      await loadOverview();
      onDataChanged();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Moderation failed.' });
    }
  };

  const handleDeleteJob = async (job) => {
    try {
      await apiRequest(`/api/admin/jobs/${job._id}`, { method: 'DELETE' });
      setFeedback({ type: 'ok', text: `Removed "${job.title}".` });
      await loadOverview();
      onDataChanged();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Delete failed.' });
    }
  };

  const handleToggleUserStatus = async (u) => {
    const nextStatus = u.status === 'active' ? 'suspended' : 'active';
    try {
      await apiRequest(`/api/admin/users/${u._id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus, reason: `Moderator set status to ${nextStatus}.` }),
      });
      setFeedback({ type: 'ok', text: `${u.email} is now ${nextStatus}.` });
      await loadOverview();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Could not update user.' });
    }
  };

  if (!isAdmin) {
    const showFirstRun = adminStatus?.needsFirstRunSetup;
    const showPasscode = adminStatus?.envPasscodeConfigured;

    return (
      <div className="max-w-lg mx-auto px-6 py-14">
        <div className="bg-white border border-[#DCE1DB] rounded-lg p-8 shadow-sm">
          <div className="flex items-center gap-2 text-[#0E5A46] mb-2">
            <ShieldCheck className="w-5 h-5" />
            <span className="text-xs font-semibold tracking-[0.06em] uppercase">Admin Moderation Console</span>
          </div>

          {showFirstRun ? (
            <>
              <h1 className="font-display text-xl font-bold text-[#111C18]">
                Set up initial administrator account
              </h1>
              <p className="text-xs text-[#4C5A54] mt-2 leading-relaxed">
                No administrator has been configured yet. Claim the first admin account below to unlock job moderation, user controls, and audit logs. This setup form locks immediately once claimed.
              </p>

              {authError && (
                <div role="alert" className="mt-4 px-3 py-2.5 text-xs bg-red-50 border border-red-200 text-red-800 rounded-md">
                  {authError}
                </div>
              )}

              <form onSubmit={handleAdminSetup} className="mt-5 space-y-3.5 text-xs">
                <div>
                  <label className="block font-semibold text-[#111C18] mb-1">Admin Name</label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Morgan"
                    className="w-full h-10 px-3 border border-[#DCE1DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0E5A46]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#111C18] mb-1">Admin Email</label>
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@company.com"
                    className="w-full h-10 px-3 border border-[#DCE1DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0E5A46]"
                  />
                </div>
                <div>
                  <label htmlFor="admin-setup-password" className="block font-semibold text-[#111C18] mb-1">Password (min 8 chars)</label>
                  <PasswordField
                    id="admin-setup-password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="new-password"
                    className="w-full h-10 pl-3 pr-10 border border-[#DCE1DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0E5A46]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={authSubmitting}
                  className="w-full h-10 text-xs font-semibold text-[#F4F5F2] bg-[#111C18] rounded-md hover:bg-[#0E5A46] transition-colors cursor-pointer disabled:opacity-60"
                >
                  {authSubmitting ? 'Creating Admin…' : 'Create Admin Account'}
                </button>
              </form>
            </>
          ) : showPasscode ? (
            <>
              <h1 className="font-display text-xl font-bold text-[#111C18]">
                Sign in with admin passcode
              </h1>
              <p className="text-xs text-[#4C5A54] mt-2">
                Verify your administrator email and server-configured <code className="font-mono">ADMIN_PASSCODE</code>.
              </p>

              {authError && (
                <div role="alert" className="mt-4 px-3 py-2.5 text-xs bg-red-50 border border-red-200 text-red-800 rounded-md">
                  {authError}
                </div>
              )}

              <form onSubmit={handleAdminPasscode} className="mt-5 space-y-3.5 text-xs">
                <div>
                  <label className="block font-semibold text-[#111C18] mb-1">Admin Email</label>
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full h-10 px-3 border border-[#DCE1DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0E5A46]"
                  />
                </div>
                <div>
                  <label htmlFor="admin-passcode-input" className="block font-semibold text-[#111C18] mb-1">Admin Passcode</label>
                  <PasswordField
                    id="admin-passcode-input"
                    required
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    autoComplete="current-password"
                    className="w-full h-10 pl-3 pr-10 border border-[#DCE1DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0E5A46]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={authSubmitting}
                  className="w-full h-10 text-xs font-semibold text-[#F4F5F2] bg-[#111C18] rounded-md hover:bg-[#0E5A46] transition-colors cursor-pointer disabled:opacity-60"
                >
                  {authSubmitting ? 'Verifying…' : 'Unlock Admin Console'}
                </button>
              </form>
            </>
          ) : (
            <>
              <h1 className="font-display text-xl font-bold text-[#111C18]">Administrator Sign In</h1>
              <p className="text-xs text-[#4C5A54] mt-2">
                Sign in with your administrator credentials to moderate job postings and review user accounts.
              </p>

              {authError && (
                <div role="alert" className="mt-4 px-3 py-2.5 text-xs bg-red-50 border border-red-200 text-red-800 rounded-md">
                  {authError}
                </div>
              )}

              <form onSubmit={handleAdminLogin} className="mt-5 space-y-3.5 text-xs">
                <div>
                  <label className="block font-semibold text-[#111C18] mb-1">Admin Email</label>
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full h-10 px-3 border border-[#DCE1DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0E5A46]"
                  />
                </div>
                <div>
                  <label htmlFor="admin-login-password" className="block font-semibold text-[#111C18] mb-1">Password</label>
                  <PasswordField
                    id="admin-login-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    className="w-full h-10 pl-3 pr-10 border border-[#DCE1DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0E5A46]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={authSubmitting}
                  className="w-full h-10 text-xs font-semibold text-[#F4F5F2] bg-[#111C18] rounded-md hover:bg-[#0E5A46] transition-colors cursor-pointer disabled:opacity-60"
                >
                  {authSubmitting ? 'Signing in…' : 'Sign In'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    );
  }

  const filteredJobs =
    jobFilter === 'all' ? jobs : jobs.filter((j) => j.moderationStatus === jobFilter);

  return (
    <div className="max-w-7xl mx-auto px-6 py-10 space-y-8">
      <div className="pb-6 border-b border-[#DCE1DB]">
        <p className="text-xs text-[#55635D]">Admin Console &middot; {user.email}</p>
        <h1 className="font-display text-2xl font-bold text-[#111C18] mt-1">Moderation &amp; Trust</h1>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-8 pb-6 border-b border-[#DCE1DB]">
        <div>
          <p className="font-mono text-2xl font-semibold text-[#111C18] tabular-nums">
            {stats?.pendingJobs ?? '—'}
          </p>
          <p className="text-xs text-[#55635D] mt-1">Pending review</p>
        </div>
        <div>
          <p className="font-mono text-2xl font-semibold text-[#8F641E] tabular-nums">
            {stats?.flaggedJobs ?? '—'}
          </p>
          <p className="text-xs text-[#55635D] mt-1">Flagged listings</p>
        </div>
        <div>
          <p className="font-mono text-2xl font-semibold text-[#0E5A46] tabular-nums">
            {stats?.approvedJobs ?? '—'}
          </p>
          <p className="text-xs text-[#55635D] mt-1">Approved live roles</p>
        </div>
        <div>
          <p className="font-mono text-2xl font-semibold text-[#111C18] tabular-nums">
            {stats?.totalUsers ?? '—'}
          </p>
          <p className="text-xs text-[#55635D] mt-1">Registered users</p>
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

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-[#E7ECE7] rounded-lg">
          <button
            type="button"
            onClick={() => setSubTab('jobs')}
            className={`px-4 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
              subTab === 'jobs' ? 'bg-white text-[#111C18] shadow-sm' : 'text-[#55635D] hover:text-[#111C18]'
            }`}
          >
            Moderation Queue ({jobs.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('users')}
            className={`px-4 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
              subTab === 'users' ? 'bg-white text-[#111C18] shadow-sm' : 'text-[#55635D] hover:text-[#111C18]'
            }`}
          >
            Users ({users.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('logs')}
            className={`px-4 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
              subTab === 'logs' ? 'bg-white text-[#111C18] shadow-sm' : 'text-[#55635D] hover:text-[#111C18]'
            }`}
          >
            Audit Log ({logs.length})
          </button>
        </div>

        {subTab === 'jobs' && (
          <select
            value={jobFilter}
            onChange={(e) => setJobFilter(e.target.value)}
            aria-label="Filter moderation queue"
            className="h-9 px-3 text-xs font-medium text-[#111C18] bg-white border border-[#DCE1DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0E5A46]"
          >
            <option value="all">All statuses</option>
            <option value="pending">Pending review</option>
            <option value="flagged">Flagged</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        )}
      </div>

      {subTab === 'jobs' && (
        <div className="bg-white border border-[#DCE1DB] rounded-lg overflow-hidden">
          {loading ? (
            <div className="p-8 text-xs text-[#55635D]">Loading queue…</div>
          ) : filteredJobs.length === 0 ? (
            <div className="p-10 text-center text-xs text-[#55635D]">
              No job listings match this filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F4F5F2] border-b border-[#DCE1DB] text-[#55635D] font-semibold">
                  <tr>
                    <th className="py-3 px-4">Listing</th>
                    <th className="py-3 px-4">Compensation</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Note</th>
                    <th className="py-3 px-4 text-right">Moderation Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF0EC]">
                  {filteredJobs.map((job) => (
                    <tr key={job._id} className="hover:bg-[#F4F5F2]/60">
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-[#111C18]">{job.title}</p>
                        <p className="text-[#55635D] mt-0.5">
                          {job.company} &middot; {job.location} &middot; {formatDateShort(job.createdAt)}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-[#32403A]">
                        {formatSalary(job.salaryMin, job.salaryMax, job.currency)}
                      </td>
                      <td className={`py-3.5 px-4 font-semibold ${statusTextClass(job.moderationStatus)}`}>
                        {statusLabel(job.moderationStatus)}
                      </td>
                      <td className="py-3.5 px-4 text-[#55635D] max-w-xs truncate">
                        {job.moderationNote || '—'}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-3">
                        {job.moderationStatus !== 'approved' && (
                          <button
                            type="button"
                            onClick={() => handleModerateJob(job, 'approved')}
                            className="text-[#0E5A46] font-semibold hover:underline cursor-pointer"
                          >
                            Approve
                          </button>
                        )}
                        {job.moderationStatus !== 'flagged' && (
                          <button
                            type="button"
                            onClick={() => handleModerateJob(job, 'flagged')}
                            className="text-[#8F641E] font-semibold hover:underline cursor-pointer"
                          >
                            Flag
                          </button>
                        )}
                        {job.moderationStatus !== 'rejected' && (
                          <button
                            type="button"
                            onClick={() => handleModerateJob(job, 'rejected')}
                            className="text-red-700 font-semibold hover:underline cursor-pointer"
                          >
                            Reject
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteJob(job)}
                          aria-label={`Delete ${job.title}`}
                          className="text-[#72817A] hover:text-red-700 inline-flex items-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {subTab === 'users' && (
        <div className="bg-white border border-[#DCE1DB] rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F4F5F2] border-b border-[#DCE1DB] text-[#55635D] font-semibold">
                <tr>
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">LinkedIn</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Joined</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF0EC]">
                {users.map((u) => (
                  <tr key={u._id} className="hover:bg-[#F4F5F2]/60">
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-[#111C18]">{u.name}</p>
                      <p className="text-[#55635D] mt-0.5">{u.email}</p>
                    </td>
                    <td className="py-3.5 px-4 capitalize text-[#32403A]">{u.role}</td>
                    <td className="py-3.5 px-4 text-[#4C5A54]">
                      {u.linkedinConnected ? 'Imported' : '—'}
                    </td>
                    <td className={`py-3.5 px-4 font-semibold ${statusTextClass(u.status)}`}>
                      {statusLabel(u.status)}
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-[#55635D]">
                      {formatDateShort(u.createdAt)}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {u._id === user._id ? (
                        <span className="text-[#72817A]">Current admin</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleToggleUserStatus(u)}
                          className={`font-semibold hover:underline cursor-pointer ${
                            u.status === 'active' ? 'text-red-700' : 'text-[#0E5A46]'
                          }`}
                        >
                          {u.status === 'active' ? 'Suspend' : 'Restore'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'logs' && (
        <div className="bg-white border border-[#DCE1DB] rounded-lg overflow-hidden">
          {logs.length === 0 ? (
            <div className="p-10 text-center text-xs text-[#55635D]">No moderation events recorded yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F4F5F2] border-b border-[#DCE1DB] text-[#55635D] font-semibold">
                  <tr>
                    <th className="py-3 px-4">Timestamp</th>
                    <th className="py-3 px-4">Action</th>
                    <th className="py-3 px-4">Target</th>
                    <th className="py-3 px-4">Moderator</th>
                    <th className="py-3 px-4">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF0EC]">
                  {logs.map((log) => (
                    <tr key={log._id} className="hover:bg-[#F4F5F2]/60">
                      <td className="py-3.5 px-4 font-mono tabular-nums text-[#55635D] whitespace-nowrap">
                        {formatDateShort(log.createdAt)}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[#111C18]">{log.action}</td>
                      <td className="py-3.5 px-4 text-[#32403A]">{log.targetLabel}</td>
                      <td className="py-3.5 px-4 text-[#4C5A54]">{log.adminEmail}</td>
                      <td className="py-3.5 px-4 text-[#55635D]">{log.reason || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
