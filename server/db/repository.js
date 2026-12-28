import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import { isUsingMongo } from './connect.js';
import {
  ApplicationModel,
  JobModel,
  ModerationLogModel,
  ResumeModel,
  UserModel,
} from '../models/index.js';
import { SEED_JOBS } from '../utils/seedData.js';

const DATA_DIR = path.resolve('.data');
const DATA_FILE = path.join(DATA_DIR, 'mern-store.json');

let embeddedCache = null;

function newObjectId() {
  return new mongoose.Types.ObjectId().toHexString();
}

function nowIso() {
  return new Date().toISOString();
}

function normalizeDoc(doc) {
  const copy = { ...doc };
  if (copy._id && typeof copy._id === 'object') {
    copy._id = String(copy._id);
  }
  for (const key of ['createdAt', 'updatedAt', 'linkedinImportedAt']) {
    if (copy[key] instanceof Date) {
      copy[key] = copy[key].toISOString();
    }
  }
  delete copy.__v;
  return copy;
}

function loadEmbedded() {
  if (embeddedCache) return embeddedCache;
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      embeddedCache = {
        users: Array.isArray(parsed.users) ? parsed.users : [],
        jobs: Array.isArray(parsed.jobs) ? parsed.jobs : [],
        applications: Array.isArray(parsed.applications) ? parsed.applications : [],
        resumes: Array.isArray(parsed.resumes) ? parsed.resumes : [],
        moderationLogs: Array.isArray(parsed.moderationLogs) ? parsed.moderationLogs : [],
      };
      return embeddedCache;
    }
  } catch (err) {
    console.warn('Could not read embedded store, re-initializing:', err);
  }
  embeddedCache = {
    users: [],
    jobs: [],
    applications: [],
    resumes: [],
    moderationLogs: [],
  };
  return embeddedCache;
}

