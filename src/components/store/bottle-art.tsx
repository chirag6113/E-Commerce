/**
 * Temporary bottle illustration used when a product has no uploaded photo.
 * Replace with real product photography (Admin → Products) before launch.
 */
export function BottleArt({ color, label, sizeMl = 200, className }: { color: string; label: string; sizeMl?: number; className?: string }) {
  const id = `g-${color.replace("#", "")}`;
  return (
    <svg viewBox="0 0 120 260" role="img" aria-label={`${label} bottle`} className={className}>
      <defs>
        <linearGradient id={id} x1="0" x2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.92" />
          <stop offset="0.55" stopColor={color} />
          <stop offset="1" stopColor={color} stopOpacity="0.78" />
        </linearGradient>
      </defs>
      <rect x="41" y="6" width="38" height="24" rx="5" fill="#123820" />
      <rect x="41" y="24" width="38" height="5" fill="#0d2a18" />
      <path
        d="M45 30h30v18c0 10 22 22 22 44v148a14 14 0 0 1-14 14H37a14 14 0 0 1-14-14V92c0-22 22-34 22-44z"
        fill={`url(#${id})`}
      />
      <path d="M33 104c0-10 6-18 10-22" stroke="#fff" strokeOpacity=".45" strokeWidth="6" strokeLinecap="round" fill="none" />
      <rect x="23" y="132" width="74" height="70" fill="#fff" />
      <text x="60" y="160" textAnchor="middle" fontFamily="var(--font-display)" fontWeight="800" fontSize="12" fill="#18241c">
        RASAYANA
      </text>
      <text x="60" y="180" textAnchor="middle" fontFamily="var(--font-sans)" fontSize="11" fill="#18241c">
        {label.length > 13 ? `${label.slice(0, 12)}…` : label}
      </text>
      <text x="60" y="194" textAnchor="middle" fontFamily="var(--font-sans)" fontSize="9" fill="#4a5a4e">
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
