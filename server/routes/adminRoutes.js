import { Router } from 'express';
import { z } from 'zod';
import { db, sanitizeUser } from '../db/repository.js';
import { requireAuth, requireRole } from '../utils/auth.js';

const router = Router();

router.use(requireAuth, requireRole('admin'));

const moderateJobSchema = z.object({
  moderationStatus: z.enum(['pending', 'approved', 'flagged', 'rejected']),
  moderationNote: z.string().trim().max(500).optional(),
  isOpen: z.boolean().optional(),
});

const updateUserSchema = z.object({
  role: z.enum(['candidate', 'employer', 'admin']).optional(),
  status: z.enum(['active', 'suspended']).optional(),
  reason: z.string().trim().max(300).optional(),
});

router.get('/overview', async (_req, res) => {
  const [stats, jobs, users, logs] = await Promise.all([
    db.getStats(),
    db.listJobs(),
    db.listUsers(),
    db.listModerationLogs(60),
  ]);

  res.json({
    stats,
    jobs,
    users: users.map(sanitizeUser),
    logs,
  });
});

router.patch('/jobs/:id/moderate', async (req, res) => {
  const id = String(req.params.id || '');
  const job = await db.findJobById(id);
  if (!job) {
    res.status(404).json({ error: 'Job posting not found.' });
    return;
  }

  const parsed = moderateJobSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid moderation action.' });
    return;
  }

  const updated = await db.updateJob(id, {
    moderationStatus: parsed.data.moderationStatus,
    moderationNote: parsed.data.moderationNote ?? '',
    ...(typeof parsed.data.isOpen === 'boolean' ? { isOpen: parsed.data.isOpen } : {}),
  });

  await db.addModerationLog({
    adminId: req.user._id,
    adminEmail: req.user.email,
    action: `job_${parsed.data.moderationStatus}`,
    targetType: 'job',
    targetId: job._id,
    targetLabel: `${job.title} (${job.company})`,
    reason: parsed.data.moderationNote || '',
  });

  res.json({ job: updated });
});

router.delete('/jobs/:id', async (req, res) => {
  const id = String(req.params.id || '');
  const job = await db.findJobById(id);
  if (!job) {
    res.status(404).json({ error: 'Job posting not found.' });
    return;
  }

  await db.deleteJob(id);
  await db.addModerationLog({
    adminId: req.user._id,
    adminEmail: req.user.email,
    action: 'job_deleted',
    targetType: 'job',
    targetId: job._id,
    targetLabel: `${job.title} (${job.company})`,
    reason: 'Removed by moderator.',
  });

  res.json({ ok: true });
});

router.patch('/users/:id', async (req, res) => {
  const id = String(req.params.id || '');
  const user = await db.findUserById(id);
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  const parsed = updateUserSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid user update.' });
    return;
  }

  if (user._id === req.user._id && parsed.data.status === 'suspended') {
    res.status(400).json({ error: 'You cannot suspend your own administrator account.' });
    return;
  }

  const updated = await db.updateUser(id, {
    ...(parsed.data.role ? { role: parsed.data.role } : {}),
    ...(parsed.data.status ? { status: parsed.data.status } : {}),
  });

  await db.addModerationLog({
    adminId: req.user._id,
    adminEmail: req.user.email,
    action: parsed.data.status ? `user_${parsed.data.status}` : 'user_role_updated',
    targetType: 'user',
    targetId: user._id,
    targetLabel: user.email,
    reason: parsed.data.reason || (parsed.data.role ? `Role set to ${parsed.data.role}` : ''),
  });

  res.json({ user: updated ? sanitizeUser(updated) : null });
});

export default router;