function saveEmbedded() {
  if (!embeddedCache) return;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = `${DATA_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(embeddedCache, null, 2), 'utf8');
    fs.renameSync(tmp, DATA_FILE);
  } catch (err) {
    console.warn('Failed to persist embedded store:', err);
  }
}

function seedJobFields(job, timestamp) {
  return {
    title: job.title,
    company: job.company,
    location: job.location,
    workMode: job.workMode,
    employmentType: job.employmentType,
    department: job.department,
    experienceLevel: job.experienceLevel,
    minYears: job.minYears,
    salaryMin: job.salaryMin,
    salaryMax: job.salaryMax,
    currency: job.currency,
    description: job.description,
    requirements: job.requirements,
    skills: job.skills,
    employerId: job.employerId,
    employerName: job.employerName,
    moderationStatus: job.moderationStatus,
    moderationNote: job.moderationNote,
    isOpen: job.isOpen,
    applicantsCount: job.applicantsCount,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

function matchesJobSearch(job, needle) {
  return (
    job.title.toLowerCase().includes(needle) ||
    job.company.toLowerCase().includes(needle) ||
    job.location.toLowerCase().includes(needle) ||
    job.skills.some((s) => s.toLowerCase().includes(needle)) ||
    job.description.toLowerCase().includes(needle)
  );
}

export async function ensureSeedJobs() {
  const now = Date.now();
  if (isUsingMongo()) {
    if ((await JobModel.countDocuments()) > 0) return;
    const docs = SEED_JOBS.map((job) => seedJobFields(job, new Date(now - job.daysAgo * 86400000)));
    await JobModel.insertMany(docs);
    return;
  }

  const store = loadEmbedded();
  if (store.jobs.length > 0) return;
  store.jobs = SEED_JOBS.map((job) => ({
    _id: newObjectId(),
    ...seedJobFields(job, new Date(now - job.daysAgo * 86400000).toISOString()),
  }));
  saveEmbedded();
}

export function sanitizeUser(user) {
  const { passwordHash: _passwordHash, ...safe } = user;
  return safe;
}

export const db = {
  async findUserByEmail(email) {
    const normalized = email.trim().toLowerCase();
    if (isUsingMongo()) {
      const doc = await UserModel.findOne({ email: normalized }).lean();
      return doc ? normalizeDoc(doc) : null;
    }
    return loadEmbedded().users.find((u) => u.email === normalized) ?? null;
  },

  async findUserById(id) {
    if (isUsingMongo()) {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const doc = await UserModel.findById(id).lean();
      return doc ? normalizeDoc(doc) : null;
    }
    return loadEmbedded().users.find((u) => u._id === id) ?? null;
  },

  async countAdmins() {
    if (isUsingMongo()) {
      return UserModel.countDocuments({ role: 'admin' });
    }
    return loadEmbedded().users.filter((u) => u.role === 'admin').length;
  },

  async listUsers() {
    if (isUsingMongo()) {
      const docs = await UserModel.find().sort({ createdAt: -1 }).lean();
      return docs.map(normalizeDoc);
    }
    return [...loadEmbedded().users].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async createUser(input) {
    if (isUsingMongo()) {
      const created = await UserModel.create({
        ...input,
        email: input.email.trim().toLowerCase(),
      });
      return normalizeDoc(created.toObject());
    }
    const store = loadEmbedded();
    const ts = nowIso();
    const record = {
      ...input,
      _id: newObjectId(),
      email: input.email.trim().toLowerCase(),
      createdAt: ts,
      updatedAt: ts,
    };
    store.users.push(record);
    saveEmbedded();
    return record;
  },

  async updateUser(id, patch) {
    if (isUsingMongo()) {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const updated = await UserModel.findByIdAndUpdate(id, { $set: patch }, { new: true }).lean();
      return updated ? normalizeDoc(updated) : null;
    }
    const store = loadEmbedded();
    const idx = store.users.findIndex((u) => u._id === id);
    if (idx === -1) return null;
    const next = {
      ...store.users[idx],
      ...patch,
      updatedAt: nowIso(),
    };
    store.users[idx] = next;
    saveEmbedded();
    return next;
  },

  async listJobs(filters = {}) {
    let docs;
    if (isUsingMongo()) {
      const query = {};
      for (const key of ['department', 'workMode', 'employmentType', 'experienceLevel', 'moderationStatus', 'employerId']) {
        if (filters[key]) query[key] = filters[key];
      }
      if (filters.onlyOpen) query.isOpen = true;
      docs = (await JobModel.find(query).sort({ createdAt: -1 }).lean()).map(normalizeDoc);
    } else {
      docs = loadEmbedded().jobs.filter((job) => {
        for (const key of ['department', 'workMode', 'employmentType', 'experienceLevel', 'moderationStatus', 'employerId']) {
          if (filters[key] && job[key] !== filters[key]) return false;
        }
        if (filters.onlyOpen && !job.isOpen) return false;
        return true;
      });
      docs.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }

    if (filters.q) {
      const needle = filters.q.toLowerCase();
      docs = docs.filter((job) => matchesJobSearch(job, needle));
    }
    return docs;
  },

  async findJobById(id) {
    if (isUsingMongo()) {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const doc = await JobModel.findById(id).lean();
      return doc ? normalizeDoc(doc) : null;
    }
    return loadEmbedded().jobs.find((j) => j._id === id) ?? null;
  },

  async createJob(input) {
    if (isUsingMongo()) {
      const created = await JobModel.create({ ...input, applicantsCount: 0 });
      return normalizeDoc(created.toObject());
    }
    const store = loadEmbedded();
    const ts = nowIso();
    const record = {
      ...input,
      _id: newObjectId(),
      applicantsCount: 0,
      createdAt: ts,
      updatedAt: ts,
    };
    store.jobs.unshift(record);
    saveEmbedded();
    return record;
  },

  async updateJob(id, patch) {
    if (isUsingMongo()) {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const updated = await JobModel.findByIdAndUpdate(id, { $set: patch }, { new: true }).lean();
      return updated ? normalizeDoc(updated) : null;
    }
    const store = loadEmbedded();
    const idx = store.jobs.findIndex((j) => j._id === id);
    if (idx === -1) return null;
    const next = {
      ...store.jobs[idx],
      ...patch,
      updatedAt: nowIso(),
    };
    store.jobs[idx] = next;
    saveEmbedded();
    return next;
  },

  async incrementJobApplicants(id, delta) {
    if (isUsingMongo()) {
      if (!mongoose.Types.ObjectId.isValid(id)) return;
      await JobModel.findByIdAndUpdate(id, { $inc: { applicantsCount: delta } });
      return;
    }
    const store = loadEmbedded();
    const job = store.jobs.find((j) => j._id === id);
    if (job) {
      job.applicantsCount = Math.max(0, job.applicantsCount + delta);
      job.updatedAt = nowIso();
      saveEmbedded();
    }
  },

  async deleteJob(id) {
    if (isUsingMongo()) {
      if (!mongoose.Types.ObjectId.isValid(id)) return false;
      const res = await JobModel.findByIdAndDelete(id);
      if (res) {
        await ApplicationModel.deleteMany({ jobId: id });
      }
      return Boolean(res);
    }
    const store = loadEmbedded();
    const before = store.jobs.length;
    store.jobs = store.jobs.filter((j) => j._id !== id);
    store.applications = store.applications.filter((a) => a.jobId !== id);
    if (store.jobs.length !== before) {
      saveEmbedded();
      return true;
    }
    return false;
  },

  async listApplications(filter = {}) {
    if (isUsingMongo()) {
      const query = {};
      if (filter.jobId) query.jobId = filter.jobId;
      if (filter.candidateId) query.candidateId = filter.candidateId;
      if (filter.jobIds) query.jobId = { $in: filter.jobIds };
      const docs = await ApplicationModel.find(query).sort({ createdAt: -1 }).lean();
      return docs.map(normalizeDoc);
    }
    let items = [...loadEmbedded().applications];
    if (filter.jobId) items = items.filter((a) => a.jobId === filter.jobId);
    if (filter.candidateId) items = items.filter((a) => a.candidateId === filter.candidateId);
    if (filter.jobIds) {
      const set = new Set(filter.jobIds);
      items = items.filter((a) => set.has(a.jobId));
    }
    return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async findApplicationById(id) {
    if (isUsingMongo()) {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const doc = await ApplicationModel.findById(id).lean();
      return doc ? normalizeDoc(doc) : null;
    }
    return loadEmbedded().applications.find((a) => a._id === id) ?? null;
  },

  async findApplicationByJobAndCandidate(jobId, candidateId) {
    if (isUsingMongo()) {
      const doc = await ApplicationModel.findOne({ jobId, candidateId }).lean();
      return doc ? normalizeDoc(doc) : null;
    }
    return loadEmbedded().applications.find((a) => a.jobId === jobId && a.candidateId === candidateId) ?? null;
  },

  async createApplication(input) {
    if (isUsingMongo()) {
      const created = await ApplicationModel.create(input);
      await this.incrementJobApplicants(input.jobId, 1);
      return normalizeDoc(created.toObject());
    }
    const store = loadEmbedded();
    const ts = nowIso();
    const record = {
      ...input,
      _id: newObjectId(),
      createdAt: ts,
      updatedAt: ts,
    };
    store.applications.unshift(record);
    const job = store.jobs.find((j) => j._id === input.jobId);
    if (job) {
      job.applicantsCount += 1;
      job.updatedAt = ts;
    }
    saveEmbedded();
    return record;
  },

  async updateApplication(id, patch) {
    if (isUsingMongo()) {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const updated = await ApplicationModel.findByIdAndUpdate(id, { $set: patch }, { new: true }).lean();
      return updated ? normalizeDoc(updated) : null;
    }
    const store = loadEmbedded();
    const idx = store.applications.findIndex((a) => a._id === id);
    if (idx === -1) return null;
    const next = {
      ...store.applications[idx],
      ...patch,
      updatedAt: nowIso(),
    };
    store.applications[idx] = next;
    saveEmbedded();
    return next;
  },

  async findResumeByUserId(userId) {
    if (isUsingMongo()) {
      const doc = await ResumeModel.findOne({ userId }).lean();
      return doc ? normalizeDoc(doc) : null;
    }
    return loadEmbedded().resumes.find((r) => r.userId === userId) ?? null;
  },

  async upsertResume(input) {
    if (isUsingMongo()) {
      const updated = await ResumeModel.findOneAndUpdate(
        { userId: input.userId },
        { $set: input },
        { upsert: true, new: true }
      ).lean();
      return normalizeDoc(updated);
    }
    const store = loadEmbedded();
    const ts = nowIso();
    const idx = store.resumes.findIndex((r) => r.userId === input.userId);
    if (idx !== -1) {
      const next = {
        ...store.resumes[idx],
        ...input,
        updatedAt: ts,
      };
      store.resumes[idx] = next;
      saveEmbedded();
      return next;
    }
    const created = {
      ...input,
      _id: newObjectId(),
      createdAt: ts,
      updatedAt: ts,
    };
    store.resumes.push(created);
    saveEmbedded();
    return created;
  },

  async addModerationLog(input) {
    if (isUsingMongo()) {
      const created = await ModerationLogModel.create(input);
      return normalizeDoc(created.toObject());
    }
    const store = loadEmbedded();
    const ts = nowIso();
    const record = {
      ...input,
      _id: newObjectId(),
      createdAt: ts,
      updatedAt: ts,
    };
    store.moderationLogs.unshift(record);
    if (store.moderationLogs.length > 200) {
      store.moderationLogs = store.moderationLogs.slice(0, 200);
    }
    saveEmbedded();
    return record;
  },

  async listModerationLogs(limit = 50) {
    if (isUsingMongo()) {
      const docs = await ModerationLogModel.find().sort({ createdAt: -1 }).limit(limit).lean();
      return docs.map(normalizeDoc);
    }
    return loadEmbedded().moderationLogs.slice(0, limit);
  },

  async getStats() {
    const [jobs, users, apps] = await Promise.all([
      this.listJobs(),
      this.listUsers(),
      this.listApplications(),
    ]);
    return {
      totalJobs: jobs.length,
      approvedJobs: jobs.filter((j) => j.moderationStatus === 'approved' && j.isOpen).length,
      pendingJobs: jobs.filter((j) => j.moderationStatus === 'pending').length,
      flaggedJobs: jobs.filter((j) => j.moderationStatus === 'flagged').length,
      rejectedJobs: jobs.filter((j) => j.moderationStatus === 'rejected').length,
      totalUsers: users.length,
      candidates: users.filter((u) => u.role === 'candidate').length,
      employers: users.filter((u) => u.role === 'employer').length,
      totalApplications:
        apps.length +
        jobs.reduce((sum, j) => sum + (j.employerId.startsWith('seed-') ? j.applicantsCount : 0), 0),
    };
  },
};
