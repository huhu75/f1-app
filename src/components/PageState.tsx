import { Loader2, Database, WifiOff, RotateCw } from "lucide-react";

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

/**
 * Affiché quand la base n'a pas pu être lue : réseau coupé, requête vers
 * Supabase bloquée par un bloqueur de pubs ou une protection anti-pistage…
 */
export function LoadErrorNotice({ error, onRetry }: { error: string; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 text-center px-6">
      <WifiOff className="w-10 h-10 text-slate-300" />
      <p className="text-sm font-black uppercase tracking-tight text-slate-900">Connexion impossible</p>
      <p className="text-xs text-slate-500 max-w-sm">
        Les données n&apos;ont pas pu être chargées. Vérifiez votre connexion, ou désactivez le bloqueur
        de pubs ou la protection anti-pistage du navigateur pour ce site, puis réessayez.
      </p>
      <p className="text-[10px] font-mono text-slate-400 max-w-sm break-words">{error}</p>
      <button
        onClick={onRetry}
        className="h-11 px-6 rounded-xl bg-[#2b62e3] text-white text-[11px] font-black uppercase tracking-widest flex items-center gap-2 hover:bg-[#1d4ed8] transition-colors"
      >
        <RotateCw className="w-4 h-4" /> Réessayer
      </button>
    </div>
  );
}
