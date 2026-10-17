import Link from 'next/link';

export function LogoMark({ className = 'size-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="8" fill="var(--primary)" />
      <path
        d="M9 8h8.5a7.5 7.5 0 0 1 0 15H9z"
        fill="none"
        stroke="var(--primary-foreground)"
        strokeWidth="2.6"
      />
      <circle cx="21.5" cy="23.5" r="3.5" fill="#fbbf24" />
    </svg>
  );
}

export function Logo() {
  return (
    <Link href="/kbs" className="flex items-center gap-2 font-semibold tracking-tight">
      <LogoMark />
      DocMind
    </Link>
  );
}
