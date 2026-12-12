/**
 * The curl a Dutch teacher draws next to good work: a krulletje. Decoration only,
 * so screen readers skip it.
 */
export default function Krul() {
  return (
    <svg
      aria-hidden="true"
      data-krul
      viewBox="0 0 64 32"
      className="inline-block ml-[0.15em] h-[0.6em] w-[1.2em] align-baseline text-accent"
      fill="none"
      stroke="currentColor"
      strokeWidth="3.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 25c6 1 10-3 12-9 2-7-3-11-6-6-3 6 2 14 10 14 7 0 11-6 13-12 2-7-3-10-6-5-3 6 2 13 10 13 7 0 11-5 13-10 1-4 4-7 8-8" />
    </svg>
  );
}
