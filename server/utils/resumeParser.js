import mammoth from 'mammoth';
import { extractText } from 'unpdf';

const SKILL_CATALOG = [
  { canonical: 'JavaScript', aliases: ['javascript', 'js', 'es6', 'ecmascript'] },
  { canonical: 'React', aliases: ['react', 'reactjs', 'react.js'] },
  { canonical: 'Next.js', aliases: ['next.js', 'nextjs'] },
  { canonical: 'Node.js', aliases: ['node.js', 'nodejs', 'node js'] },
  { canonical: 'Express', aliases: ['express', 'express.js', 'expressjs'] },
  { canonical: 'MongoDB', aliases: ['mongodb', 'mongo', 'mongoose', 'mongodb atlas'] },
  { canonical: 'SQL', aliases: ['sql', 'mysql', 'postgresql', 'postgres'] },
  { canonical: 'Redis', aliases: ['redis'] },
  { canonical: 'GraphQL', aliases: ['graphql'] },
  { canonical: 'REST APIs', aliases: ['rest api', 'rest apis', 'restful', 'rest'] },
  { canonical: 'OAuth', aliases: ['oauth', 'oauth 2.0', 'openid', 'oidc', 'jwt'] },
  { canonical: 'Tailwind CSS', aliases: ['tailwind', 'tailwind css', 'tailwindcss'] },
  { canonical: 'HTML', aliases: ['html', 'html5'] },
  { canonical: 'CSS', aliases: ['css', 'css3', 'sass', 'scss'] },
  { canonical: 'Docker', aliases: ['docker', 'containerization'] },
  { canonical: 'Kubernetes', aliases: ['kubernetes', 'k8s'] },
  { canonical: 'AWS', aliases: ['aws', 'amazon web services', 's3', 'ec2', 'lambda'] },
  { canonical: 'GCP', aliases: ['gcp', 'google cloud', 'cloud run'] },
  { canonical: 'Terraform', aliases: ['terraform', 'iac'] },
  { canonical: 'CI/CD', aliases: ['ci/cd', 'cicd', 'github actions', 'jenkins', 'gitlab ci'] },
  { canonical: 'Git', aliases: ['git', 'github', 'gitlab'] },
  { canonical: 'Linux', aliases: ['linux', 'unix', 'bash'] },
  { canonical: 'Security', aliases: ['security', 'owasp', 'rbac', 'encryption'] },
  { canonical: 'Playwright', aliases: ['playwright'] },
  { canonical: 'Cypress', aliases: ['cypress'] },
  { canonical: 'Testing', aliases: ['jest', 'vitest', 'unit testing', 'e2e testing', 'mocha', 'testing'] },
  { canonical: 'Figma', aliases: ['figma'] },
  { canonical: 'Design Systems', aliases: ['design systems', 'design system', 'component library'] },
  { canonical: 'UX Research', aliases: ['ux research', 'usability testing', 'user interviews'] },
  { canonical: 'User Research', aliases: ['user research', 'customer discovery'] },
  { canonical: 'Prototyping', aliases: ['prototyping', 'wireframing', 'prototype'] },
  { canonical: 'Accessibility', aliases: ['accessibility', 'wcag', 'a11y', 'aria'] },
  { canonical: 'Data Modeling', aliases: ['data modeling', 'etl', 'data pipeline', 'schema design'] },
  { canonical: 'Analytics', aliases: ['analytics', 'cohort analysis', 'mixpanel', 'amplitude', 'tableau'] },
  { canonical: 'Product Strategy', aliases: ['product strategy', 'roadmapping', 'product management', 'prd'] },
  { canonical: 'Agile', aliases: ['agile', 'scrum', 'kanban'] },
  { canonical: 'APIs', aliases: ['apis', 'api design', 'webhooks'] },
  { canonical: 'Communication', aliases: ['communication', 'presentations'] },
  { canonical: 'Stakeholder Management', aliases: ['stakeholder management', 'cross-functional'] },
];

const EDUCATION_KEYWORDS = [
  'bachelor',
  'master',
  'b.s.',
  'b.a.',
  'm.s.',
  'm.a.',
  'b.tech',
  'm.tech',
  'b.e.',
  'ph.d',
  'phd',
  'university',
  'college',
  'institute of technology',
  'computer science',
];

const TITLE_PATTERNS = [
  'senior full-stack engineer',
  'full-stack engineer',
  'full stack developer',
  'software engineer',
  'software developer',
  'frontend engineer',
  'backend engineer',
  'platform engineer',
  'devops engineer',
  'cloud engineer',
  'data engineer',
  'qa automation engineer',
  'qa engineer',
  'product designer',
  'ux designer',
  'product manager',
  'technical account manager',
  'engineering manager',
  'tech lead',
  'mern stack developer',
];

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesAlias(lowerText, alias) {
  const escaped = escapeRegExp(alias);
  const pattern = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i');
  return pattern.test(lowerText);
}

