import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/repository.js';
import { requireAuth, requireRole } from '../utils/auth.js';
import { computeJobMatch } from '../utils/jobMatcher.js';

const router = Router();

const applySchema = z.object({
  jobId: z.string().trim().min(1),
  coverNote: z.string().trim().max(2500).default(''),
});

const statusUpdateSchema = z.object({
  status: z.enum(['submitted', 'reviewing', 'shortlisted', 'interview', 'offered', 'rejected']),
  employerNotes: z.string().trim().max(1000).optional(),
});

router.post('/', requireAuth, requireRole('candidate', 'admin'), async (req, res) => {
  const parsed = applySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid application.' });
    return;
  }

  const job = await db.findJobById(parsed.data.jobId);
  if (!job || !job.isOpen || job.moderationStatus !== 'approved') {
    res.status(404).json({ error: 'This job is no longer accepting applications.' });
    return;
  }

  const existing = await db.findApplicationByJobAndCandidate(job._id, req.user._id);
  if (existing) {
    res.status(409).json({ error: 'You have already applied to this position.' });
    return;
  }

  const resume = await db.findResumeByUserId(req.user._id);
  const skills = resume?.skills?.length ? resume.skills : req.user.skills;
  const years = resume?.experienceYears || req.user.experienceYears || 0;
  const match = computeJobMatch(job, {
    skills,
    experienceYears: years,
    location: req.user.location || resume?.extractedLocation,
    titles: resume?.titles,
    rawText: resume?.rawText,
  });

  const application = await db.createApplication({
    jobId: job._id,
    candidateId: req.user._id,
    candidateName: req.user.name,
    candidateEmail: req.user.email,
    candidateHeadline: req.user.headline,
    coverNote: parsed.data.coverNote,
    resumeFileName: resume?.fileName || '',
    resumeSkills: skills,
    resumeYears: years,
    matchScore: match.matchScore,
    status: 'submitted',
    employerNotes: '',
  });

  res.status(201).json({ application });
});

router.get('/mine', requireAuth, async (req, res) => {
  const apps = await db.listApplications({ candidateId: req.user._id });
  const enriched = await Promise.all(
    apps.map(async (app) => {
      const job = await db.findJobById(app.jobId);
      return {
        ...app,
        jobTitle: job?.title || 'Removed Listing',
        company: job?.company || '',
        location: job?.location || '',
        workMode: job?.workMode || 'Remote',
      };
    })
  );
  res.json({ applications: enriched });
});

router.get('/employer', requireAuth, requireRole('employer', 'admin'), async (req, res) => {
  const myJobs = await db.listJobs(req.user.role === 'admin' ? undefined : { employerId: req.user._id });
  const jobMap = new Map(myJobs.map((j) => [j._id, j]));
  const apps = await db.listApplications({ jobIds: myJobs.map((j) => j._id) });

  const enriched = apps
    .map((app) => {
      const job = jobMap.get(app.jobId);
      return {
        ...app,
        jobTitle: job?.title || 'Job Listing',
        company: job?.company || '',
      };
    })
    .sort((a, b) => b.matchScore - a.matchScore);

  res.json({ applications: enriched });
});

router.patch('/:id/status', requireAuth, requireRole('employer', 'admin'), async (req, res) => {
  const id = String(req.params.id || '');
  const app = await db.findApplicationById(id);
  if (!app) {
    res.status(404).json({ error: 'Application not found.' });
    return;
  }

  const job = await db.findJobById(app.jobId);
  if (!job) {
    res.status(404).json({ error: 'Associated job not found.' });
    return;
  }

  if (req.user.role !== 'admin' && job.employerId !== req.user._id) {
    res.status(403).json({ error: 'Not authorized to manage applicants for this role.' });
    return;
  }

  const parsed = statusUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid status.' });
    return;
  }

  const updated = await db.updateApplication(id, {
    status: parsed.data.status,
    ...(parsed.data.employerNotes !== undefined ? { employerNotes: parsed.data.employerNotes } : {}),
  });

  res.json({ application: updated });
});

router.patch('/:id/withdraw', requireAuth, async (req, res) => {
  const id = String(req.params.id || '');
  const app = await db.findApplicationById(id);
  if (!app) {
    res.status(404).json({ error: 'Application not found.' });
    return;
  }
  if (app.candidateId !== req.user._id && req.user.role !== 'admin') {
    res.status(403).json({ error: 'Not authorized to withdraw this application.' });
    return;
  }

  const updated = await db.updateApplication(id, { status: 'withdrawn' });
  res.json({ application: updated });
});

export default router;
