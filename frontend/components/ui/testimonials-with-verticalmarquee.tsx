"use client";

import { Fragment } from "react";
import { motion } from "motion/react";
import KineticTestimonial from "@/components/ui/testimonials-with-verticalmarquee-utils/kinetic-testimonials";
import { VEKARA_TEST_TESTIMONIALS } from "@/lib/brand/testimonials";

export default function TestimonialsVerticalMarquee() {
  const titleWords = "Trusted by gentlemen across Tamil Nadu".split(" ");

  return (
    <section
      className="relative w-full overflow-hidden border-t border-slate-200/80 bg-white py-14 md:py-20"
      aria-label="Customer reviews across Tamil Nadu"
      data-slot="testimonials-vertical-marquee"
    >
      {/* Subtle layered studio depth backdrop so white curved cards cast clear elevation */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-24 bottom-0 bg-[radial-gradient(ellipse_85%_68%_at_50%_55%,rgba(219,234,254,0.48),rgba(241,245,249,0.72)_46%,rgba(255,255,255,0)_100%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-[380px] w-[min(920px,90vw)] -translate-x-1/2 -translate-y-1/3 rounded-full bg-blue-100/45 blur-3xl"
      />

      <div className="relative z-10 flex w-full flex-col items-center">
        <div className="flex flex-col items-center gap-3 px-4 pb-10 text-center md:pb-12">
          <p className="eyebrow">Vekara Community · Tamil Nadu</p>
          <h2 className="max-w-3xl text-balance text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl md:text-5xl">
            {titleWords.map((word, index) => (
              <Fragment key={`title-${word}-${index}`}>
                {index > 0 ? " " : ""}
                <motion.span
                  initial={{ opacity: 0, filter: "blur(6px)", y: 12 }}
                  whileInView={{ opacity: 1, filter: "blur(0px)", y: 0 }}
                  viewport={{ once: true }}
                  transition={{
                    duration: 0.4,
                    delay: index * 0.06,
                    ease: "easeInOut",
                  }}
                  className="inline-block"
                >
                  {word}
                </motion.span>
              </Fragment>
            ))}
          </h2>

          <motion.p
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, delay: 0.35 }}
            className="max-w-2xl px-2 text-sm text-slate-600 sm:text-base"
          >
            Read honest fit and fabric reviews from Vekara shoppers in Udumalpet, Coimbatore, Chennai, Madurai, and across Tamil Nadu.
          </motion.p>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.55, delay: 0.2 }}
          className="w-full"
        >
          <KineticTestimonial
            testimonials={VEKARA_TEST_TESTIMONIALS}
            title=""
            subtitle=""
            desktopColumns={5}
            tabletColumns={3}
            mobileColumns={2}
            speed={1}
          />
        </motion.div>
      </div>
    </section>
  );
}
