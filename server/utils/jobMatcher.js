function normalizeSkill(s) {
  return s.trim().toLowerCase().replace(/\.js$/i, '').replace(/\s+/g, ' ');
}

export function computeJobMatch(job, profile) {
  const candidateSkillsNorm = new Map();
  for (const s of profile.skills || []) {
    candidateSkillsNorm.set(normalizeSkill(s), s);
  }

  const matchedSkills = [];
  const missingSkills = [];

  for (const reqSkill of job.skills || []) {
    const norm = normalizeSkill(reqSkill);
    if (
      candidateSkillsNorm.has(norm) ||
      (profile.rawText && profile.rawText.toLowerCase().includes(reqSkill.toLowerCase()))
    ) {
      matchedSkills.push(reqSkill);
    } else {
      missingSkills.push(reqSkill);
    }
  }

  const skillRatio = job.skills.length > 0 ? matchedSkills.length / job.skills.length : 0.5;
  const skillScore = Math.round(skillRatio * 55);

  const years = Math.max(0, profile.experienceYears || 0);
  const reqYears = Math.max(0, job.minYears || 0);
  let experienceScore = 20;
  if (reqYears > 0) {
    if (years >= reqYears) {
      experienceScore = 20;
    } else {
      const gap = reqYears - years;
      experienceScore = Math.max(4, Math.round(20 - gap * 4.5));
    }
  }

  const titleLower = job.title.toLowerCase();
  const titlesList = (profile.titles || []).map((t) => t.toLowerCase());
  const rawLower = (profile.rawText || '').toLowerCase();
  let keywordScore = 4;
  const jobTitleWords = titleLower
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !['and', 'the', 'for', 'senior', 'junior', 'staff', 'lead'].includes(w));

  if (jobTitleWords.length > 0) {
    let hits = 0;
    for (const w of jobTitleWords) {
      if (titlesList.some((t) => t.includes(w)) || rawLower.includes(w)) {
        hits += 1;
      }
    }
    keywordScore = Math.round((hits / jobTitleWords.length) * 15);
  }

  let locationScore = 6;
  if (job.workMode === 'Remote') {
    locationScore = 10;
  } else if (profile.location) {
    const candLoc = profile.location.toLowerCase();
    const jobLoc = job.location.toLowerCase();
    const candCity = candLoc.split(',')[0]?.trim() || '';
    const jobCity = jobLoc.split(',')[0]?.trim() || '';
    if (candCity && jobCity && (candLoc.includes(jobCity) || jobLoc.includes(candCity))) {
      locationScore = 10;
    } else if (job.workMode === 'Hybrid') {
      locationScore = 5;
    } else {
      locationScore = 3;
    }
  }

  const matchScore = Math.min(100, Math.max(0, skillScore + experienceScore + keywordScore + locationScore));

  return {
    job,
    matchScore,
    breakdown: {
      skillScore,
      experienceScore,
      keywordScore,
      locationScore,
    },
    matchedSkills,
    missingSkills,
  };
}

export function rankJobsForProfile(jobs, profile) {
  return jobs
    .map((job) => computeJobMatch(job, profile))
    .sort((a, b) => b.matchScore - a.matchScore);
}
