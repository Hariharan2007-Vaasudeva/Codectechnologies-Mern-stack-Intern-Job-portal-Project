import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { db } from '../db/repository.js';
import { attachOptionalUser, requireAuth } from '../utils/auth.js';
import { rankJobsForProfile } from '../utils/jobMatcher.js';
import { extractTextFromFile, parseResumeText } from '../utils/resumeParser.js';

const router = Router();

const ALLOWED_EXTENSIONS = new Set(['pdf', 'docx', 'txt', 'md']);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = file.originalname.toLowerCase().split('.').pop() || '';
    if (ALLOWED_EXTENSIONS.has(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF, DOCX, TXT, and MD resume files are supported.'));
    }
  },
});

const pasteSchema = z.object({
  text: z.string().trim().min(20, 'Paste at least 20 characters of resume text.').max(25000),
  fileName: z.string().trim().max(100).optional(),
});

const matchSchema = z.object({
  skills: z.array(z.string().trim().min(1).max(40)).max(50),
  experienceYears: z.number().min(0).max(50).default(0),
  location: z.string().trim().max(80).optional(),
  titles: z.array(z.string().trim().max(80)).max(10).optional(),
  rawText: z.string().max(25000).optional(),
});

router.get('/mine', requireAuth, async (req, res) => {
  const resume = await db.findResumeByUserId(req.user._id);
  res.json({ resume });
});

async function scoreAndSaveResume(req, parsed, fileName, source) {
  const jobs = await db.listJobs({ moderationStatus: 'approved', onlyOpen: true });
  const matches = rankJobsForProfile(jobs, {
    skills: parsed.skills,
    experienceYears: parsed.experienceYears,
    location: parsed.extractedLocation || req.user?.location,
    titles: parsed.titles,
    rawText: parsed.rawText,
  });

  let savedResume = null;
  if (req.user) {
    savedResume = await db.upsertResume({
      userId: req.user._id,
      fileName,
      rawText: parsed.rawText,
      extractedName: parsed.extractedName,
      extractedEmail: parsed.extractedEmail,
      extractedPhone: parsed.extractedPhone,
      extractedLocation: parsed.extractedLocation,
      skills: parsed.skills,
      experienceYears: parsed.experienceYears,
      education: parsed.education,
      titles: parsed.titles,
      summary: parsed.summary,
      source,
    });

    await db.updateUser(req.user._id, {
      skills: parsed.skills.length > 0 ? parsed.skills : req.user.skills,
      experienceYears: parsed.experienceYears || req.user.experienceYears,
      location: req.user.location || parsed.extractedLocation,
    });
  }

  return { fileName, parsed, savedResume, matches };
}

router.post('/parse-upload', attachOptionalUser, (req, res) => {
  upload.single('resume')(req, res, async (err) => {
    if (err) {
      res.status(400).json({ error: err.message || 'File upload failed.' });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: 'Please select a PDF, DOCX, or TXT resume file.' });
      return;
    }

    try {
      const rawText = await extractTextFromFile(
        req.file.buffer,
        req.file.originalname,
        req.file.mimetype
      );
      if (!rawText || rawText.length < 15) {
        res.status(400).json({
          error: 'Could not extract readable text from this file. Try pasting your resume text instead.',
        });
        return;
      }

      const parsed = parseResumeText(rawText);
      const fileName = req.file.originalname.slice(0, 120);
      const result = await scoreAndSaveResume(req, parsed, fileName, 'upload');
      res.json({ ...result, fileName: req.file.originalname });
    } catch (parseErr) {
      console.error('Resume extraction error:', parseErr);
      res.status(500).json({
        error: 'Unable to parse that resume file. Try a standard text-based PDF, DOCX, or TXT file.',
      });
    }
  });
});

router.post('/parse-text', attachOptionalUser, async (req, res) => {
  const result = pasteSchema.safeParse(req.body);
  if (!result.success) {
    res.status(400).json({ error: result.error.issues[0]?.message || 'Invalid resume text.' });
    return;
  }

  const parsed = parseResumeText(result.data.text);
  const fileName = result.data.fileName || 'pasted-resume.txt';
  res.json(await scoreAndSaveResume(req, parsed, fileName, 'paste'));
});

router.post('/match', attachOptionalUser, async (req, res) => {
  const parsed = matchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid match criteria.' });
    return;
  }

  const jobs = await db.listJobs({ moderationStatus: 'approved', onlyOpen: true });
  const matches = rankJobsForProfile(jobs, parsed.data);
  res.json({ matches });
});

export default router;
