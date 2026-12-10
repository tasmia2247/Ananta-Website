// Responsive image from a CMS media object ({ url, width, height, alt, variants }).
export default function Img({ media, alt, sizes = '100vw', className, priority = false, style }) {
  if (!media?.url) return null;
  const v = media.variants || {};
  const widths = Object.keys(v).map(Number).filter(Boolean).sort((a, b) => a - b);
  const set = widths.map((w) => `${v[w]} ${w}w`);
  // offer the full-size original too when it is wider than the largest variant (otherwise big screens get a soft 960px image)
  if (media.width && media.url && media.width > (widths[widths.length - 1] || 0) && /\.(jpe?g|png|webp)$/i.test(media.url)) set.push(`${media.url} ${media.width}w`);
  const srcSet = set.join(', ');
  const src = v[1600] || v[960] || media.url;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      srcSet={srcSet || undefined}
      sizes={srcSet ? sizes : undefined}
      width={media.width || undefined}
      height={media.height || undefined}
      alt={alt ?? media.alt ?? ''}
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : undefined}
      decoding="async"
      className={className}
      style={style}
    />
  );
}
