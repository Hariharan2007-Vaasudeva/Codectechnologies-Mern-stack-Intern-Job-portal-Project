import { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { apiRequest } from '../lib/api.js';
import { formatDateShort, formatSalary, matchToneClass, statusLabel, statusTextClass } from '../lib/format.js';
import { ALL_LOCATIONS } from '../lib/locations.js';

const EMPLOYER_IMAGE = '/src/assets/images/employer_studio_1798212810516.jpg';

const APP_STAGES = [
  'submitted',
  'reviewing',
  'shortlisted',
  'interview',
  'offered',
  'rejected',
];

export function EmployerDashboard({ user, onOpenAuth, onDataChanged }) {
  const [jobs, setJobs] = useState([]);
  const [applicants, setApplicants] = useState([]);
  const [subTab, setSubTab] = useState('listings');
  const [loading, setLoading] = useState(false);
  const [showPostForm, setShowPostForm] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const [title, setTitle] = useState('');
  const [company, setCompany] = useState(user?.companyName || '');
  const [location, setLocation] = useState('');
  const [workMode, setWorkMode] = useState('Hybrid');
  const [employmentType, setEmploymentType] = useState('Full-time');
  const [department, setDepartment] = useState('Engineering');
  const [experienceLevel, setExperienceLevel] = useState('Mid');
  const [minYears, setMinYears] = useState(3);
  const [salaryMin, setSalaryMin] = useState(120000);
  const [salaryMax, setSalaryMax] = useState(155000);
  const [currency, setCurrency] = useState('USD');
  const [skillsText, setSkillsText] = useState('React, Node.js, Express, MongoDB, JavaScript');
  const [requirementsText, setRequirementsText] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const canAccess = Boolean(user && (user.role === 'employer' || user.role === 'admin'));

  const loadData = useCallback(async () => {
    if (!canAccess) return;
    setLoading(true);
    try {
      const [jobsRes, appRes] = await Promise.all([
        apiRequest('/api/jobs/mine'),
        apiRequest('/api/applications/employer'),
      ]);
      setJobs(jobsRes.jobs);
      setApplicants(appRes.applications);
    } catch (err) {
      setFeedback({ type: 'err', text: err.message || 'Unable to load dashboard.' });
    } finally {
      setLoading(false);
    }
  }, [canAccess]);

  useEffect(() => {
    setCompany(user?.companyName || '');
    loadData();
  }, [user?._id, user?.companyName, loadData]);

  const handleCreateJob = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const skills = skillsText.split(',').map((s) => s.trim()).filter(Boolean);
      const requirements = requirementsText.split('\n').map((l) => l.trim()).filter(Boolean);
      const res = await apiRequest('/api/jobs', {
        method: 'POST',
        body: JSON.stringify({
          title,
          company,
          location,
          workMode,
          employmentType,
          department,
          experienceLevel,
          minYears: Number(minYears),
          salaryMin: Number(salaryMin),
          salaryMax: Number(salaryMax),
          currency,
          skills,
          requirements,
          description,
        }),
      });
      setJobs((prev) => [res.job, ...prev]);
      setShowPostForm(false);
      setTitle('');
      setLocation('');
      setRequirementsText('');
      setDescription('');
      setFeedback({
        type: 'ok',
        text:
          res.job.moderationStatus === 'approved'
            ? `"${res.job.title}" published live.`
            : `"${res.job.title}" submitted for admin moderation before going live.`,
      });
      onDataChanged();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Could not publish job.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleOpen = async (job) => {
    try {
      const res = await apiRequest(`/api/jobs/${job._id}`, {
        method: 'PUT',
        body: JSON.stringify({ isOpen: !job.isOpen }),
      });
      setJobs((prev) => prev.map((j) => (j._id === job._id ? res.job : j)));
      onDataChanged();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Update failed.' });
    }
  };

  const handleDeleteJob = async (job) => {
    try {
      await apiRequest(`/api/jobs/${job._id}`, { method: 'DELETE' });
      setJobs((prev) => prev.filter((j) => j._id !== job._id));
      setApplicants((prev) => prev.filter((a) => a.jobId !== job._id));
      setFeedback({ type: 'ok', text: `Deleted "${job.title}".` });
      onDataChanged();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Delete failed.' });
    }
  };

  const handleStageChange = async (appId, status) => {
    try {
      const res = await apiRequest(`/api/applications/${appId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setApplicants((prev) =>
        prev.map((a) => (a._id === appId ? { ...a, status: res.application.status } : a))
      );
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Could not update stage.' });
    }
  };

  if (!canAccess) {
    return (
      <div className="max-w-6xl mx-auto px-6 py-12">
        <div className="bg-white border border-[#DCE1DB] rounded-lg overflow-hidden grid lg:grid-cols-12 items-stretch shadow-sm">
          <div className="lg:col-span-6 p-10 flex flex-col justify-center">
            <p className="text-xs font-semibold text-[#0E5A46] tracking-[0.06em] uppercase">Employer Hiring Desk</p>
            <h1 className="font-display text-2xl font-bold text-[#111C18] mt-2 leading-snug">
              Post roles, review ranked applicants, and manage hiring stages.
            </h1>
            <p className="text-sm text-[#4C5A54] mt-3 leading-relaxed">
              Every candidate application arrives paired with a transparent skill match score extracted from their resume. Sign in or register an employer account to publish roles.
            </p>
            <div className="mt-7">
              <button
                type="button"
                onClick={() => onOpenAuth('employer')}
                className="px-5 py-2.5 text-sm font-semibold text-[#F4F5F2] bg-[#111C18] rounded-md hover:bg-[#0E5A46] transition-colors cursor-pointer"
              >
                {user ? 'Switch to Employer Account' : 'Create Employer Account'}
              </button>
            </div>
          </div>
          <div className="lg:col-span-6 min-h-[260px] bg-[#E7ECE7]">
            <img
              src={EMPLOYER_IMAGE}
              alt="Hiring leaders reviewing candidate portfolios at a modern conference table"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </div>
    );
  }

  const openJobs = jobs.filter((j) => j.isOpen && j.moderationStatus === 'approved').length;
  const pendingJobs = jobs.filter((j) => j.moderationStatus === 'pending').length;
  const totalApplicants = jobs.reduce((sum, j) => sum + j.applicantsCount, 0);

  return (
    <div className="max-w-7xl mx-auto px-6 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#DCE1DB]">
        <div>
          <p className="text-xs text-[#55635D]">Employer Dashboard &middot; {user.companyName || user.name}</p>
          <h1 className="font-display text-2xl font-bold text-[#111C18] mt-1">Hiring Pipeline</h1>
        </div>
        <button
          type="button"
          onClick={() => setShowPostForm(true)}
          className="px-4 py-2 text-xs font-semibold text-white bg-[#0E5A46] rounded-md hover:bg-[#0A4435] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Post New Job
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-8 pb-6 border-b border-[#DCE1DB]">
        <div>
          <p className="font-mono text-2xl font-semibold text-[#111C18] tabular-nums">{openJobs}</p>
          <p className="text-xs text-[#55635D] mt-1">Live open roles</p>
        </div>
        <div>
          <p className="font-mono text-2xl font-semibold text-[#8F641E] tabular-nums">{pendingJobs}</p>
          <p className="text-xs text-[#55635D] mt-1">Awaiting moderation</p>
        </div>
        <div>
          <p className="font-mono text-2xl font-semibold text-[#111C18] tabular-nums">{applicants.length}</p>
          <p className="text-xs text-[#55635D] mt-1">Pipeline submissions</p>
        </div>
        <div>
          <p className="font-mono text-2xl font-semibold text-[#111C18] tabular-nums">{totalApplicants}</p>
          <p className="text-xs text-[#55635D] mt-1">Total listing views / apps</p>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={`px-4 py-3 text-xs rounded-md border flex items-center justify-between ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} aria-label="Dismiss" className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="flex items-center gap-1 p-1 bg-[#E7ECE7] rounded-lg w-fit">
        <button
          type="button"
          onClick={() => setSubTab('listings')}
          className={`px-4 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
            subTab === 'listings' ? 'bg-white text-[#111C18] shadow-sm' : 'text-[#55635D] hover:text-[#111C18]'
          }`}
        >
          Job Postings ({jobs.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('applicants')}
          className={`px-4 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
            subTab === 'applicants' ? 'bg-white text-[#111C18] shadow-sm' : 'text-[#55635D] hover:text-[#111C18]'
          }`}
        >
          Applicants ({applicants.length})
        </button>
      </div>

      {subTab === 'listings' ? (
        <div className="bg-white border border-[#DCE1DB] rounded-lg overflow-hidden">
          {loading ? (
            <div className="p-8 text-xs text-[#55635D]">Loading job postings…</div>
          ) : jobs.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-semibold text-[#111C18]">No job postings yet</p>
              <p className="text-xs text-[#55635D] mt-1">Create your first listing to start receiving matched applications.</p>
              <button
                type="button"
                onClick={() => setShowPostForm(true)}
                className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-[#0E5A46] rounded-md hover:bg-[#0A4435] cursor-pointer"
              >
                Post First Job
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F4F5F2] border-b border-[#DCE1DB] text-[#55635D] font-semibold">
                  <tr>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Compensation</th>
                    <th className="py-3 px-4">Moderation</th>
                    <th className="py-3 px-4">Visibility</th>
                    <th className="py-3 px-4 text-right">Applicants</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF0EC]">
                  {jobs.map((job) => (
                    <tr key={job._id} className="hover:bg-[#F4F5F2]/60">
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-[#111C18]">{job.title}</p>
                        <p className="text-[#55635D] mt-0.5">
                          {job.company} &middot; {job.location} &middot; {job.workMode}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-[#32403A]">
                        {formatSalary(job.salaryMin, job.salaryMax, job.currency)}
                      </td>
                      <td className={`py-3.5 px-4 font-semibold ${statusTextClass(job.moderationStatus)}`}>
                        {statusLabel(job.moderationStatus)}
                      </td>
                      <td className="py-3.5 px-4 text-[#32403A]">
                        {job.isOpen ? 'Open' : 'Paused'}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#111C18]">
                        {job.applicantsCount}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-3">
                        <button
                          type="button"
                          onClick={() => handleToggleOpen(job)}
                          className="text-[#0E5A46] hover:underline font-medium cursor-pointer"
                        >
                          {job.isOpen ? 'Pause' : 'Reopen'}
                        </button>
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
      ) : (
        <div className="bg-white border border-[#DCE1DB] rounded-lg overflow-hidden">
          {applicants.length === 0 ? (
            <div className="p-10 text-center text-xs text-[#55635D]">
              No candidate applications submitted yet. Approved open roles appear in the public job directory.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F4F5F2] border-b border-[#DCE1DB] text-[#55635D] font-semibold">
                  <tr>
                    <th className="py-3 px-4">Candidate</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Matched Skills</th>
                    <th className="py-3 px-4 text-right">Match</th>
                    <th className="py-3 px-4">Submitted</th>
                    <th className="py-3 px-4">Stage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF0EC]">
                  {applicants.map((app) => (
                    <tr key={app._id} className="hover:bg-[#F4F5F2]/60">
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-[#111C18]">{app.candidateName}</p>
                        <p className="text-[#55635D] mt-0.5">{app.candidateEmail}</p>
                      </td>
                      <td className="py-3.5 px-4 text-[#111C18] font-medium">{app.jobTitle}</td>
                      <td className="py-3.5 px-4 text-[#4C5A54] max-w-xs truncate">
                        {app.resumeSkills.length > 0 ? app.resumeSkills.join(', ') : '—'}
                      </td>
                      <td className={`py-3.5 px-4 text-right font-mono font-semibold tabular-nums ${matchToneClass(app.matchScore)}`}>
                        {app.matchScore}%
                      </td>
                      <td className="py-3.5 px-4 text-[#55635D] font-mono tabular-nums">
                        {formatDateShort(app.createdAt)}
                      </td>
                      <td className="py-3.5 px-4">
                        {app.status === 'withdrawn' ? (
                          <span className="text-[#55635D] font-medium">Withdrawn</span>
                        ) : (
                          <select
                            value={app.status}
                            onChange={(e) => handleStageChange(app._id, e.target.value)}
                            aria-label={`Stage for ${app.candidateName}`}
                            className="h-8 px-2 text-xs font-medium text-[#111C18] bg-white border border-[#DCE1DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0E5A46]"
                          >
                            {APP_STAGES.map((stage) => (
                              <option key={stage} value={stage}>
                                {statusLabel(stage)}
                              </option>
                            ))}
                          </select>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {showPostForm && (
        <div
          className="fixed inset-0 z-50 bg-[#111C18]/60 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-[#DCE1DB] rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#DCE1DB]">
              <div>
                <h2 className="font-display text-lg font-bold text-[#111C18]">Post a New Role</h2>
                <p className="text-xs text-[#55635D] mt-0.5">
                  New employer listings are reviewed in the Admin moderation queue before appearing publicly.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPostForm(false)}
                aria-label="Close"
                className="p-1 text-[#72817A] hover:text-[#111C18] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateJob} className="mt-5 space-y-4 text-xs">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-[#111C18] mb-1">Job Title</label>
                  <input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Senior Node.js Engineer"
                    className="w-full h-9 px-3 border border-[#DCE1DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0E5A46]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#111C18] mb-1">Company</label>
                  <input
                    required
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="Acme Corp"
                    className="w-full h-9 px-3 border border-[#DCE1DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0E5A46]"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-semibold text-[#111C18] mb-1">Location</label>
                  <input
                    required
                    list="emp-location-options"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Select or type a city"
                    className="w-full h-9 px-3 border border-[#DCE1DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0E5A46]"
                  />
                  <datalist id="emp-location-options">
                    {ALL_LOCATIONS.map((city) => (
                      <option key={city} value={city} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block font-semibold text-[#111C18] mb-1">Work Mode</label>
                  <select
                    value={workMode}
                    onChange={(e) => setWorkMode(e.target.value)}
                    className="w-full h-9 px-3 border border-[#DCE1DB] rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#0E5A46]"
                  >
                    <option value="Remote">Remote</option>
                    <option value="Hybrid">Hybrid</option>
                    <option value="On-site">On-site</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[#111C18] mb-1">Employment Type</label>
                  <select
                    value={employmentType}
                    onChange={(e) => setEmploymentType(e.target.value)}
                    className="w-full h-9 px-3 border border-[#DCE1DB] rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#0E5A46]"
                  >
                    <option value="Full-time">Full-time</option>
                    <option value="Contract">Contract</option>
                    <option value="Part-time">Part-time</option>
                    <option value="Internship">Internship</option>
                  </select>
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-semibold text-[#111C18] mb-1">Department</label>
                  <select
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="w-full h-9 px-3 border border-[#DCE1DB] rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#0E5A46]"
                  >
                    <option value="Engineering">Engineering</option>
                    <option value="Design">Design</option>
                    <option value="Data">Data</option>
                    <option value="Product">Product</option>
                    <option value="Operations">Operations</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[#111C18] mb-1">Level</label>
                  <select
                    value={experienceLevel}
                    onChange={(e) => setExperienceLevel(e.target.value)}
                    className="w-full h-9 px-3 border border-[#DCE1DB] rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#0E5A46]"
                  >
                    <option value="Entry">Entry</option>
                    <option value="Mid">Mid</option>
                    <option value="Senior">Senior</option>
                    <option value="Staff">Staff</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[#111C18] mb-1">Min Years</label>
                  <input
                    type="number"
                    min={0}
                    max={25}
                    value={minYears}
                    onChange={(e) => setMinYears(Number(e.target.value))}
                    className="w-full h-9 px-3 font-mono border border-[#DCE1DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0E5A46]"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-semibold text-[#111C18] mb-1">Salary Min</label>
                  <input
                    type="number"
                    required
                    min={1000}
                    value={salaryMin}
                    onChange={(e) => setSalaryMin(Number(e.target.value))}
                    className="w-full h-9 px-3 font-mono border border-[#DCE1DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0E5A46]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#111C18] mb-1">Salary Max</label>
                  <input
                    type="number"
                    required
                    min={1000}
                    value={salaryMax}
                    onChange={(e) => setSalaryMax(Number(e.target.value))}
                    className="w-full h-9 px-3 font-mono border border-[#DCE1DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0E5A46]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#111C18] mb-1">Currency</label>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="w-full h-9 px-3 border border-[#DCE1DB] rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#0E5A46]"
                  >
                    <option value="USD">USD</option>
                    <option value="EUR">EUR</option>
                    <option value="GBP">GBP</option>
                    <option value="INR">INR</option>
                    <option value="CAD">CAD</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#111C18] mb-1">Required Skills (comma-separated)</label>
                <input
                  required
                  value={skillsText}
                  onChange={(e) => setSkillsText(e.target.value)}
                  className="w-full h-9 px-3 border border-[#DCE1DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0E5A46]"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#111C18] mb-1">Role Description</label>
                <textarea
                  required
                  rows={4}
                  minLength={30}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe core responsibilities, architecture, and team collaboration."
                  className="w-full p-3 border border-[#DCE1DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0E5A46]"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#111C18] mb-1">Requirements (one per line)</label>
                <textarea
                  rows={3}
                  value={requirementsText}
                  onChange={(e) => setRequirementsText(e.target.value)}
                  placeholder="4+ years with Node.js and Express&#10;Experience modeling MongoDB collections"
                  className="w-full p-3 border border-[#DCE1DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0E5A46]"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPostForm(false)}
                  className="px-4 py-2 font-semibold text-[#32403A] border border-[#DCE1DB] rounded-md hover:bg-[#F4F5F2] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 font-semibold text-white bg-[#0E5A46] rounded-md hover:bg-[#0A4435] disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Publishing…' : 'Publish Job'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
