import Link from "next/link";

export function Wordmark({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex min-h-12 items-center gap-2.5 font-head text-[2rem] leading-none font-bold">
      <svg viewBox="0 0 32 32" className="size-8" aria-hidden>
        <path d="m7 7 18 18M25 7 7 25" stroke="currentColor" strokeWidth="3.5" />
        <g fill="#ff6a1c">
          <circle cx="7" cy="7" r="6" />
          <circle cx="25" cy="7" r="6" />
          <circle cx="7" cy="25" r="6" />
          <circle cx="25" cy="25" r="6" />
        </g>
      </svg>
      Rotorlog
    </Link>
  );
}
