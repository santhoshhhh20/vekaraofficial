import Link from "next/link";
import { Ruler } from "lucide-react";
import { getAuthContext } from "@/modules/users/services/user.service";
import { recommendForProfile } from "@/modules/sizing/services";

export async function ProductSizeRecommendation({ brandId, categoryId }: { brandId: string; categoryId: string }) {
  const { user } = await getAuthContext();
  if (!user) return null;
  const recommendation = await recommendForProfile({ userId: user.id, brandId, categoryId });
  if (!recommendation) return null;

  return (
    <aside className="mt-4 rounded-lg border border-brand-navy/25 bg-brand-paper/70 p-3.5 text-brand-navy">
      <div className="flex items-start gap-2.5">
        <Ruler size={18} className="mt-0.5 shrink-0 text-brand-navy" aria-hidden="true" />
        <div>
          <strong className="text-sm font-semibold">
            Recommended for you: Size {recommendation.sizeLabel}
          </strong>
          <p className="mt-0.5 text-xs leading-5 text-brand-navy/80">
            {recommendation.confidenceBand} match ({recommendation.confidence}%) from your saved measurements ·{" "}
            <Link href="/size-finder" className="underline">
              Update measurements
            </Link>
          </p>
        </div>
      </div>
    </aside>
  );
}
