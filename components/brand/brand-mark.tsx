type Props = { className?: string; variant?: "color" | "navy" | "mono"; title?: string };

export function BrandMark({ className, variant = "color", title = "Vekara emblem" }: Props) {
  const red = variant === "color" ? "var(--brand-red)" : variant === "navy" ? "var(--brand-navy)" : "currentColor";
  const navy = variant === "mono" ? "currentColor" : "var(--brand-navy)";
  return <svg viewBox="0 0 197 371" className={className} role="img" aria-label={title} xmlns="http://www.w3.org/2000/svg">
    <polygon points="0,167 8,153 16,167 16,273 0,273" fill={red} />
    <polygon points="30,109 38,95 46,109 46,273 30,273" fill={navy} />
    <polygon points="60,50 68,36 76,50 76,273 60,273" fill={red} />
    <polygon points="91,14 99,0 107,14 107,273 91,273" fill={navy} />
    <polygon points="122,50 130,36 138,50 138,273 122,273" fill={red} />
    <polygon points="151,109 159,95 167,109 167,273 151,273" fill={navy} />
    <polygon points="181,167 189,153 197,167 197,273 181,273" fill={red} />
    <rect x="0" y="286" width="196" height="85" fill={navy} />
  </svg>;
}
