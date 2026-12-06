export function FrostCorners() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
    >
      {/* Top-right delicate ice crystal corner */}
      <svg
        viewBox="0 0 180 120"
        fill="none"
        className="absolute -top-1 -right-1 h-28 w-44 text-[var(--frost-ink)] opacity-80"
      >
        <path
          d="M180 0L138 42M160 0L148 18M180 20L162 32M152 28L130 24M152 28L156 50M118 14L104 28M170 48L154 58"
          stroke="currentColor"
          strokeWidth="0.9"
          strokeLinecap="round"
        />
        <circle cx="132" cy="18" r="1" fill="currentColor" />
        <circle cx="166" cy="38" r="1.1" fill="currentColor" />
        <circle cx="144" cy="48" r="0.9" fill="currentColor" />
        <circle cx="116" cy="36" r="0.8" fill="currentColor" />
        <circle cx="96" cy="14" r="0.9" fill="currentColor" />
        <circle cx="172" cy="64" r="0.8" fill="currentColor" />
      </svg>

      {/* Bottom-left delicate ice crystal corner */}
      <svg
        viewBox="0 0 180 120"
        fill="none"
        className="absolute -bottom-1 -left-1 h-24 w-40 rotate-180 text-[var(--frost-ink)] opacity-75"
      >
        <path
          d="M180 0L138 42M160 0L148 18M180 20L162 32M152 28L130 24M152 28L156 50M118 14L104 28"
          stroke="currentColor"
          strokeWidth="0.9"
          strokeLinecap="round"
        />
        <circle cx="130" cy="20" r="1" fill="currentColor" />
        <circle cx="164" cy="40" r="1" fill="currentColor" />
        <circle cx="142" cy="50" r="0.85" fill="currentColor" />
        <circle cx="108" cy="34" r="0.8" fill="currentColor" />
      </svg>
    </div>
  );
}
