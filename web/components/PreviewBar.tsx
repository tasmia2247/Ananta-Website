export default function PreviewBar({ on }: { on?: boolean | null }) {
  if (!on) return null;
  return <div className="preview-bar" role="status">Preview — this content is not published yet</div>;
}
