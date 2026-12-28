import { useRef, useState } from 'react';
import { Check, FileText, Upload } from 'lucide-react';
import { apiRequest } from '../lib/api.js';
import { formatSalary, matchToneClass } from '../lib/format.js';

const SAMPLE_RESUME = `Jordan Patel
San Francisco, CA
jordan.patel@example.com | (415) 555-0194

Summary
Senior Full-Stack Engineer with 6 years of experience designing high-throughput web applications using React, JavaScript, Node.js, Express, and MongoDB. Experienced with REST APIs, OAuth 2.0 integrations, Docker, and AWS deployments.

Experience
Senior Software Engineer — Finline Systems (2022 - Present)
- Built multi-tenant merchant reporting portals with React, Tailwind CSS, and Express.js.
- Modeled and indexed MongoDB Atlas collections handling 12M+ daily transactions.
- Implemented automated CI/CD pipelines with Docker and GitHub Actions.

Full-Stack Developer — MetroGrid Labs (2020 - 2022)
- Developed Node.js API gateways and Redis-backed caching layers.
- Collaborated with design systems teams to improve WCAG accessibility across core views.

Education
B.S. in Computer Science, University of California, Davis`;

export function ResumeMatcherView({ user, onOpenAuth, onResumeSaved }) {
  const [mode, setMode] = useState('upload');
  const [pastedText, setPastedText] = useState('');
  const [parsing, setParsing] = useState(false);
  const [error, setError] = useState(null);
  const [fileName, setFileName] = useState(null);
  const [parsed, setParsed] = useState(null);
  const [matches, setMatches] = useState([]);
  const [appliedJobIds, setAppliedJobIds] = useState(new Set());
  const [statusMessage, setStatusMessage] = useState(null);
  const fileInputRef = useRef(null);

  const handleFileUpload = async (file) => {
    setError(null);
    setStatusMessage(null);
    setParsing(true);
    try {
      const formData = new FormData();
      formData.append('resume', file);
      const res = await apiRequest('/api/resumes/parse-upload', {
        method: 'POST',
        body: formData,
      });
      setFileName(res.fileName);
      setParsed(res.parsed);
      setMatches(res.matches);
      if (user) {
        setStatusMessage('Parsed profile saved to your candidate account.');
        onResumeSaved();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to parse uploaded resume.');
    } finally {
      setParsing(false);
    }
  };

  const handleParseText = async (textToParse) => {
    const content = (textToParse ?? pastedText).trim();
    if (content.length < 20) {
      setError('Paste at least 20 characters of resume text before matching.');
      return;
    }
    setError(null);
    setStatusMessage(null);
    setParsing(true);
    try {
      const res = await apiRequest('/api/resumes/parse-text', {
        method: 'POST',
        body: JSON.stringify({ text: content, fileName: 'resume-text.txt' }),
      });
      setFileName(res.fileName);
      setParsed(res.parsed);
      setMatches(res.matches);
      if (user) {
        setStatusMessage('Parsed profile saved to your candidate account.');
        onResumeSaved();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to parse resume text.');
    } finally {
      setParsing(false);
    }
  };

  const handleQuickApply = async (jobId, company) => {
    if (!user) {
      onOpenAuth();
      return;
    }
    if (user.role === 'employer') {
      setError('Employer accounts cannot submit job applications. Sign in as a candidate.');
      return;
    }
    try {
      await apiRequest('/api/applications', {
        method: 'POST',
        body: JSON.stringify({ jobId, coverNote: 'Applied directly via Resume Matcher.' }),
      });
      setAppliedJobIds((prev) => new Set(prev).add(jobId));
      setStatusMessage(`Application submitted to ${company}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not apply to this role.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-10">
      <div className="max-w-2xl pb-8 border-b border-[#DCE1DB]">
        <p className="text-xs font-semibold text-[#0E5A46] tracking-[0.06em] uppercase mb-2">
          Resume Parsing &amp; Job Matching
        </p>
        <h1 className="font-display text-3xl font-bold text-[#111C18] tracking-tight">
          Parse your resume and inspect ranked job fit.
        </h1>
        <p className="mt-3 text-sm text-[#4C5A54] leading-relaxed">
          We extract skills, years of experience, education, and target roles from PDF, DOCX, or plain text files, then rank every approved opening with a transparent weighting: skills (55%), experience (20%), role alignment (15%), and location (10%).
        </p>
      </div>

      <div className="mt-8 grid lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-[#DCE1DB] rounded-lg p-6 shadow-sm">
            <div className="flex items-center gap-1 p-1 bg-[#E7ECE7] rounded-lg mb-5">
              <button
                type="button"
                onClick={() => setMode('upload')}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  mode === 'upload' ? 'bg-white text-[#111C18] shadow-sm' : 'text-[#55635D] hover:text-[#111C18]'
                }`}
              >
                Upload File
              </button>
              <button
                type="button"
                onClick={() => setMode('paste')}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  mode === 'paste' ? 'bg-white text-[#111C18] shadow-sm' : 'text-[#55635D] hover:text-[#111C18]'
                }`}
              >
                Paste Resume Text
              </button>
            </div>

            {mode === 'upload' ? (
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.docx,.txt,.md"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleFileUpload(f);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  disabled={parsing}
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const f = e.dataTransfer.files?.[0];
                    if (f) handleFileUpload(f);
                  }}
                  className="w-full border border-dashed border-[#B6C2B9] hover:border-[#0E5A46] rounded-lg p-8 text-center transition-colors bg-[#F4F5F2] hover:bg-emerald-50/40 cursor-pointer"
                >
                  <Upload className="w-6 h-6 text-[#0E5A46] mx-auto mb-3" />
                  <p className="text-sm font-semibold text-[#111C18]">
                    {parsing ? 'Extracting text and skills…' : 'Choose a resume file or drop it here'}
                  </p>
                  <p className="text-xs text-[#55635D] mt-1">
                    Supports PDF, DOCX, TXT, and MD (up to 5 MB)
                  </p>
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <textarea
                  rows={10}
                  value={pastedText}
                  onChange={(e) => setPastedText(e.target.value)}
                  placeholder="Paste your resume summary, experience, skills, and education..."
                  className="w-full p-3 text-xs leading-relaxed text-[#111C18] bg-[#F4F5F2] border border-[#DCE1DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0E5A46] focus:bg-white font-sans"
                />
                <button
                  type="button"
                  disabled={parsing}
                  onClick={() => handleParseText()}
                  className="w-full h-10 text-xs font-semibold text-white bg-[#0E5A46] rounded-md hover:bg-[#0A4435] disabled:opacity-60 cursor-pointer"
                >
                  {parsing ? 'Parsing & Matching…' : 'Parse Resume & Match Jobs'}
                </button>
              </div>
            )}

            <div className="mt-4 pt-4 border-t border-[#EDF0EC] flex items-center justify-between text-xs">
              <span className="text-[#55635D]">Want to test immediately?</span>
              <button
                type="button"
                onClick={() => {
                  setMode('paste');
                  setPastedText(SAMPLE_RESUME);
                  handleParseText(SAMPLE_RESUME);
                }}
                className="font-semibold text-[#0E5A46] hover:underline cursor-pointer"
              >
                Try sample MERN resume
              </button>
            </div>
          </div>

          {error && (
            <div role="alert" className="px-4 py-3 text-xs bg-red-50 border border-red-200 text-red-800 rounded-md">
              {error}
            </div>
          )}

          {statusMessage && (
            <div role="status" className="px-4 py-3 text-xs bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-md">
              {statusMessage}
            </div>
          )}

          {parsed && (
            <div className="bg-white border border-[#DCE1DB] rounded-lg p-6 space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-[#EDF0EC]">
                <FileText className="w-4 h-4 text-[#0E5A46]" />
                <h2 className="font-display text-sm font-semibold text-[#111C18]">
                  Parsed Profile{fileName ? ` — ${fileName}` : ''}
                </h2>
              </div>

              <dl className="grid grid-cols-2 gap-4 text-xs">
                <div>
                  <dt className="text-[#55635D]">Candidate</dt>
                  <dd className="text-[#111C18] font-medium mt-0.5">{parsed.extractedName || 'Not detected'}</dd>
                </div>
                <div>
                  <dt className="text-[#55635D]">Experience</dt>
                  <dd className="text-[#111C18] font-mono font-medium mt-0.5 tabular-nums">
                    {parsed.experienceYears} {parsed.experienceYears === 1 ? 'year' : 'years'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#55635D]">Email</dt>
                  <dd className="text-[#111C18] font-medium mt-0.5 truncate">{parsed.extractedEmail || 'Not detected'}</dd>
                </div>
                <div>
                  <dt className="text-[#55635D]">Location</dt>
                  <dd className="text-[#111C18] font-medium mt-0.5">{parsed.extractedLocation || 'Not detected'}</dd>
                </div>
              </dl>

              <div className="pt-3 border-t border-[#EDF0EC]">
                <p className="text-xs text-[#55635D] mb-1">
                  Extracted Skills ({parsed.skills.length})
                </p>
                <p className="text-xs text-[#111C18] font-medium leading-relaxed">
                  {parsed.skills.length > 0 ? parsed.skills.join(' · ') : 'No technical skills recognized yet.'}
                </p>
              </div>

              {parsed.education.length > 0 && (
                <div className="pt-3 border-t border-[#EDF0EC]">
                  <p className="text-xs text-[#55635D] mb-1">Education</p>
                  <ul className="space-y-1 text-xs text-[#32403A]">
                    {parsed.education.map((edu, i) => (
                      <li key={i}>{edu}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="lg:col-span-7">
          {matches.length === 0 ? (
            <div className="bg-white border border-[#DCE1DB] rounded-lg p-12 text-center">
              <p className="font-display text-base font-semibold text-[#111C18]">
                No match results yet
              </p>
              <p className="text-xs text-[#55635D] mt-1.5 max-w-sm mx-auto">
                Upload a PDF/DOCX resume or paste your profile text to rank every approved job posting by skill and experience alignment.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-[#55635D] pb-1">
                <span className="tabular-nums">Ranked matches across {matches.length} open roles</span>
                {!user && (
                  <button type="button" onClick={onOpenAuth} className="text-[#0E5A46] font-semibold hover:underline cursor-pointer">
                    Sign in to save &amp; apply
                  </button>
                )}
              </div>

              {matches.map((m) => {
                const applied = appliedJobIds.has(m.job._id);
                return (
                  <div key={m.job._id} className="bg-white border border-[#DCE1DB] rounded-lg p-6">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <div>
                        <p className="text-xs text-[#55635D]">
                          {m.job.company} &middot; {m.job.location} &middot; {m.job.workMode}
                        </p>
                        <h3 className="font-display text-lg font-semibold text-[#111C18] mt-1">
                          {m.job.title}
                        </h3>
                        <p className="text-xs font-mono text-[#32403A] tabular-nums mt-1">
                          {formatSalary(m.job.salaryMin, m.job.salaryMax, m.job.currency)} &middot; {m.job.minYears}+ yrs required
                        </p>
                      </div>

                      <div className="flex items-center gap-4 shrink-0">
                        <div className="text-right">
                          <p className={`font-mono text-2xl font-bold tabular-nums leading-none ${matchToneClass(m.matchScore)}`}>
                            {m.matchScore}%
                          </p>
                          <p className="text-[11px] text-[#55635D] mt-1">match score</p>
                        </div>
                        {applied ? (
                          <span className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-[#0E5A46] bg-emerald-50 border border-emerald-200 rounded-md">
                            <Check className="w-3.5 h-3.5" />
                            Applied
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleQuickApply(m.job._id, m.job.company)}
                            className="px-4 py-2 text-xs font-semibold text-[#F4F5F2] bg-[#111C18] rounded-md hover:bg-[#0E5A46] transition-colors whitespace-nowrap cursor-pointer"
                          >
                            Apply
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="mt-5 pt-4 border-t border-[#EDF0EC] grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                      <div>
                        <p className="text-[#55635D]">Skills</p>
                        <p className="font-mono font-semibold text-[#111C18] tabular-nums mt-0.5">
                          {m.breakdown.skillScore} / 55
                        </p>
                      </div>
                      <div>
                        <p className="text-[#55635D]">Experience</p>
                        <p className="font-mono font-semibold text-[#111C18] tabular-nums mt-0.5">
                          {m.breakdown.experienceScore} / 20
                        </p>
                      </div>
                      <div>
                        <p className="text-[#55635D]">Role Alignment</p>
                        <p className="font-mono font-semibold text-[#111C18] tabular-nums mt-0.5">
                          {m.breakdown.keywordScore} / 15
                        </p>
                      </div>
                      <div>
                        <p className="text-[#55635D]">Location</p>
                        <p className="font-mono font-semibold text-[#111C18] tabular-nums mt-0.5">
                          {m.breakdown.locationScore} / 10
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 space-y-1 text-xs">
                      <p className="text-[#32403A]">
                        <span className="font-semibold text-[#0E5A46]">Matched:</span>{' '}
                        {m.matchedSkills.length > 0 ? m.matchedSkills.join(', ') : 'None detected'}
                      </p>
                      {m.missingSkills.length > 0 && (
                        <p className="text-[#4C5A54]">
                          <span className="font-semibold text-[#111C18]">Missing:</span>{' '}
                          {m.missingSkills.join(', ')}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
