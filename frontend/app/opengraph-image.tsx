import { ImageResponse } from "next/og";
import { BRAND_COLORS } from "@/lib/brand/colors";
export const alt = "Vekara — Men's Multibrand Showroom";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export default function OpenGraphImage() {
  const stripes = [{ x: 0, top: 167 }, { x: 30, top: 109 }, { x: 60, top: 50 }, { x: 91, top: 14 }, { x: 122, top: 50 }, { x: 151, top: 109 }, { x: 181, top: 167 }];
  const emblem = <svg width="196" height="371" viewBox="0 0 197 371" style={{ display: "block" }}>{stripes.map(({ x, top }, index) => <polygon key={index} points={`${x},${top} ${x + 8},${top - 14} ${x + 16},${top} ${x + 16},273 ${x},273`} fill={BRAND_COLORS.white} />)}<rect x="0" y="286" width="196" height="85" fill={BRAND_COLORS.white} /></svg>;
  return new ImageResponse(<div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", gap: 86, padding: 80, background: BRAND_COLORS.navy, color: BRAND_COLORS.white }}><div style={{ display: "flex", flexDirection: "column", gap: 26 }}>{emblem}<span style={{ fontSize: 14, letterSpacing: 5 }}>— CREATOR OF FASHION —</span></div><div style={{ display: "flex", flexDirection: "column" }}><span style={{ fontSize: 20, letterSpacing: 8 }}>MEN&apos;S</span><span style={{ marginTop: 12, fontFamily: "Arial", fontSize: 90, fontWeight: 700 }}>Vekara</span><span style={{ marginTop: 18, fontSize: 27, letterSpacing: 2 }}>MEN&apos;S MULTIBRAND SHOWROOM</span></div></div>, size);
}
