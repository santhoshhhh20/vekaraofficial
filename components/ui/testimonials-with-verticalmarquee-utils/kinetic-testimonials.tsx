"use client";

import * as React from "react";
import { Star } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { distributeTestimonialsIntoColumns, getInitials, type BrandTestimonial } from "@/lib/brand/testimonials";
import { cn } from "@/lib/utils";

export interface KineticTestimonialProps {
  testimonials: BrandTestimonial[];
  title?: string;
  subtitle?: string;
  desktopColumns?: number;
  tabletColumns?: number;
  mobileColumns?: number;
  speed?: number;
  className?: string;
}

export default function KineticTestimonial({
  testimonials,
  title,
  subtitle,
  desktopColumns = 5,
  tabletColumns = 3,
  mobileColumns = 2,
  speed = 1,
  className,
}: KineticTestimonialProps) {
  const colCount = Math.max(desktopColumns, tabletColumns, mobileColumns, 1);
  const columns = React.useMemo(
    () => distributeTestimonialsIntoColumns(testimonials, colCount),
    [testimonials, colCount],
  );
  const baseDurationSeconds = Math.max(16, Math.round(28 / Math.max(0.25, speed)));

  if (!testimonials.length) return null;

  return (
    <div className={cn("w-full", className)} data-slot="kinetic-testimonial">
      {(title || subtitle) && (
        <div className="mb-8 text-center">
          {title && <h3 className="text-2xl font-semibold text-foreground">{title}</h3>}
          {subtitle && <p className="mt-2 text-sm text-muted-foreground">{subtitle}</p>}
        </div>
      )}

      <div className="relative mx-auto max-w-[1400px] overflow-hidden px-3 sm:px-6 lg:px-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-20 h-16 bg-gradient-to-b from-white via-white/80 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-16 bg-gradient-to-t from-white via-white/80 to-transparent"
        />

        <div className="grid h-[470px] grid-cols-2 gap-1.5 overflow-hidden md:h-[540px] md:grid-cols-3 md:gap-2 lg:grid-cols-5">
          {columns.map((columnItems, colIndex) => {
            const directionClass = colIndex % 2 === 0 ? "vekara-marquee-up" : "vekara-marquee-down";
            const duration = `${baseDurationSeconds + (colIndex % 3) * 4}s`;
            const visibilityClass =
              colIndex >= tabletColumns
                ? "hidden lg:block"
                : colIndex >= mobileColumns
                  ? "hidden md:block"
                  : "block";

            // Duplicate vertically for seamless -50% / 0% loop
            const repeated = [...columnItems, ...columnItems, ...columnItems, ...columnItems];

            return (
              <div
                key={`marquee-col-${colIndex}`}
                className={cn("group relative h-full overflow-hidden px-1.5 sm:px-2", visibilityClass)}
              >
                <div
                  className={cn(
                    "flex flex-col gap-3.5 py-2 md:gap-4 group-hover:[animation-play-state:paused]",
                    directionClass,
                  )}
                  style={{ animationDuration: duration }}
                >
                  {repeated.map((item, cardIdx) => {
                    const isClone = cardIdx >= columnItems.length;
                    return (
                      <article
                        key={`${colIndex}-${item.name}-${cardIdx}`}
                        aria-hidden={isClone || undefined}
                        data-review-card={!isClone ? "primary" : "clone"}
                        className="group/card vekara-review-card"
                      >
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 rounded-[24px] bg-[radial-gradient(circle_at_top_right,rgba(29,78,216,0.07),transparent_62%)] opacity-0 transition-opacity duration-300 group-hover/card:opacity-100 motion-reduce:transition-none"
                        />

                        <div className="relative z-10 flex flex-col gap-3.5 p-4 sm:p-5">
                          <div className="flex items-center justify-between gap-2">
                            <div
                              role="img"
                              className="flex items-center gap-0.5 text-amber-500 transition-transform duration-300 group-hover/card:scale-105 motion-reduce:transition-none"
                              aria-label="5 out of 5 stars"
                            >
                              {Array.from({ length: 5 }, (_, s) => (
                                <Star key={s} size={13} fill="currentColor" aria-hidden="true" />
                              ))}
                            </div>
                            <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-[#1D4ED8] transition-colors duration-300 group-hover/card:bg-[#1D4ED8] group-hover/card:text-white">
                              5.0 ★
                            </span>
                          </div>

                          <p className="text-[12.5px] leading-[1.6] text-slate-700 sm:text-[13.5px]">
                            &ldquo;{item.review}&rdquo;
                          </p>

                          <div className="mt-auto flex items-center gap-2.5 border-t border-slate-100 pt-3">
                            <Avatar className="h-8 w-8 border border-slate-200 transition-colors duration-300 group-hover/card:border-blue-400 sm:h-9 sm:w-9">
                              {item.avatar && <AvatarImage src={item.avatar} alt={item.name} />}
                              <AvatarFallback className="bg-slate-100 text-[11px] font-bold text-slate-900 transition-colors duration-300 group-hover/card:bg-[#1D4ED8] group-hover/card:text-white">
                                {getInitials(item.name)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold text-slate-950 sm:text-[13px]">{item.name}</p>
                              <p className="truncate text-[10.5px] text-slate-600 sm:text-[11px]">{item.handle}</p>
                            </div>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
