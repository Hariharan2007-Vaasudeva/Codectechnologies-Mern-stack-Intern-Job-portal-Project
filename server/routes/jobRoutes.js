import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/repository.js';
import { attachOptionalUser, requireAuth, requireRole } from '../utils/auth.js';
import { computeJobMatch } from '../utils/jobMatcher.js';

const router = Router();

const createJobSchema = z.object({
  title: z.string().trim().min(3, 'Job title is required').max(120),
  company: z.string().trim().min(2, 'Company name is required').max(100),
  location: z.string().trim().min(2, 'Location is required').max(100),
  workMode: z.enum(['Remote', 'Hybrid', 'On-site']).default('Hybrid'),
  employmentType: z.enum(['Full-time', 'Contract', 'Part-time', 'Internship']).default('Full-time'),
  department: z.string().trim().min(2).max(60).default('Engineering'),
  experienceLevel: z.enum(['Entry', 'Mid', 'Senior', 'Staff']).default('Mid'),
  minYears: z.number().min(0).max(25).default(2),
  salaryMin: z.number().min(1000).max(2000000),
  salaryMax: z.number().min(1000).max(3000000),
  currency: z.enum(['USD', 'EUR', 'GBP', 'INR', 'CAD']).default('USD'),
  description: z.string().trim().min(30, 'Provide at least 30 characters describing the role').max(5000),
  requirements: z.array(z.string().trim().min(2).max(240)).max(20).default([]),
  skills: z.array(z.string().trim().min(1).max(40)).min(1, 'List at least one skill').max(25),
});

const updateJobSchema = createJobSchema.partial().extend({
  isOpen: z.boolean().optional(),
});

router.get('/stats', async (_req, res) => {
  const stats = await db.getStats();
  res.json({ stats });
});

function pickQueryOption(value, allowed) {
  return typeof value === 'string' && allowed.includes(value) ? value : undefined;
}

router.get('/', attachOptionalUser, async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : undefined;
  const department =
    typeof req.query.department === 'string' && req.query.department !== 'All'
      ? req.query.department.trim()
      : undefined;
  const workMode = pickQueryOption(req.query.workMode, ['Remote', 'Hybrid', 'On-site']);
  const employmentType = pickQueryOption(req.query.employmentType, [
    'Full-time',
    'Contract',
    'Part-time',
    'Internship',
  ]);
  const experienceLevel = pickQueryOption(req.query.experienceLevel, [
    'Entry',
    'Mid',
    'Senior',
    'Staff',
  ]);

  const jobs = await db.listJobs({
    q,
    department,
    workMode,
    employmentType,
    experienceLevel,
    moderationStatus: 'approved',
    onlyOpen: true,
  });

  if (req.user && req.user.role === 'candidate') {
    const resume = await db.findResumeByUserId(req.user._id);
    const skills = resume?.skills?.length ? resume.skills : req.user.skills;
    const years = resume?.experienceYears || req.user.experienceYears || 0;
    if (skills.length > 0) {
      const enriched = jobs.map((job) => {
        const match = computeJobMatch(job, {
          skills,
          experienceYears: years,
          location: req.user.location || resume?.extractedLocation,
          titles: resume?.titles,
          rawText: resume?.rawText,
        });
        return {
          ...job,
          matchScore: match.matchScore,
          matchedSkills: match.matchedSkills,
          missingSkills: match.missingSkills,
        };
      });
      res.json({ jobs: enriched });
      return;
    }
  }

  res.json({ jobs });
});

router.get('/mine', requireAuth, requireRole('employer', 'admin'), async (req, res) => {
  const jobs = await db.listJobs(req.user.role === 'admin' ? undefined : { employerId: req.user._id });
  res.json({ jobs });
});

router.get('/:id', attachOptionalUser, async (req, res) => {
  const id = String(req.params.id || '');
  const job = await db.findJobById(id);
  if (!job) {
    res.status(404).json({ error: 'Job listing not found.' });
    return;
  }

  const isOwnerOrAdmin = req.user && (req.user.role === 'admin' || req.user._id === job.employerId);
  if (job.moderationStatus !== 'approved' && !isOwnerOrAdmin) {
    res.status(404).json({ error: 'Job listing is not currently public.' });
    return;
  }

  let hasApplied = false;
  if (req.user) {
    const existingApp = await db.findApplicationByJobAndCandidate(job._id, req.user._id);
    hasApplied = Boolean(existingApp);
  }

  res.json({ job, hasApplied });
});

router.post('/', requireAuth, requireRole('employer', 'admin'), async (req, res) => {
  const parsed = createJobSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid job listing payload.' });
    return;
  }

  if (parsed.data.salaryMax < parsed.data.salaryMin) {
    res.status(400).json({ error: 'Maximum salary must be greater than or equal to minimum salary.' });
    return;
  }

  const autoApprove = req.user.role === 'admin';
  const created = await db.createJob({
    ...parsed.data,
    employerId: req.user._id,
    employerName: req.user.name,
    moderationStatus: autoApprove ? 'approved' : 'pending',
    moderationNote: autoApprove ? '' : 'Submitted for administrator review before public listing.',
    isOpen: true,
  });

  res.status(201).json({ job: created });
});

router.put('/:id', requireAuth, requireRole('employer', 'admin'), async (req, res) => {
  const id = String(req.params.id || '');
  const existing = await db.findJobById(id);
  if (!existing) {
    res.status(404).json({ error: 'Job listing not found.' });
    return;
  }
  if (req.user.role !== 'admin' && existing.employerId !== req.user._id) {
    res.status(403).json({ error: 'You can only edit your own job postings.' });
    return;
  }

  const parsed = updateJobSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid job update payload.' });
    return;
  }

  const minSal = parsed.data.salaryMin ?? existing.salaryMin;
  const maxSal = parsed.data.salaryMax ?? existing.salaryMax;
  if (maxSal < minSal) {
    res.status(400).json({ error: 'Maximum salary must be greater than or equal to minimum salary.' });
    return;
  }

  const updated = await db.updateJob(id, parsed.data);
  res.json({ job: updated });
});

router.delete('/:id', requireAuth, requireRole('employer', 'admin'), async (req, res) => {
  const id = String(req.params.id || '');
  const existing = await db.findJobById(id);
  if (!existing) {
    res.status(404).json({ error: 'Job listing not found.' });
    return;
  }
  if (req.user.role !== 'admin' && existing.employerId !== req.user._id) {
    res.status(403).json({ error: 'You can only remove your own job postings.' });
    return;
  }

  await db.deleteJob(id);
  res.json({ ok: true });
});

export default router;
