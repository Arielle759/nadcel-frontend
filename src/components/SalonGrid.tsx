"use client";

import Link from "next/link";
import Reveal from "@/components/motion/Reveal";
import type { Salon } from "@/hooks/useSalons";
import { assetUrl } from "@/lib/api";
import SalonRating from "@/components/SalonRating";
import CardSkeletons from "@/components/CardSkeletons";
import { salonArea } from "@/lib/salonArea";

export default function SalonGrid({
  salons,
  loading,
  error,
  emptyMessage = "Aucun salon disponible.",
}: {
  salons: Salon[];
  loading: boolean;
  error: string | null;
  emptyMessage?: string;
}) {
  if (loading) {
    return <CardSkeletons />;
  }

  if (error) {
    return <p className="text-sm text-red-600">{error}</p>;
  }

  if (salons.length === 0) {
    return <p className="text-center text-anthracite/75">{emptyMessage}</p>;
  }

  return (
    <div className="grid w-full grid-cols-1 gap-x-7 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
      {salons.map((salon, index) => (
        <Reveal key={salon.id} delay={(index % 3) * 110} className="min-w-0">
          <SalonCard salon={salon} />
        </Reveal>
      ))}
    </div>
  );
}

// Carte d'un salon (photo, note, nom, quartier et catégories) : grille de
// recherche et carrousel de l'accueil.
export function SalonCard({ salon }: { salon: Salon }) {
  const cover = assetUrl(salon.cover ?? salon.logo);
  const categories = salon.service_categories.slice(0, 3).join(", ");
  return (
    <Link href={`/salons/${salon.id}`} className="group flex min-w-0 flex-col">
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-sable/20 shadow-[0_1px_2px_rgba(90,50,35,0.06),0_10px_28px_rgba(90,50,35,0.10)] transition-shadow duration-300 group-hover:shadow-[0_2px_6px_rgba(90,50,35,0.08),0_20px_44px_rgba(90,50,35,0.18)]">
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={cover}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <span className="font-heading text-6xl font-semibold text-brand/30" aria-hidden="true">
              {salon.name.charAt(0)}
            </span>
          </div>
        )}
      </div>
      <div className="mt-4 px-1">
        {/* La note est sous la photo, pas dessus : elle ne cache jamais le nom ou le logo du salon. */}
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <h3 className="text-xl font-semibold text-brand transition-colors group-hover:text-brand-soft">{salon.name}</h3>
          {salon.reviews_count > 0 && (
            <SalonRating average={salon.reviews_avg_rating} count={salon.reviews_count} />
          )}
        </div>
        <p className="mt-1 text-sm text-anthracite/75">
          {salonArea(salon.address, salon.city)}
          {categories && <span className="text-anthracite/75">, {categories.toLowerCase()}</span>}
        </p>
      </div>
    </Link>
  );
}
