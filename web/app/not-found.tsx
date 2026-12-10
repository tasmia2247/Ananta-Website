import Link from 'next/link';
import Stage from '@/components/three/LazyStage';

export const metadata = { title: 'Page not found', robots: { index: false } };

export default function NotFound() {
  return (
    <section className="not-found" data-tone="dark" style={{ position: 'relative', overflow: 'hidden' }}>
      <Stage scene="globe" className="hero-canvas" offset={[0, 0, 0]} scale={0.9} />
      <div style={{ position: 'relative', zIndex: 2 }}>
        <span className="eyebrow">Error 404</span>
        <h1 className="display" style={{ margin: '20px 0' }}>Lost in<br />infinity</h1>
        <p className="lead" style={{ color: 'rgba(233,238,242,.75)', maxWidth: 520, margin: '0 auto 32px' }}>The page you are looking for has moved or no longer exists.</p>
        <Link href="/" className="btn light">Back to home</Link>
      </div>
    </section>
  );
}
