export function GeometricBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 text-light-outline-variant dark:text-dark-outline-variant"
    >
      <svg className="w-full h-full opacity-35" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern id="draft-grid" width="64" height="64" patternUnits="userSpaceOnUse">
            <path
              d="M 64 0 L 0 0 0 64"
              fill="none"
              stroke="currentColor"
              strokeWidth="0.6"
              opacity="0.45"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#draft-grid)" />
        <circle
          cx="88%"
          cy="16%"
          r="180"
          fill="none"
          stroke="currentColor"
          strokeWidth="0.8"
          opacity="0.5"
        />
        <circle
          cx="88%"
          cy="16%"
          r="120"
          fill="none"
          stroke="currentColor"
          strokeWidth="0.8"
          strokeDasharray="4 6"
          opacity="0.4"
        />
        <path
          d="M 6% 84% L 18% 84% L 18% 72% L 30% 72%"
          fill="none"
          stroke="currentColor"
          strokeWidth="1"
          opacity="0.55"
        />
        <circle cx="30%" cy="72%" r="3" fill="currentColor" opacity="0.6" />
      </svg>
    </div>
  );
}
