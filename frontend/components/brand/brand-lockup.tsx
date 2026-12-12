import Link from "next/link";
import { BrandMark } from "@/components/brand/brand-mark";

export function BrandLockup({ variant = "color", className = "" }: { variant?: "color" | "navy" | "mono"; className?: string }) {
  return <Link href="/" aria-label="Vekara home" className={`brand-lockup ${className}`}>
    <BrandMark variant={variant} className="brand-lockup-emblem" />
    <span className="brand-lockup-type"><span className="brand-word">Vekara</span><span className="brand-tagline"><i /> Creator of Fashion <i /></span></span>
  </Link>;
}
