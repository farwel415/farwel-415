// The Farwel mark: a feather drawn in dots. A coarser drawing is used at small sizes so the dots stay readable.
export default function Mark({ size = 30, glow = true }: { size?: number; glow?: boolean }) {
  void glow;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={size > 60 ? '/mark.svg' : '/mark-s.svg'} width={size} height={size} alt="" aria-hidden="true" style={{ display: 'block', flex: 'none' }} />;
}
