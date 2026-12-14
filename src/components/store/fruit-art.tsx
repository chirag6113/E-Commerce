/**
 * Drawn fruit cross-sections that sit behind each bottle. Picked by flavour name so
 * admin-added products still get a matching (or generic) fruit without extra setup.
 */
type FruitKind = "orange" | "pineapple" | "pomegranate" | "coconut" | "mango" | "guava" | "watermelon" | "generic";

const KEYWORDS: [RegExp, FruitKind][] = [
  [/orange|mosambi|sweet lime|citrus/i, "orange"],
  [/pineapple/i, "pineapple"],
  [/pomegranate|anar/i, "pomegranate"],
  [/coconut|nariyal/i, "coconut"],
  [/mango|aam/i, "mango"],
  [/guava|peru|jamfal/i, "guava"],
  [/watermelon|tarbuch/i, "watermelon"],
];

export function fruitFor(name: string): FruitKind {
  return KEYWORDS.find(([re]) => re.test(name))?.[1] ?? "generic";
}

/** Rounded so server and browser render identical attribute strings (avoids hydration mismatches). */
const r2 = (n: number) => Math.round(n * 100) / 100;
const px = (a: number, rad: number) => r2(100 + Math.cos(a) * rad);
const py = (a: number, rad: number) => r2(100 + Math.sin(a) * rad);

function wedges(count: number, r: number, inner: number, fill: string) {
  return Array.from({ length: count }, (_, i) => {
    const a0 = (i / count) * Math.PI * 2 + 0.05;
    const a1 = ((i + 1) / count) * Math.PI * 2 - 0.05;
    const p = (a: number, rad: number) => `${px(a, rad)} ${py(a, rad)}`;
    return <path key={i} d={`M${p(a0, inner)} L${p(a0, r)} A${r} ${r} 0 0 1 ${p(a1, r)} L${p(a1, inner)} Z`} fill={fill} />;
  });
}

function seedsRing(count: number, rad: number, fill: string, size = 3.2) {
  return Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2;
    return (
      <ellipse
        key={i}
        cx={px(a, rad)}
        cy={py(a, rad)}
        rx={size}
        ry={r2(size * 1.6)}
        transform={`rotate(${r2((a * 180) / Math.PI + 90)} ${px(a, rad)} ${py(a, rad)})`}
        fill={fill}
      />
    );
  });
}

function Fruit({ kind, color }: { kind: FruitKind; color: string }) {
  switch (kind) {
    case "orange":
      return (
        <>
          <circle cx="100" cy="100" r="96" fill="#ec7d1c" />
          <circle cx="100" cy="100" r="86" fill="#fde4b4" />
          {wedges(11, 80, 9, "#f6a033")}
          <circle cx="100" cy="100" r="6" fill="#fde4b4" />
        </>
      );
    case "pineapple":
      return (
        <>
          <circle cx="100" cy="100" r="96" fill="#c99a2e" />
          <circle cx="100" cy="100" r="88" fill="#f5cf3f" />
          {Array.from({ length: 24 }, (_, i) => {
            const a = (i / 24) * Math.PI * 2;
            return (
              <line
                key={i}
                x1={px(a, 30)}
                y1={py(a, 30)}
                x2={px(a, 84)}
                y2={py(a, 84)}
                stroke="#e9b92b"
                strokeWidth="3"
              />
            );
          })}
          <circle cx="100" cy="100" r="26" fill="#f9e7a1" />
          {seedsRing(18, 76, "#b58421", 2)}
        </>
      );
    case "pomegranate":
      return (
        <>
          <circle cx="100" cy="100" r="96" fill="#9e1b32" />
          <circle cx="100" cy="100" r="86" fill="#f4d6c6" />
          {Array.from({ length: 70 }, (_, i) => {
            // golden-angle spiral so arils pack evenly
            const r = 8 * Math.sqrt(i + 1) * 1.02;
            const a = i * 2.39996;
            return <circle key={i} cx={px(a, r)} cy={py(a, r)} r="6.2" fill={i % 3 ? "#c8243f" : "#e0435a"} />;
          })}
        </>
      );
    case "coconut":
      return (
        <>
          <circle cx="100" cy="100" r="96" fill="#6b4a2f" />
          <circle cx="100" cy="100" r="88" fill="#8a6342" />
          <circle cx="100" cy="100" r="80" fill="#fbf8ef" />
          <circle cx="100" cy="100" r="62" fill="#dfeee0" />
          <ellipse cx="82" cy="80" rx="18" ry="10" fill="#fff" opacity=".6" />
        </>
      );
    case "mango":
      return (
        <>
          <path d="M104 22c50 4 84 46 80 94-4 46-44 78-92 76-46-2-78-38-74-82 5-52 38-92 86-88z" fill="#f29f12" />
          <path d="M104 36c40 4 66 38 63 78-3 38-36 64-75 62-37-2-62-31-59-67 4-42 32-76 71-73z" fill="#fcc02e" />
          <ellipse cx="78" cy="78" rx="20" ry="12" transform="rotate(-30 78 78)" fill="#fff" opacity=".35" />
          <path d="M104 22c-2-10 2-16 8-20" stroke="#6b4a2f" strokeWidth="5" strokeLinecap="round" fill="none" />
          <path d="M110 6c18-6 40 0 52 14-20 6-40 2-52-14z" fill="#3f8a3a" />
        </>
      );
    case "guava":
      return (
        <>
          <circle cx="100" cy="100" r="96" fill="#8fbf4a" />
          <circle cx="100" cy="100" r="88" fill="#f7b3b5" />
          <circle cx="100" cy="100" r="50" fill="#ef8f94" />
          {seedsRing(14, 38, "#f6e3c2", 3)}
          {seedsRing(9, 22, "#f6e3c2", 3)}
        </>
      );
    case "watermelon":
      return (
        <>
          <circle cx="100" cy="100" r="96" fill="#2f7a3a" />
          <circle cx="100" cy="100" r="88" fill="#c6e3a6" />
          <circle cx="100" cy="100" r="82" fill="#ee4c5c" />
          {seedsRing(10, 54, "#2a1d1d", 3)}
          {seedsRing(6, 30, "#2a1d1d", 3)}
        </>
      );
    default:
      return (
        <>
          <circle cx="100" cy="100" r="96" fill={color} />
          <circle cx="100" cy="100" r="86" fill={`color-mix(in oklab, ${color} 30%, white)`} />
          {wedges(9, 80, 10, `color-mix(in oklab, ${color} 75%, white)`)}
        </>
      );
  }
}

export function FruitArt({ name, color, className }: { name: string; color: string; className?: string }) {
  return (
    <svg viewBox="0 0 200 200" aria-hidden className={className}>
      <Fruit kind={fruitFor(name)} color={color} />
    </svg>
  );
}
