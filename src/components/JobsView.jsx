import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, Search, SlidersHorizontal, X } from 'lucide-react';
import { apiRequest } from '../lib/api.js';
import { formatRelativeDate, formatSalary, matchToneClass } from '../lib/format.js';

const HERO_IMAGE = '/src/assets/images/hero_workspace_1798212811163.jpg';

const DEPARTMENTS = ['All', 'Engineering', 'Design', 'Data', 'Product', 'Operations'];
const WORK_MODES = ['All', 'Remote', 'Hybrid', 'On-site'];
const LEVELS = ['All', 'Entry', 'Mid', 'Senior', 'Staff'];

export function JobsView({ user, onOpenAuth, onSelectTab, refreshSignal }) {
  const [jobs, setJobs] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [query, setQuery] = useState('');
  const [department, setDepartment] = useState('All');
  const [workMode, setWorkMode] = useState('All');
  const [level, setLevel] = useState('All');
  const [selectedId, setSelectedId] = useState(null);

  const [appliedIds, setAppliedIds] = useState(new Set());
  const [applyModalJob, setApplyModalJob] = useState(null);
  const [coverNote, setCoverNote] = useState('');
  const [applying, setApplying] = useState(false);
  const [applyFeedback, setApplyFeedback] = useState(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (query.trim()) params.set('q', query.trim());
        if (department !== 'All') params.set('department', department);
        if (workMode !== 'All') params.set('workMode', workMode);
        if (level !== 'All') params.set('experienceLevel', level);

        const [jobsRes, statsRes] = await Promise.all([
          apiRequest(`/api/jobs?${params.toString()}`),
          apiRequest('/api/jobs/stats'),
        ]);

        if (!active) return;
        setJobs(jobsRes.jobs);
        setStats(statsRes.stats);
        if (jobsRes.jobs.length > 0) {
          setSelectedId((prev) =>
            prev && jobsRes.jobs.some((j) => j._id === prev) ? prev : jobsRes.jobs[0]._id
          );
        } else {
          setSelectedId(null);
        }
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load job listings.');
      } finally {
        if (active) setLoading(false);
      }
    }
    const timer = window.setTimeout(load, query ? 180 : 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query, department, workMode, level, user?._id, refreshSignal]);

  useEffect(() => {
    if (!user || user.role !== 'candidate') {
      setAppliedIds(new Set());
      return;
    }
    apiRequest('/api/applications/mine')
      .then((res) => {
        setAppliedIds(
          new Set(res.applications.filter((a) => a.status !== 'withdrawn').map((a) => a.jobId))
        );
      })
      .catch(() => {});
  }, [user, refreshSignal]);

  const selectedJob = useMemo(
    () => jobs.find((j) => j._id === selectedId) ?? jobs[0] ?? null,
    [jobs, selectedId]
  );

  const handleOpenApply = (job) => {
    setApplyFeedback(null);
    if (!user) {
      onOpenAuth();
      return;
    }
    if (user.role === 'employer') {
      setApplyFeedback({
        type: 'err',
        text: 'Employer accounts cannot submit job applications. Sign in as a candidate to apply.',
      });
      return;
    }
    setCoverNote('');
    setApplyModalJob(job);
  };

  const handleSubmitApplication = async (e) => {
    e.preventDefault();
    if (!applyModalJob) return;
    setApplying(true);
    setApplyFeedback(null);
    try {
      await apiRequest('/api/applications', {
        method: 'POST',
        body: JSON.stringify({
          jobId: applyModalJob._id,
          coverNote,
        }),
      });
      setAppliedIds((prev) => new Set(prev).add(applyModalJob._id));
      setJobs((prev) =>
        prev.map((j) =>
          j._id === applyModalJob._id ? { ...j, applicantsCount: j.applicantsCount + 1 } : j
        )
      );
      setApplyFeedback({ type: 'ok', text: `Application submitted to ${applyModalJob.company}.` });
      setApplyModalJob(null);
    } catch (err) {
      setApplyFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not submit application.',
      });
    } finally {
      setApplying(false);
    }
  };

  const resetFilters = () => {
    setQuery('');
    setDepartment('All');
    setWorkMode('All');
    setLevel('All');
  };

  const hasActiveFilters = query !== '' || department !== 'All' || workMode !== 'All' || level !== 'All';

  return (
    <div className="w-full">
      <section className="hero-grid-surface text-[#F4F5F2] border-b border-white/10">
        <div className="max-w-7xl mx-auto px-6 py-14 lg:py-18">
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center">
              <p className="text-xs font-semibold text-emerald-300 tracking-[0.06em] uppercase mb-4">
                Structured Hiring &middot; Resume Matching
              </p>
              <h1
                className="font-display font-bold tracking-tight text-[#F4F5F2] leading-[1.06]"
                style={{ fontSize: 'clamp(2.35rem, 4.2vw, 3.65rem)', textWrap: 'balance' }}
              >
                Find engineering and product roles matched to your real experience.
              </h1>
              <p className="mt-5 text-base text-[#C2CEC8] leading-relaxed max-w-2xl">
                Upload a PDF or DOCX resume to see transparent skill-by-skill fit scores across moderated listings, track every application, or import your profile directly from LinkedIn.
              </p>

              <div className="mt-8 flex flex-col sm:flex-row gap-3 max-w-xl">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#9AA8A1] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search title, skill, company, or city"
                    aria-label="Search job listings"
                    className="w-full h-11 pl-10 pr-4 text-sm text-[#F4F5F2] bg-white/10 border border-white/20 rounded-md placeholder:text-[#9AA8A1] focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:border-emerald-400 focus:bg-white/15 transition-colors"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => onSelectTab('match')}
                  className="h-11 px-5 text-sm font-semibold text-[#0B1612] bg-[#10B981] rounded-md hover:bg-emerald-400 transition-colors whitespace-nowrap shrink-0 flex items-center justify-center gap-2 cursor-pointer"
                >
                  Match Resume
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="relative h-64 sm:h-80 lg:h-full min-h-[280px] rounded-xl overflow-hidden bg-[#182721] border border-white/15 shadow-2xl shadow-black/25">
                <img
                  src={HERO_IMAGE}
                  alt="Modern engineering workspace overlooking the city skyline"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#111C18]/45 via-transparent to-transparent pointer-events-none" />
              </div>
            </div>
          </div>

          <div className="mt-12 pt-8 border-t border-white/12 grid grid-cols-2 lg:grid-cols-4 gap-8">
            <div>
              <p className="font-mono text-2xl font-semibold text-[#F4F5F2] tabular-nums">
                {stats ? stats.approvedJobs : '—'}
              </p>
              <p className="text-xs text-[#9AA8A1] mt-1">Verified open roles</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-semibold text-[#F4F5F2] tabular-nums">
                {stats ? stats.totalApplications : '—'}
              </p>
              <p className="text-xs text-[#9AA8A1] mt-1">Applications submitted</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-semibold text-[#D4A349] tabular-nums">
                {stats ? stats.pendingJobs + stats.flaggedJobs : '—'}
              </p>
              <p className="text-xs text-[#9AA8A1] mt-1">Listings in moderation queue</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-semibold text-emerald-300 tabular-nums">
                PDF / DOCX
              </p>
              <p className="text-xs text-[#9AA8A1] mt-1">Automated resume parsing</p>
            </div>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-6 py-10">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-[#DCE1DB]">
          <div className="flex items-center gap-1 p-1 bg-[#E7ECE7] rounded-lg overflow-x-auto">
            {DEPARTMENTS.map((dept) => (
              <button
                key={dept}
                type="button"
                onClick={() => setDepartment(dept)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  department === dept
                    ? 'bg-white text-[#111C18] shadow-sm'
                    : 'text-[#55635D] hover:text-[#111C18]'
                }`}
              >
                {dept}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 text-xs text-[#55635D]">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Filter:</span>
            </div>
            <select
              value={workMode}
              onChange={(e) => setWorkMode(e.target.value)}
              aria-label="Filter by work mode"
              className="h-9 px-3 text-xs font-medium text-[#111C18] bg-white border border-[#DCE1DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0E5A46]"
            >
              {WORK_MODES.map((m) => (
                <option key={m} value={m}>
                  {m === 'All' ? 'All work modes' : m}
                </option>
              ))}
            </select>
            <select
              value={level}
              onChange={(e) => setLevel(e.target.value)}
              aria-label="Filter by experience level"
              className="h-9 px-3 text-xs font-medium text-[#111C18] bg-white border border-[#DCE1DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0E5A46]"
            >
              {LEVELS.map((l) => (
                <option key={l} value={l}>
                  {l === 'All' ? 'All levels' : `${l} level`}
                </option>
              ))}
            </select>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="h-9 px-3 text-xs font-medium text-[#0E5A46] hover:text-[#0A4435] underline cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {applyFeedback && (
          <div
            role="status"
            className={`mt-6 px-4 py-3 text-sm rounded-md border flex items-center justify-between ${
              applyFeedback.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-red-50 border-red-200 text-red-900'
            }`}
          >
            <span>{applyFeedback.text}</span>
            <button
              type="button"
              onClick={() => setApplyFeedback(null)}
              aria-label="Dismiss notification"
              className="p-1 hover:opacity-70 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {error && (
          <div role="alert" className="mt-6 px-4 py-3 text-sm bg-red-50 border border-red-200 text-red-800 rounded-md">
            {error}
          </div>
        )}

        <div className="mt-8 grid lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between text-xs text-[#55635D] pb-2">
              <span className="tabular-nums">
                {loading ? 'Loading roles…' : `${jobs.length} open ${jobs.length === 1 ? 'role' : 'roles'}`}
              </span>
              {user?.role === 'candidate' && user.skills.length > 0 && (
                <span>Sorted by latest &middot; match scores active</span>
              )}
            </div>

            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="h-28 bg-white border border-[#DCE1DB] rounded-lg animate-pulse" />
                ))}
              </div>
            ) : jobs.length === 0 ? (
              <div className="bg-white border border-[#DCE1DB] rounded-lg p-8 text-center">
                <p className="text-sm font-semibold text-[#111C18]">No matching listings</p>
                <p className="text-xs text-[#55635D] mt-1">
                  Try broadening your search query or clearing active filters.
                </p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-4 px-4 py-2 text-xs font-semibold text-[#F4F5F2] bg-[#111C18] rounded-md hover:bg-[#0E5A46] transition-colors cursor-pointer"
                >
                  Clear filters
                </button>
              </div>
            ) : (
              jobs.map((job) => {
                const isSelected = selectedJob?._id === job._id;
                const applied = appliedIds.has(job._id);
                return (
                  <button
                    key={job._id}
                    type="button"
                    onClick={() => setSelectedId(job._id)}
                    className={`w-full text-left p-5 rounded-lg border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-white border-[#0E5A46] ring-1 ring-[#0E5A46]/25 shadow-sm'
                        : 'bg-white border-[#DCE1DB] hover:border-[#B6C2B9]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-xs text-[#55635D]">
                          {job.company}
                          <span aria-hidden="true"> &middot; </span>
                          {job.department}
                        </p>
                        <h3 className="font-display text-base font-semibold text-[#111C18] mt-1 truncate">
                          {job.title}
                        </h3>
                      </div>
                      {typeof job.matchScore === 'number' && (
                        <span className={`font-mono text-xs font-semibold tabular-nums shrink-0 ${matchToneClass(job.matchScore)}`}>
                          {job.matchScore}% fit
                        </span>
                      )}
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#4C5A54]">
                      <span>{job.location}</span>
                      <span aria-hidden="true" className="text-[#C4CDC7]">&middot;</span>
                      <span>{job.workMode}</span>
                      <span aria-hidden="true" className="text-[#C4CDC7]">&middot;</span>
                      <span className="font-mono tabular-nums text-[#111C18]">
                        {formatSalary(job.salaryMin, job.salaryMax, job.currency)}
                      </span>
                    </div>

                    <div className="mt-3 flex items-center justify-between text-xs text-[#72817A]">
                      <span>
                        {job.experienceLevel} &middot; {formatRelativeDate(job.createdAt)}
                      </span>
                      {applied && (
                        <span className="text-[#0E5A46] font-semibold inline-flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" />
                          Applied
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          <div className="lg:col-span-7 lg:sticky lg:top-24">
            {selectedJob ? (
              <div className="bg-white border border-[#DCE1DB] rounded-lg p-7 sm:p-8 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-6 border-b border-[#DCE1DB]">
                  <div>
                    <p className="text-xs font-medium text-[#55635D]">
                      {selectedJob.company}
                      <span aria-hidden="true"> &middot; </span>
                      {selectedJob.department}
                      <span aria-hidden="true"> &middot; </span>
                      Posted {formatRelativeDate(selectedJob.createdAt)}
                    </p>
                    <h2 className="font-display text-2xl font-bold text-[#111C18] mt-1.5 tracking-tight">
                      {selectedJob.title}
                    </h2>
                    <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[#4C5A54]">
                      <span>{selectedJob.location}</span>
                      <span aria-hidden="true" className="text-[#C4CDC7]">&middot;</span>
                      <span>{selectedJob.workMode}</span>
                      <span aria-hidden="true" className="text-[#C4CDC7]">&middot;</span>
                      <span>{selectedJob.employmentType}</span>
                      <span aria-hidden="true" className="text-[#C4CDC7]">&middot;</span>
                      <span className="font-mono font-medium text-[#111C18] tabular-nums">
                        {formatSalary(selectedJob.salaryMin, selectedJob.salaryMax, selectedJob.currency)}
                      </span>
                    </div>
                  </div>

                  <div className="shrink-0">
                    {appliedIds.has(selectedJob._id) ? (
                      <span className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-[#0E5A46] bg-emerald-50 border border-emerald-200 rounded-md">
                        <Check className="w-4 h-4" />
                        Application Sent
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleOpenApply(selectedJob)}
                        className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0E5A46] rounded-md hover:bg-[#0A4435] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Apply Now
                      </button>
                    )}
                  </div>
                </div>

                {typeof selectedJob.matchScore === 'number' && (
                  <div className="py-5 border-b border-[#DCE1DB] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold text-[#111C18]">Your profile match</p>
                      <p className="text-xs text-[#55635D] mt-0.5">
                        Matched skills:{' '}
                        {selectedJob.matchedSkills?.length
                          ? selectedJob.matchedSkills.join(', ')
                          : 'None yet'}
                      </p>
                      {selectedJob.missingSkills && selectedJob.missingSkills.length > 0 && (
                        <p className="text-xs text-[#55635D] mt-0.5">
                          Missing skills: {selectedJob.missingSkills.join(', ')}
                        </p>
                      )}
                    </div>
                    <p className={`font-mono text-2xl font-semibold tabular-nums shrink-0 ${matchToneClass(selectedJob.matchScore)}`}>
                      {selectedJob.matchScore}%
                    </p>
                  </div>
                )}

                <div className="py-6 space-y-6">
                  <div>
                    <h3 className="font-display text-sm font-semibold text-[#111C18]">About the Role</h3>
                    <p className="mt-2 text-sm text-[#32403A] leading-relaxed max-w-[68ch]">
                      {selectedJob.description}
                    </p>
                  </div>

                  {selectedJob.requirements.length > 0 && (
                    <div>
                      <h3 className="font-display text-sm font-semibold text-[#111C18]">Requirements</h3>
                      <ul className="mt-2.5 space-y-2 text-sm text-[#32403A] list-disc pl-5">
                        {selectedJob.requirements.map((req, idx) => (
                          <li key={idx} className="leading-relaxed">{req}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="pt-4 border-t border-[#EDF0EC] grid sm:grid-cols-3 gap-6 text-xs">
                    <div>
                      <p className="text-[#55635D]">Core Skills</p>
                      <p className="text-[#111C18] font-medium mt-1 leading-relaxed">
                        {selectedJob.skills.join(' · ')}
                      </p>
                    </div>
                    <div>
                      <p className="text-[#55635D]">Experience Required</p>
                      <p className="text-[#111C18] font-medium mt-1 tabular-nums">
                        {selectedJob.experienceLevel} ({selectedJob.minYears}+ yrs)
                      </p>
                    </div>
                    <div>
                      <p className="text-[#55635D]">Applicants</p>
                      <p className="text-[#111C18] font-mono font-medium mt-1 tabular-nums">
                        {selectedJob.applicantsCount} submitted
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-white border border-[#DCE1DB] rounded-lg p-12 text-center text-sm text-[#55635D]">
                Select a job listing on the left to inspect requirements and apply.
              </div>
            )}
          </div>
        </div>
      </section>

      {applyModalJob && (
        <div
          className="fixed inset-0 z-50 bg-[#111C18]/60 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="apply-modal-title"
        >
          <div className="bg-white border border-[#DCE1DB] rounded-lg max-w-lg w-full p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#DCE1DB]">
              <div>
                <p className="text-xs text-[#55635D]">{applyModalJob.company}</p>
                <h2 id="apply-modal-title" className="font-display text-lg font-bold text-[#111C18] mt-0.5">
                  Apply for {applyModalJob.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setApplyModalJob(null)}
                aria-label="Close modal"
                className="p-1 text-[#72817A] hover:text-[#111C18] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitApplication} className="mt-5 space-y-4">
              <div className="text-xs text-[#4C5A54] bg-[#F4F5F2] border border-[#DCE1DB] rounded-md p-3.5">
                Submitting as <strong className="text-[#111C18]">{user?.name}</strong> ({user?.email}).
                Your saved skills and parsed resume summary are automatically attached to compute your match score.
              </div>

              <div>
                <label htmlFor="cover-note" className="block text-xs font-semibold text-[#111C18] mb-1.5">
                  Cover Note (optional)
                </label>
                <textarea
                  id="cover-note"
                  rows={4}
                  value={coverNote}
                  onChange={(e) => setCoverNote(e.target.value)}
                  placeholder="Highlight relevant projects, MongoDB/React/Node systems you have shipped, or availability."
                  className="w-full p-3 text-sm text-[#111C18] border border-[#DCE1DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0E5A46] resize-y"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setApplyModalJob(null)}
                  className="px-4 py-2 text-xs font-semibold text-[#32403A] border border-[#DCE1DB] rounded-md hover:bg-[#F4F5F2] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={applying}
                  className="px-5 py-2 text-xs font-semibold text-white bg-[#0E5A46] rounded-md hover:bg-[#0A4435] disabled:opacity-60 cursor-pointer"
                >
                  {applying ? 'Submitting…' : 'Submit Application'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
