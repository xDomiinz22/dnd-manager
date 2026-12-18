/** Un portal apuntado, una estrella y el camino hasta el umbral. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 52" className={className} aria-hidden="true" fill="currentColor">
      <path d="M3 42V23Q3 12 24 0Q45 12 45 23V42L41 40V23Q41 13.5 24 3.8Q7 13.5 7 23V40Z" />
      <path d="M10 39V23Q10 15 24 7Q38 15 38 23V39L35.8 38V23Q35.8 16.4 24 9.3Q12.2 16.4 12.2 23V38Z" />
      <path d="M24 13Q25.3 24.7 34 25.4Q25.3 26.4 24 37Q22.7 26.4 14 25.4Q22.7 24.7 24 13ZM17 37H31L34 39H14ZM12 41H36L40 44H8ZM6 46H42L48 50H0Z" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="wordmark">
      <BrandMark />
      Umbral
    </span>
  );
}

export function StarRule() {
  return (
    <span className="star-rule" aria-hidden="true">
      <svg width="48" height="20" viewBox="0 0 48 20" fill="currentColor">
        <path d="M24 0Q25 9 32 10Q25 11 24 20Q23 11 16 10Q23 9 24 0M6 6L9 10L6 14L3 10ZM42 6L45 10L42 14L39 10Z" />
      </svg>
    </span>
  );
}
