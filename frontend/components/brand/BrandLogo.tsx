import { useId } from "react";

type BrandLogoSize = "hero" | "compact" | "icon";

type BrandLogoProps = {
  size?: BrandLogoSize;
  className?: string;
};

const SIZE_STYLES: Record<
  Exclude<BrandLogoSize, "icon">,
  {
    root: string;
    symbol: string;
    svg: string;
    chip: string;
    eyebrow: string;
    title: string;
    subtitle: string;
  }
> = {
  hero: {
    root: "gap-4",
    symbol: "h-14 w-14 rounded-[1.15rem]",
    svg: "h-8 w-8",
    chip: "px-2.5 py-1 text-[10px]",
    eyebrow: "text-[10px] sm:text-[11px]",
    title: "text-[clamp(1.35rem,2.3vw,1.85rem)]",
    subtitle: "text-xs sm:text-sm"
  },
  compact: {
    root: "gap-3",
    symbol: "h-10 w-10 rounded-[0.95rem]",
    svg: "h-5 w-5",
    chip: "px-2 py-0.5 text-[9px]",
    eyebrow: "text-[9px]",
    title: "text-base",
    subtitle: "text-xs"
  }
};

function BrandSymbol({ size }: { size: BrandLogoSize }) {
  const gradientScope = useId().replace(/:/g, "");
  const glyphGradientId = `${gradientScope}-glyph`;
  const panelGradientId = `${gradientScope}-panel`;
  const slotGradientId = `${gradientScope}-slot`;
  const orbGradientId = `${gradientScope}-orb`;

  const symbolClassName =
    size === "icon" ? "h-10 w-10 rounded-[0.95rem]" : SIZE_STYLES[size].symbol;
  const svgClassName = size === "icon" ? "h-5 w-5" : SIZE_STYLES[size].svg;

  return (
    <span className={`brand-symbol relative inline-flex shrink-0 items-center justify-center overflow-hidden ${symbolClassName}`}>
      <span className="brand-symbol-gloss pointer-events-none absolute inset-0" />
      <span className="brand-symbol-bloom pointer-events-none absolute right-1 top-1" />
      <svg viewBox="0 0 64 64" className={`brand-symbol-glyph relative ${svgClassName}`} fill="none" aria-hidden="true">
        <defs>
          <linearGradient id={glyphGradientId} x1="14" y1="12" x2="46" y2="48" gradientUnits="userSpaceOnUse">
            <stop stopColor="var(--logo-glyph-a)" />
            <stop offset="1" stopColor="var(--logo-glyph-b)" />
          </linearGradient>
          <linearGradient id={panelGradientId} x1="31" y1="23.5" x2="43.5" y2="38.5" gradientUnits="userSpaceOnUse">
            <stop stopColor="var(--logo-panel-a)" />
            <stop offset="1" stopColor="var(--logo-panel-b)" />
          </linearGradient>
          <linearGradient id={slotGradientId} x1="34.25" y1="26.4" x2="41" y2="35" gradientUnits="userSpaceOnUse">
            <stop stopColor="var(--logo-slot-a)" />
            <stop offset="1" stopColor="var(--logo-slot-b)" />
          </linearGradient>
          <radialGradient id={orbGradientId} cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(44.75 20.75) rotate(45) scale(4.25)">
            <stop stopColor="var(--logo-orb-a)" />
            <stop offset="1" stopColor="var(--logo-orb-b)" />
          </radialGradient>
        </defs>

        <path
          fill={`url(#${glyphGradientId})`}
          fillRule="evenodd"
          clipRule="evenodd"
          d="M14 14.75C14 13.2312 15.2312 12 16.75 12H31.4C43.3755 12 51.5 20.2472 51.5 31.5C51.5 42.7528 43.3755 51 31.4 51H16.75C15.2312 51 14 49.7688 14 48.25V14.75ZM23.5 21V42H30.9C38.0186 42 42.5 37.3972 42.5 31.5C42.5 25.6028 38.0186 21 30.9 21H23.5Z"
        />
        <rect x="30.5" y="23.5" width="13" height="15" rx="4.2" fill={`url(#${panelGradientId})`} />
        <path
          d="M34.25 27.75H38.15C39.7426 27.75 41 29.0074 41 30.6C41 32.1926 39.7426 33.45 38.15 33.45H34.25"
          stroke={`url(#${slotGradientId})`}
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M36.6 26.4V35" stroke={`url(#${slotGradientId})`} strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="44.75" cy="20.75" r="2.75" fill={`url(#${orbGradientId})`} />
      </svg>
    </span>
  );
}

export default function BrandLogo({ size = "hero", className = "" }: BrandLogoProps) {
  if (size === "icon") {
    return (
      <span className={className}>
        <BrandSymbol size="icon" />
      </span>
    );
  }

  const styles = SIZE_STYLES[size];

  return (
    <div className={`brand-lockup flex items-center ${styles.root} ${className}`.trim()}>
      <BrandSymbol size={size} />

      <div className="brand-copy min-w-0">
        <div className="brand-meta mb-1.5 flex flex-wrap items-center gap-2.5">
          <span className={`brand-chip inline-flex items-center rounded-full font-semibold uppercase tracking-[0.22em] ${styles.chip}`}>
            DPP
          </span>
          <span className={`brand-eyebrow uppercase tracking-[0.18em] ${styles.eyebrow}`}>
            Chain-Native Product Trust
          </span>
        </div>

        <span className={`brand-wordmark block font-semibold leading-none ${styles.title}`}>
          Digital Product Passport
        </span>

        {size === "hero" && (
          <p className={`brand-subline mt-2 hidden md:block ${styles.subtitle}`}>
            Traceability, verification, and product-backed finance in one interface.
          </p>
        )}
      </div>
    </div>
  );
}
