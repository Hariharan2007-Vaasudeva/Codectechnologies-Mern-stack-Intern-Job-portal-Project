import { BrandMark } from './BrandLogo.jsx';

const FOOTER_LINKS = [
  { id: 'jobs', label: 'Browse Jobs' },
  { id: 'match', label: 'Resume Matcher' },
  { id: 'candidate', label: 'Candidate Portal' },
  { id: 'employer', label: 'Employer Desk' },
  { id: 'admin', label: 'Moderation' },
];

export function Footer({ onSelectTab }) {
  return (
    <footer className="border-t border-white/10 bg-[#111C18] text-[#DCE1DB] mt-20">
      <div className="max-w-7xl mx-auto px-6 py-12 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="flex items-start gap-3">
          <BrandMark size={28} variant="light" className="mt-0.5" />
          <div>
            <p className="font-display text-sm font-bold text-[#F4F5F2] tracking-tight">SGH Tech</p>
            <p className="text-xs text-[#9AA8A1] mt-1">
              Structured hiring, resume matching, and moderated job listings.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-[#B8C4BE]">
          {FOOTER_LINKS.map((link) => (
            <button
              key={link.id}
              type="button"
              onClick={() => onSelectTab(link.id)}
              className="hover:text-[#F4F5F2] transition-colors cursor-pointer"
            >
              {link.label}
            </button>
          ))}
        </div>

        <p className="text-xs text-[#7D8C85] tabular-nums">
          &copy; {new Date().getFullYear()} SGH Tech
        </p>
      </div>
    </footer>
  );
}
