interface BrandLogoProps {
  dark?: boolean;
  subtitle?: string;
  size?: 'sm' | 'md';
  showWordmark?: boolean;
}

export function BrandLogo({
  dark = false,
  subtitle = 'Document Library',
  size = 'md',
  showWordmark = true,
}: BrandLogoProps) {
  const markSize = size === 'sm' ? 'h-8 w-8' : 'h-9 w-9';

  return (
    <span className="inline-flex items-center gap-2.5">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className={`${markSize} shrink-0`}
      >
        <rect
          x="2"
          y="2"
          width="60"
          height="60"
          rx="14"
          fill={dark ? '#1E293B' : '#0F172A'}
          stroke={dark ? '#334155' : 'none'}
          strokeWidth={dark ? '1.5' : undefined}
        />
        <path
          d="M18 15C18 13.8954 18.8954 13 20 13H37L46 22V38.5C46 40.3 45.1 42 43.6 43L33.2 50.1C32.47 50.6 31.53 50.6 30.8 50.1L20.4 43C18.9 42 18 40.3 18 38.5V15Z"
          fill={dark ? '#F8FAFC' : '#FFFFFF'}
        />
        <path d="M37 13L46 22H39C37.8954 22 37 21.1046 37 20V13Z" fill="#E00B41" />
        <rect x="24" y="28" width="16" height="3.5" rx="1.75" fill="#0F172A" />
        <rect x="24" y="35" width="11" height="3.5" rx="1.75" fill="#0F172A" />
      </svg>
      {showWordmark && (
        <span className="flex flex-col leading-none">
          <span
            className={`text-sm font-bold tracking-[-0.02em] ${
              dark ? 'text-[#F8FAFC]' : 'text-[#0F172A]'
            }`}
          >
            SDSS
          </span>
          {subtitle && (
            <span
              className={`mt-1 text-[11px] font-medium ${
                dark ? 'text-slate-400' : 'text-slate-500'
              }`}
            >
              {subtitle}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
