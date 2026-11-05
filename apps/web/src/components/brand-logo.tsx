export function BrandLogo({ compact = false }: { compact?: boolean }) {
  const name = compact ? 'mark' : 'logo';
  return (
    <span
      className={`brand-logo${compact ? ' brand-logo-mark' : ''}`}
      role="img"
      aria-label="Kitolune"
    >
      {/* SVG paths preserve the supplied lettering without a runtime font. */}
      <img
        className="brand-light"
        src={`/branding/${name}-light.svg`}
        alt=""
        width={compact ? 40 : 160}
        height={40}
      />
      <img
        className="brand-dark"
        src={`/branding/${name}-dark.svg`}
        alt=""
        width={compact ? 40 : 160}
        height={40}
      />
    </span>
  );
}
