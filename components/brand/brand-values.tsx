import { BRAND_VALUES } from "@/lib/brand/navigation";
import { ScrollReveal } from "@/components/store/scroll-reveal";

const valueCaptions: Record<string, string> = {
  Power: "Confident proportions built around crisp shoulder structure and drape.",
  Practicality: "Breathable cottons and performance knits tuned for humid Indian days.",
  Ambition: "Sharp everyday silhouettes that shift effortlessly from desk to dinner.",
  Success: "Curated multibrand craftsmanship across honest, transparent price tiers.",
  Inspiration: "Measured tailoring refined through timeless navy, cream, and earth tones.",
  Discipline: "Precision size-chart verification engineered across every partner label.",
};

export function BrandValues({ values = BRAND_VALUES }: { values?: readonly string[] }) {
  return (
    <section className="brand-manifesto-band" aria-label="Vekara showroom philosophy">
      <div className="mx-auto max-w-[1280px] px-5 sm:px-8 lg:px-10">
        <ScrollReveal>
          <div className="brand-manifesto-head">
            <div>
              <p className="eyebrow">05 · Vekara House Standards</p>
              <h2>Six principles behind every hanger.</h2>
            </div>
            <p className="brand-manifesto-lead prose-measure">
              Every garment at our Udumalpet multibrand showroom is inspected for fabric hand-feel, seam integrity, and true size-chart fidelity.
            </p>
          </div>
        </ScrollReveal>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {values.map((value, index) => (
            <ScrollReveal key={value} delay={Math.min(index, 5) * 45} className="h-full">
              <article className="vekara-principle-card">
                <div className="flex items-center justify-between gap-3">
                  <span className="vekara-principle-badge">{String(index + 1).padStart(2, "0")}</span>
                  <span className="vekara-principle-rule" aria-hidden="true" />
                </div>
                <h3>{value}</h3>
                <p>{valueCaptions[value] ?? "Crafted with enduring menswear discipline and everyday comfort."}</p>
              </article>
            </ScrollReveal>
          ))}
        </div>
      </div>
    </section>
  );
}
