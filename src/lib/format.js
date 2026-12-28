export function formatSalary(min, max, currency = 'USD') {
  const symbols = {
    USD: '$',
    GBP: '£',
    EUR: '€',
    INR: '₹',
    CAD: 'CA$',
  };
  const sym = symbols[currency] || `${currency} `;
  const fmt = (n) => {
    if (n >= 1000) {
      return `${sym}${Math.round(n / 1000)}k`;
    }
    return `${sym}${n.toLocaleString()}`;
  };
  return `${fmt(min)}–${fmt(max)}`;
}

export function formatRelativeDate(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Recently';
  const diffDays = Math.floor((Date.now() - date.getTime()) / 86400000);
  if (diffDays <= 0) return 'Today';
  if (diffDays === 1) return '1 day ago';
  if (diffDays < 30) return `${diffDays} days ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatDateShort(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function statusLabel(status) {
  const map = {
    submitted: 'Submitted',
    reviewing: 'In Review',
    shortlisted: 'Shortlisted',
    interview: 'Interview',
    offered: 'Offer Extended',
    rejected: 'Not Selected',
    withdrawn: 'Withdrawn',
    pending: 'Pending Review',
    approved: 'Approved',
    flagged: 'Flagged',
    active: 'Active',
    suspended: 'Suspended',
  };
  return map[status] || status;
}

export function statusTextClass(status) {
  switch (status) {
    case 'approved':
    case 'offered':
    case 'shortlisted':
    case 'active':
      return 'text-[#0E5A46]';
    case 'pending':
    case 'reviewing':
    case 'interview':
    case 'flagged':
      return 'text-[#8F641E]';
    case 'rejected':
    case 'suspended':
      return 'text-red-700';
    default:
      return 'text-[#55635D]';
  }
}

export function matchToneClass(score) {
  if (score >= 75) return 'text-[#0E5A46]';
  if (score >= 45) return 'text-[#8F641E]';
  return 'text-[#55635D]';
}