export async function extractTextFromFile(buffer, originalName, mimeType) {
  const ext = originalName.toLowerCase().split('.').pop() || '';

  if (ext === 'pdf' || mimeType === 'application/pdf') {
    const uint8 = new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
    const result = await extractText(uint8, { mergePages: true });
    const text = Array.isArray(result.text) ? result.text.join('\n') : String(result.text || '');
    return text.trim();
  }

  if (
    ext === 'docx' ||
    mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    const result = await mammoth.extractRawText({ buffer });
    return (result.value || '').trim();
  }

  return buffer.toString('utf8').trim();
}

function estimateExperienceYears(text) {
  const explicitMatch = text.match(/(\d{1,2})\s*\+?\s*(?:years|yrs)(?:\s+of)?(?:\s+experience)?/i);
  if (explicitMatch && explicitMatch[1]) {
    const n = Number(explicitMatch[1]);
    if (Number.isFinite(n) && n >= 0 && n <= 40) {
      return n;
    }
  }

  const currentYear = new Date().getFullYear();
  const ranges = [...text.matchAll(/\b(20\d{2}|19\d{2})\s*[-–—to]+\s*(20\d{2}|19\d{2}|present|current)\b/gi)];
  if (ranges.length === 0) return 0;

  let minYear = currentYear;
  let maxYear = 1990;
  for (const m of ranges) {
    const start = Number(m[1]);
    const endRaw = (m[2] || '').toLowerCase();
    const end = endRaw === 'present' || endRaw === 'current' ? currentYear : Number(endRaw);
    if (start >= 1980 && start <= currentYear && end >= start && end <= currentYear + 1) {
      if (start < minYear) minYear = start;
      if (end > maxYear) maxYear = end;
    }
  }
  const span = maxYear - minYear;
  return span > 0 && span <= 40 ? span : 0;
}

export function parseResumeText(rawText) {
  const cleaned = rawText.replace(/\r\n/g, '\n').replace(/\t/g, ' ').trim();
  const lines = cleaned
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const lower = cleaned.toLowerCase();

  const emailMatch = cleaned.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const phoneMatch = cleaned.match(/(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)?\d{3}[\s.-]?\d{4}/);
  const locationMatch = cleaned.match(
    /\b([A-Z][a-zA-Z\s]{1,22},\s*(?:[A-Z]{2}|UK|India|Canada|Germany|Singapore|Remote))\b/
  );

  let extractedName = '';
  for (const line of lines.slice(0, 5)) {
    const badHeader = /(resume|curriculum|summary|experience|education|skills|profile|contact)/i.test(line);
    if (
      !badHeader &&
      !line.includes('@') &&
      !/\d{3}/.test(line) &&
      line.split(/\s+/).length >= 2 &&
      line.split(/\s+/).length <= 4 &&
      line.length <= 48
    ) {
      extractedName = line;
      break;
    }
  }

  const skillsSet = new Set();
  for (const entry of SKILL_CATALOG) {
    if (entry.aliases.some((alias) => matchesAlias(lower, alias))) {
      skillsSet.add(entry.canonical);
    }
  }

  const education = [];
  for (const line of lines) {
    const lineLower = line.toLowerCase();
    if (EDUCATION_KEYWORDS.some((kw) => lineLower.includes(kw)) && line.length <= 140) {
      if (!education.includes(line)) {
        education.push(line);
      }
    }
    if (education.length >= 3) break;
  }

  const titles = [];
  for (const pattern of TITLE_PATTERNS) {
    if (lower.includes(pattern)) {
      const formatted = pattern
        .split(' ')
        .map((w) => (w === 'mern' || w === 'qa' || w === 'ux' ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1)))
        .join(' ');
      if (!titles.includes(formatted)) titles.push(formatted);
    }
  }

  const experienceYears = estimateExperienceYears(cleaned);

  const summaryLines = lines
    .filter((l) => l.length > 45 && !l.includes('@') && !/^[-•*]/.test(l))
    .slice(0, 2);
  const summary = summaryLines.join(' ').slice(0, 320);

  return {
    rawText: cleaned.slice(0, 20000),
    extractedName,
    extractedEmail: emailMatch ? emailMatch[0] : '',
    extractedPhone: phoneMatch ? phoneMatch[0].trim() : '',
    extractedLocation: locationMatch && locationMatch[1] ? locationMatch[1].trim() : '',
    skills: [...skillsSet],
    experienceYears,
    education,
    titles: titles.slice(0, 4),
    summary,
  };
}
