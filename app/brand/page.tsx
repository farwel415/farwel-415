import Mark from '@/components/Mark';
export const metadata = { title: 'Mark', robots: { index: false } };
export default function Brand() {
  return (
    <div className="page" style={{ textAlign: 'center' }}>
      <Mark size={260} />
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 9, fontSize: 25, marginTop: 30 }}><Mark size={34} />Farwel</div>
    </div>
  );
}
