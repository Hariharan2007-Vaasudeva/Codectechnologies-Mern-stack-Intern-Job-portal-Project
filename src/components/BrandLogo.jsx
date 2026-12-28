export function BrandMark({ size = 28, variant = 'dark', className = '' }) {
  const bg = variant === 'light' ? '#F4F5F2' : '#111C18';
  const glyph = variant === 'light' ? '#111C18' : '#F4F5F2';
  const topAccent = '#10B981';
  const bottomAccent = '#D4A349';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <rect width="36" height="36" rx="8" fill={bg} />
      <path
        d="M11 12.5C11 10.8431 12.3431 9.5 14 9.5H24.5V13.5H15C14.4477 13.5 14 13.9477 14 14.5C14 15.0523 14.4477 15.5 15 15.5H21.5C23.9853 15.5 26 17.5147 26 20V22.5C26 24.7091 24.2091 26.5 22 26.5H11V22.5H20.5C21.3284 22.5 22 21.8284 22 21C22 20.1716 21.3284 19.5 20.5 19.5H14.5C12.567 19.5 11 17.933 11 16V12.5Z"
        fill={glyph}
      />
      <rect x="21.5" y="9.5" width="4.5" height="4" rx="1" fill={topAccent} />
      <rect x="11" y="22.5" width="4" height="4" rx="1" fill={bottomAccent} />
    </svg>
  );
}
