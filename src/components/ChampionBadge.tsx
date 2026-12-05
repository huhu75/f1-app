import { Trophy } from "lucide-react";
import { isFemale } from "@/lib/players";
import type { PlayerTitles } from "@/lib/titles";

/**
 * Badge doré des champions. N'affiche rien si le joueur n'a aucun titre.
 * - `md` : « Champion 2026 », « 2 titres », suivi de « Tenant du titre » le cas échéant
 * - `sm` : version compacte pour les listes et sélecteurs (« 2026 », « ×2 »)
 */
export default function ChampionBadge({
  name,
  titles,
  size = "md",
}: {
  name: string;
  titles?: PlayerTitles;
  size?: "sm" | "md";
}) {
  if (!titles || titles.years.length === 0) return null;

  const { years, defending } = titles;
  const female = isFemale(name);
  const champion = female ? "Championne" : "Champion";
  const tooltip = `${champion} ${years.join(", ")}${defending ? ` • ${female ? "Tenante" : "Tenant"} du titre` : ""}`;

  if (size === "sm") {
    return (
      <span
        title={tooltip}
        className="inline-flex items-center gap-0.5 whitespace-nowrap px-1.5 py-0.5 rounded-full bg-gradient-to-r from-amber-400 to-yellow-400 text-[8px] font-black text-amber-950 leading-none shadow-xs shrink-0"
      >
        <Trophy className="w-2.5 h-2.5" />
        {years.length > 1 ? `×${years.length}` : years[0]}
      </span>
    );
  }

  return (
    <span
      title={tooltip}
      className="inline-flex items-center gap-1.5 whitespace-nowrap px-2.5 py-1 rounded-full bg-gradient-to-r from-amber-400 to-yellow-400 text-[9px] font-black uppercase tracking-wider text-amber-950 shadow-sm shadow-amber-200 shrink-0"
    >
      <Trophy className="w-3 h-3" />
      <span>{years.length > 1 ? `${years.length} titres` : `${champion} ${years[0]}`}</span>
      {defending && (
        <span className="pl-1.5 border-l border-amber-950/20 normal-case tracking-normal font-bold">
          {female ? "Tenante" : "Tenant"} du titre
        </span>
      )}
    </span>
  );
}
