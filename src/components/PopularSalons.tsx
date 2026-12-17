"use client";

import Link from "next/link";
import Reveal from "@/components/motion/Reveal";
import { useSalons } from "@/hooks/useSalons";
import { SalonCard } from "@/components/SalonGrid";
import CardSkeletons from "@/components/CardSkeletons";
import SectionHeading from "@/components/SectionHeading";
import { ui } from "@/lib/ui";

// Nombre de salons montrés sur l'accueil ; les autres sont sur /salons.
const SHOWN = 6;

// Salons de l'accueil : une sélection fixe, sans défilement automatique.
// Ordinateur et tablette : grille de 3 ou 2 colonnes.
// Mobile : une rangée que l'on fait glisser au doigt, carte par carte.
export default function PopularSalons() {
  const { salons, total, loading, error } = useSalons({ per_page: SHOWN });
  const allLabel = total !== null && total > 0 ? `Voir les ${total} salons` : "Voir tous les salons";

  return (
    <section aria-labelledby="salons-title" className="pt-28">
      <div className="mx-auto max-w-6xl px-6 sm:px-10">
        <Reveal className="mb-10 flex flex-wrap items-end justify-between gap-6">
          <SectionHeading
            id="salons-title"
            title="Salons à découvrir"
            description="Chaque salon est vérifié par notre équipe avant d'apparaître ici."
          />
          <div className="hidden sm:block">
            <Link href="/salons" className={ui.buttonSecondary}>
              {allLabel}
            </Link>
          </div>
        </Reveal>

        {loading ? (
          <CardSkeletons />
        ) : error ? (
          <p className="text-sm text-red-600">{error}</p>
        ) : salons.length === 0 ? (
          <p className="text-center text-anthracite/75">Aucun salon disponible pour le moment.</p>
        ) : (
          <ul
            aria-label="Salons à découvrir"
            className="-mx-6 flex snap-x snap-mandatory gap-5 overflow-x-auto px-6 pb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-6 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3"
          >
            {salons.slice(0, SHOWN).map((salon) => (
              <li key={salon.id} className="w-[82%] shrink-0 snap-start sm:w-auto">
                <SalonCard salon={salon} />
              </li>
            ))}
          </ul>
        )}

        <div className="mt-8 flex justify-center sm:hidden">
          <Link href="/salons" className={ui.buttonSecondary}>
            {allLabel}
          </Link>
        </div>
      </div>
    </section>
  );
}
