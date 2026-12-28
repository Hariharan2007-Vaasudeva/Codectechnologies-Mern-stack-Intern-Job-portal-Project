import mongoose from 'mongoose';

const { Schema } = mongoose;

const UserSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['candidate', 'employer', 'admin'], default: 'candidate', index: true },
    headline: { type: String, default: '' },
    location: { type: String, default: '' },
    companyName: { type: String, default: '' },
    companyWebsite: { type: String, default: '' },
    skills: { type: [String], default: [] },
    experienceYears: { type: Number, default: 0 },
    bio: { type: String, default: '' },
    avatarUrl: { type: String, default: '' },
    linkedinId: { type: String, default: '' },
    linkedinUrl: { type: String, default: '' },
    linkedinConnected: { type: Boolean, default: false },
    linkedinImportedAt: { type: Date, default: null },
    status: { type: String, enum: ['active', 'suspended'], default: 'active' },
  },
  { timestamps: true }
);

const JobSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, index: true },
    company: { type: String, required: true, trim: true },
    location: { type: String, required: true, trim: true },
    workMode: { type: String, enum: ['Remote', 'Hybrid', 'On-site'], default: 'Hybrid', index: true },
    employmentType: {
      type: String,
      enum: ['Full-time', 'Contract', 'Part-time', 'Internship'],
      default: 'Full-time',
    },
    department: { type: String, default: 'Engineering', index: true },
    experienceLevel: {
      type: String,
      enum: ['Entry', 'Mid', 'Senior', 'Staff'],
      default: 'Mid',
    },
    minYears: { type: Number, default: 2 },
    salaryMin: { type: Number, required: true },
    salaryMax: { type: Number, required: true },
    currency: { type: String, default: 'USD' },
    description: { type: String, required: true },
    requirements: { type: [String], default: [] },
    skills: { type: [String], default: [] },
    employerId: { type: String, required: true, index: true },
    employerName: { type: String, default: '' },
    moderationStatus: {
      type: String,
      enum: ['pending', 'approved', 'flagged', 'rejected'],
      default: 'pending',
      index: true,
    },
    moderationNote: { type: String, default: '' },
    isOpen: { type: Boolean, default: true },
    applicantsCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

JobSchema.index({ title: 'text', company: 'text', description: 'text', skills: 'text' });

const ApplicationSchema = new Schema(
  {
    jobId: { type: String, required: true, index: true },
    candidateId: { type: String, required: true, index: true },
    candidateName: { type: String, required: true },
    candidateEmail: { type: String, required: true },
    candidateHeadline: { type: String, default: '' },
    coverNote: { type: String, default: '' },
    resumeFileName: { type: String, default: '' },
    resumeSkills: { type: [String], default: [] },
    resumeYears: { type: Number, default: 0 },
    matchScore: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['submitted', 'reviewing', 'shortlisted', 'interview', 'offered', 'rejected', 'withdrawn'],
      default: 'submitted',
      index: true,
    },
    employerNotes: { type: String, default: '' },
  },
  { timestamps: true }
);

ApplicationSchema.index({ jobId: 1, candidateId: 1 }, { unique: true });

const ResumeSchema = new Schema(
  {
    userId: { type: String, required: true, unique: true, index: true },
    fileName: { type: String, default: 'resume.txt' },
    rawText: { type: String, default: '' },
    extractedName: { type: String, default: '' },
    extractedEmail: { type: String, default: '' },
    extractedPhone: { type: String, default: '' },
    extractedLocation: { type: String, default: '' },
    skills: { type: [String], default: [] },
    experienceYears: { type: Number, default: 0 },
    education: { type: [String], default: [] },
    titles: { type: [String], default: [] },
    summary: { type: String, default: '' },
    source: { type: String, enum: ['upload', 'paste', 'linkedin'], default: 'upload' },
  },
  { timestamps: true }
);

const ModerationLogSchema = new Schema(
  {
    adminId: { type: String, required: true },
    adminEmail: { type: String, required: true },
    action: { type: String, required: true },
    targetType: { type: String, enum: ['job', 'user', 'system'], required: true },
    targetId: { type: String, required: true },
    targetLabel: { type: String, default: '' },
    reason: { type: String, default: '' },
  },
  { timestamps: true }
);

export const UserModel = mongoose.models.User || mongoose.model('User', UserSchema);
export const JobModel = mongoose.models.Job || mongoose.model('Job', JobSchema);
export const ApplicationModel =
  mongoose.models.Application || mongoose.model('Application', ApplicationSchema);
export const ResumeModel = mongoose.models.Resume || mongoose.model('Resume', ResumeSchema);
export const ModerationLogModel =
  mongoose.models.ModerationLog || mongoose.model('ModerationLog', ModerationLogSchema);
