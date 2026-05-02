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
    title: string;
  }
> = {
  hero: {
    root: "gap-3.5 rounded-[1.35rem] px-2.5 py-2.5 pr-4",
    symbol: "h-11 w-11 rounded-[0.95rem]",
    svg: "h-9 w-9",
    title: "text-[clamp(1.05rem,2vw,1.45rem)]"
  },
  compact: {
    root: "gap-3 rounded-[1.1rem] px-2 py-2 pr-3.5",
    symbol: "h-9 w-9 rounded-[0.8rem]",
    svg: "h-7 w-7",
    title: "text-[0.98rem]"
  }
};

function BrandSymbol({ size }: { size: BrandLogoSize }) {
  const symbolClassName =
    size === "icon" ? "h-9 w-9 rounded-[0.8rem]" : SIZE_STYLES[size].symbol;
  const svgClassName = size === "icon" ? "h-7 w-7" : SIZE_STYLES[size].svg;

  return (
    <span className={`brand-symbol relative inline-flex shrink-0 items-center justify-center overflow-hidden ${symbolClassName}`}>
      <span className="brand-symbol-gloss pointer-events-none absolute inset-0" />
      <svg viewBox="0 0 64 64" className={`brand-symbol-glyph relative ${svgClassName}`} fill="none" aria-hidden="true">
        <path
          fill="var(--logo-glyph)"
          fillRule="evenodd"
          clipRule="evenodd"
          d="M16 17C16 15.3431 17.3431 14 19 14H30.4C41.6929 14 48 21.3392 48 32C48 42.6608 41.6929 50 30.4 50H19C17.3431 50 16 48.6569 16 47V17ZM25.25 22.75V41.25H30.1C36.3132 41.25 39.95 37.3488 39.95 32C39.95 26.6512 36.3132 22.75 30.1 22.75H25.25Z"
        />
        <path
          fill="var(--logo-accent)"
          d="M33.5 24.5C33.5 23.6716 34.1716 23 35 23H37.7C41.1794 23 44 25.8206 44 29.3V34.7C44 38.1794 41.1794 41 37.7 41H35C34.1716 41 33.5 40.3284 33.5 39.5V24.5Z"
        />
        <rect x="37" y="27.9" width="2.4" height="8.2" rx="1.2" fill="var(--logo-glyph)" opacity="0.94" />
      </svg>
    </span>
  );
}

export default function BrandLogo({ size = "hero", className = "" }: BrandLogoProps) {
  if (size === "icon") {
    return (
      <span className={className} aria-label="Digital Product Passport">
        <BrandSymbol size="icon" />
      </span>
    );
  }

  const styles = SIZE_STYLES[size];

  return (
    <div className={`brand-lockup inline-flex w-fit items-center ${styles.root} ${className}`.trim()} aria-label="Digital Product Passport">
      <BrandSymbol size={size} />

      <div className="brand-copy min-w-0">
        <span className={`brand-wordmark block whitespace-nowrap font-semibold leading-none ${styles.title}`}>
          Digital Product Passport
        </span>
      </div>
    </div>
  );
}
