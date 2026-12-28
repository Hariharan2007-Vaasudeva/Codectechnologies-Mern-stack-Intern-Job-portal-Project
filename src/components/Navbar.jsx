import { useEffect, useRef, useState } from 'react';
import { Briefcase, ChevronDown, LogOut, ShieldCheck, User } from 'lucide-react';
import { BrandMark } from './BrandLogo.jsx';

const NAV_ITEMS = [
  { id: 'jobs', label: 'Jobs' },
  { id: 'match', label: 'Match Resume' },
  { id: 'candidate', label: 'Candidate' },
  { id: 'employer', label: 'Employer' },
  { id: 'admin', label: 'Admin' },
];

const ROLE_CONFIG = {
  admin: { tab: 'admin', label: 'Admin', Icon: ShieldCheck },
  employer: { tab: 'employer', label: 'Employer', Icon: Briefcase },
  candidate: { tab: 'candidate', label: 'Candidate', Icon: User },
};

export function Navbar({ activeTab, onSelectTab, user, onOpenAuth, onSignOut }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    setMenuOpen(false);
  }, [user?._id, activeTab]);

  useEffect(() => {
    if (!menuOpen) return;
    const handlePointerDown = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const { tab: profileTab, label: roleLabel, Icon: RoleIcon } =
    ROLE_CONFIG[user?.role] || ROLE_CONFIG.candidate;

  return (
    <header className="sticky top-0 z-30 bg-[#F4F5F2]/95 backdrop-blur-sm border-b border-[#DCE1DB]">
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => onSelectTab('jobs')}
          className="inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-[#111C18] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E5A46] rounded"
        >
          <BrandMark size={28} variant="dark" />
          <span>SGH Tech</span>
        </button>

        <nav className="hidden md:flex items-center gap-7" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative py-5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E5A46] rounded ${
                  isActive ? 'text-[#111C18]' : 'text-[#55635D] hover:text-[#111C18]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-[#0E5A46]"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          {user ? (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-label={`${user.name} account menu`}
                title={`${user.name} (${roleLabel})`}
                className="inline-flex items-center gap-2 pl-1.5 pr-2.5 py-1 bg-white border border-[#DCE1DB] rounded-full hover:border-[#0E5A46] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E5A46]"
              >
                {user.avatarUrl && user.role !== 'admin' ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.name}
                    referrerPolicy="no-referrer"
                    className="w-7 h-7 rounded-full object-cover border border-[#DCE1DB]"
                  />
                ) : (
                  <span className="w-7 h-7 rounded-full bg-[#111C18] text-[#F4F5F2] flex items-center justify-center shrink-0">
                    <RoleIcon className="w-4 h-4 text-emerald-300" />
                  </span>
                )}
                <span className="hidden sm:inline text-xs font-semibold text-[#111C18] max-w-[96px] truncate">
                  {user.name.split(' ')[0]}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-[#55635D] transition-transform ${
                    menuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  aria-label="Account actions"
                  className="absolute right-0 mt-2 w-56 bg-white border border-[#DCE1DB] rounded-lg shadow-xl overflow-hidden z-40"
                >
                  <div className="px-4 py-3 border-b border-[#EDF0EC] bg-[#F4F5F2]/60">
                    <p className="text-xs font-bold text-[#111C18] truncate">{user.name}</p>
                    <p className="text-[11px] text-[#55635D] truncate mt-0.5">{user.email}</p>
                    <p className="text-[11px] font-semibold text-[#0E5A46] mt-1">{roleLabel}</p>
                  </div>

                  <div className="py-1.5">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onSelectTab(profileTab);
                      }}
                      className="w-full px-4 py-2 text-left text-xs font-medium text-[#111C18] hover:bg-[#F4F5F2] flex items-center gap-2.5 cursor-pointer transition-colors"
                    >
                      <RoleIcon className="w-4 h-4 text-[#0E5A46]" />
                      <span>Profile</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onSelectTab('jobs');
                      }}
                      className="w-full px-4 py-2 text-left text-xs font-medium text-[#111C18] hover:bg-[#F4F5F2] flex items-center gap-2.5 cursor-pointer transition-colors"
                    >
                      <Briefcase className="w-4 h-4 text-[#0E5A46]" />
                      <span>Jobs</span>
                    </button>
                  </div>

                  <div className="border-t border-[#EDF0EC] py-1.5">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onSignOut();
                      }}
                      className="w-full px-4 py-2 text-left text-xs font-semibold text-red-700 hover:bg-red-50 flex items-center gap-2.5 cursor-pointer transition-colors"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Logout</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-4 py-2 text-xs font-semibold text-[#F4F5F2] bg-[#111C18] rounded-md hover:bg-[#0E5A46] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E5A46]"
            >
              Sign In
            </button>
          )}
        </div>
      </div>

      <nav
        className="md:hidden flex items-center gap-5 px-4 overflow-x-auto border-t border-[#DCE1DB] h-11"
        aria-label="Mobile navigation"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`text-xs font-medium whitespace-nowrap shrink-0 py-2 border-b-2 transition-colors ${
                isActive ? 'text-[#111C18] border-[#0E5A46]' : 'text-[#55635D] border-transparent'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
