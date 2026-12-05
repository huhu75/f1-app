import { Loader2, Database } from "lucide-react";

export function FullPageLoader({ label = "Initialisation..." }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen gap-4">
      <Loader2 className="w-10 h-10 text-slate-200 animate-spin" />
      <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{label}</p>
    </div>
  );
}

/** Affiché quand la table `seasons` est vide ou absente (migration non appliquée). */
export function NoSeasonNotice() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 text-center px-6">
      <Database className="w-10 h-10 text-slate-300" />
      <p className="text-sm font-black uppercase tracking-tight text-slate-900">Aucune saison trouvée</p>
      <p className="text-xs text-slate-500 max-w-sm">
        La table <code>seasons</code> est vide ou absente. Lancez la migration
        <code> migrations/2026-12-05-saisons.sql</code> dans le SQL Editor de Supabase.
      </p>
    </div>
  );
}
