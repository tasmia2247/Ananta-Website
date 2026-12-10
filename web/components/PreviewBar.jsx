export default function PreviewBar({ on }) {
  if (!on) return null;
  return <div className="preview-bar" role="status">Preview — this content is not published yet</div>;
}
