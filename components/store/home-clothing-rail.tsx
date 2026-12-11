"use client";

import { Instagram, MessageCircle } from "lucide-react";
import { ClothingRailHero, type RailGarment } from "@/components/ui/product-rail-gallery";
import { MagneticCtaButton } from "@/components/ui/magnetic-cta-button";
import { VEKARA_RAIL_COMMUNITY_CTAS } from "@/lib/brand/community-links";

export function HomeClothingRail({ items }: { items: RailGarment[] }) {
  const instagramCta = VEKARA_RAIL_COMMUNITY_CTAS[0];
  const whatsappCta = VEKARA_RAIL_COMMUNITY_CTAS[1];

  return (
    <div className="bg-white">
      <ClothingRailHero
        items={items}
        hanger="none"
        autoplay
        interval={2600}
        eyebrow="New season · Ten pieces on the rail"
        heading="A clothing rail you can handle, right on the page."
        caption="Brush along the rail, slide a hanger, lift a piece to see the back."
        action={
          <div
            className="flex flex-wrap items-center justify-center gap-3.5"
            role="group"
            aria-label="Follow Vekara community channels"
          >
            {instagramCta && (
              <MagneticCtaButton
                href={instagramCta.href}
                label={instagramCta.label}
                ariaLabel={instagramCta.ariaLabel}
                tone="blue-to-white"
                icon={<Instagram size={16} strokeWidth={2} />}
              />
            )}
            {whatsappCta && (
              <MagneticCtaButton
                href={whatsappCta.href}
                label={whatsappCta.label}
                ariaLabel={whatsappCta.ariaLabel}
                tone="white-to-blue"
                icon={<MessageCircle size={16} strokeWidth={2} />}
              />
            )}
          </div>
        }
      />
    </div>
  );
}
