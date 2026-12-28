import 'dotenv/config';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { connectDatabase } from './server/db/connect.js';
import { ensureSeedJobs } from './server/db/repository.js';
import adminRoutes from './server/routes/adminRoutes.js';
import applicationRoutes from './server/routes/applicationRoutes.js';
import authRoutes from './server/routes/authRoutes.js';
import jobRoutes from './server/routes/jobRoutes.js';
import linkedinRoutes from './server/routes/linkedinRoutes.js';
import resumeRoutes from './server/routes/resumeRoutes.js';

async function startServer() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));
  app.use(cookieParser());

  const { mode, dbName } = await connectDatabase();
  await ensureSeedJobs();

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, database: mode, dbName: dbName || null });
  });

  app.use(linkedinRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/jobs', jobRoutes);
  app.use('/api/applications', applicationRoutes);
  app.use('/api/resumes', resumeRoutes);
  app.use('/api/admin', adminRoutes);

  app.use('/api', (err, _req, res, _next) => {
    console.error('Unhandled API error:', err);
    res.status(500).json({ error: 'An unexpected server error occurred.' });
  });

  const port = Number(process.env.PORT || 3000);
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve('dist');
    app.use(express.static(distPath));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`SGH Tech MERN server listening on http://0.0.0.0:${port} (db: ${mode})`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
