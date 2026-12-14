/**
 * Temporary bottle illustration used when a product has no uploaded photo.
 * Replace with real product photography (Admin → Products) before launch.
 */
export function BottleArt({ color, label, sizeMl = 200, className }: { color: string; label: string; sizeMl?: number; className?: string }) {
  const id = `b-${color.replace(/[^a-z0-9]/gi, "")}`;
  const short = label.length > 12 ? `${label.slice(0, 11)}…` : label;
  return (
    <svg viewBox="0 0 120 260" role="img" aria-label={`${label} bottle`} className={className}>
      <defs>
        <linearGradient id={`${id}-j`} x1="0" x2="1">
          <stop offset="0" stopColor={color} />
          <stop offset="0.35" stopColor={`color-mix(in oklab, ${color} 82%, white)`} />
          <stop offset="1" stopColor={`color-mix(in oklab, ${color} 80%, black)`} />
        </linearGradient>
      </defs>
      {/* cap */}
      <rect x="40" y="4" width="40" height="26" rx="4" fill="#163d24" />
      {[46, 53, 60, 67, 74].map((x) => (
        <rect key={x} x={x - 1} y="7" width="2" height="20" rx="1" fill="#0f2c19" />
      ))}
      {/* glass + juice */}
      <path d="M44 30h32v14c0 9 20 19 20 40v150a20 20 0 0 1-20 20H44a20 20 0 0 1-20-20V84c0-21 20-31 20-40z" fill={`url(#${id}-j)`} />
      <path d="M44 30h32v14c0 9 20 19 20 40v150a20 20 0 0 1-20 20H44a20 20 0 0 1-20-20V84c0-21 20-31 20-40z" fill="none" stroke="#000" strokeOpacity=".08" strokeWidth="2" />
      <path d="M33 92c2-12 9-18 13-22" stroke="#fff" strokeOpacity=".55" strokeWidth="5" strokeLinecap="round" fill="none" />
      <rect x="31" y="110" width="4" height="110" rx="2" fill="#fff" opacity=".28" />
      {/* label */}
      <rect x="24" y="128" width="72" height="78" fill="#fffdf6" />
      <rect x="24" y="128" width="72" height="6" fill="#163d24" />
      <text x="60" y="156" textAnchor="middle" fontFamily="var(--font-display)" fontWeight="800" fontSize="11.5" letterSpacing=".5" fill="#163d24">
        Rasayana
      </text>
      <text x="60" y="176" textAnchor="middle" fontFamily="var(--font-sans)" fontWeight="600" fontSize="10.5" fill="#18241c">
        {short}
      </text>
      <text x="60" y="194" textAnchor="middle" fontFamily="var(--font-sans)" fontSize="8.5" fill="#4a5a4e">
        {sizeMl} ml
      </text>
    </svg>
  );
}

export function ProductVisual({
  name,
  imageId,
  accentColor,
  sizeMl,
  className,
}: {
  name: string;
  sizeMl?: number;
  imageId: string | null;
  accentColor: string;
  className?: string;
}) {
  if (imageId) {
    // eslint-disable-next-line @next/next/no-img-element -- served from our own immutable image route
    return <img src={`/api/images/${imageId}`} alt={name} className={`object-contain ${className ?? ""}`} loading="lazy" decoding="async" />;
  }
  return <BottleArt color={accentColor} label={name} sizeMl={sizeMl} className={className} />;
}
