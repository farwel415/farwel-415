// The small golden key that opens each section.
export default function KeyMark({ size = 24 }: { size?: number }) {
  const s = { fill: 'none', stroke: '#e0b04c', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <svg viewBox="-64 -64 128 128" width={size} height={size} aria-hidden="true" style={{ flex: 'none', display: 'block' }}>
      <g transform="rotate(-45)">
        <circle cx="-30" cy="0" r="17" {...s} strokeWidth={9} />
        <path d="M-13 0H48M30 0V16M44 0V12" {...s} strokeWidth={9} />
      </g>
    </svg>
  );
}
