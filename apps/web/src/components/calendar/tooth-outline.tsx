/** The molar of the logo, on a 24 unit grid. */
export const MOLAR =
  "M12 5.6C10.4 4.3 8.6 3.4 6.9 3.6 4.3 3.9 2.9 6.2 3.2 9c.2 2.1 1.2 3.4 1.7 5.3.5 1.8.5 6.3 2.6 6.3 2.4 0 1.7-6 4.5-6s2.1 6 4.5 6c2.1 0 2.1-4.5 2.6-6.3.5-1.9 1.5-3.2 1.7-5.3.3-2.8-1.1-5.1-3.7-5.4-1.7-.2-3.5.7-5.1 2Z";

/** The molar as a line icon, to sit next to lucide's. */
export function ToothOutline({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
      className={className}
    >
      <path d={MOLAR} />
    </svg>
  );
}
