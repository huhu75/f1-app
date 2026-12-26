"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Lock } from "lucide-react";
import { useSeasons } from "@/hooks/useSeasons";
import { useCalendar } from "@/hooks/useCalendar";
import { storageService } from "@/lib/storage";
import type { PredictionsByRound, ResultsByRound } from "@/lib/scoring";
import { computeSeasonWrapped } from "@/lib/wrapped";
import { getSeasonPlayers, playerSlug } from "@/lib/players";
import StoryPlayer from "@/components/wrapped/StoryPlayer";
import { buildStories } from "@/components/wrapped/slides";
import { FullPageLoader, LoadErrorNotice } from "@/components/PageState";
import { wrappedSeenKey } from "@/components/wrapped/WrappedAutoOpen";

export default function WrappedPage() {
  return (
    <Suspense fallback={<FullPageLoader label="Chauffage des pneus..." />}>
      <Wrapped />
    </Suspense>
  );
}

/**
 * Wrapped d'un joueur pour une saison. Disponible une fois la saison clôturée ;
 * `?apercu=1` permet de le voir avant, avec les chiffres provisoires.
 */
function Wrapped() {
  const params = useParams<{ year: string; player: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const year = Number(params.year);
  const preview = searchParams.get("apercu") === "1";
  const players = useMemo(() => getSeasonPlayers(year), [year]);
  const name = players.find((p) => playerSlug(p) === params.player) ?? null;

  const { seasons, currentSeason, isLoading: seasonsLoading, error: seasonsError, retry: retrySeasons } = useSeasons();
  const season = seasons.find((s) => s.year === year) ?? null;
  const { calendar, isLoading: calendarLoading } = useCalendar(season ? year : null);
  const [data, setData] = useState<{ predictions: PredictionsByRound; results: ResultsByRound } | null>(null);
  const [dataError, setDataError] = useState<string | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [replay, setReplay] = useState(0);

  useEffect(() => {
    if (!season) return;
    Promise.all([storageService.getAllPredictions(year), storageService.getRaceResults(year)])
      .then(([predictions, results]) => setData({ predictions, results }))
      .catch((e: Error) => setDataError(e.message));
  }, [season, year, loadAttempt]);

  const retryData = () => {
    setDataError(null);
    setLoadAttempt((n) => n + 1);
  };

  useEffect(() => {
    if (season?.status === "finished") localStorage.setItem(wrappedSeenKey(year), "1");
  }, [season, year]);

  const wrapped = useMemo(
    () => (data && calendar.length ? computeSeasonWrapped(data.predictions, data.results, calendar, players) : null),
    [data, calendar, players]
  );

  const close = () => router.push(currentSeason && year !== currentSeason.year ? `/?saison=${year}` : "/");

  if (dataError) return <LoadErrorNotice error={dataError} onRetry={retryData} />;

  if (seasonsLoading || (season && (calendarLoading || !data))) return <FullPageLoader label="Chauffage des pneus..." />;

  if (seasonsError && !seasons.length) return <LoadErrorNotice error={seasonsError} onRetry={retrySeasons} />;

  if (!season || !name) {
    return (
      <Notice title="Wrapped introuvable" text="Cette saison ou ce joueur n'existe pas." />
    );
  }

  if (season.status !== "finished" && !preview) {
    return (
      <Notice
        title={`Wrapped ${year} : bientôt`}
        text={`Le Wrapped sera disponible dès la clôture de la saison ${year}, avec les chiffres définitifs.`}
      />
    );
  }

  const w = wrapped?.players[name];
  if (!wrapped || !w) return <Notice title="Pas encore de données" text={`Aucun résultat n'est saisi pour la saison ${year}.`} />;

  const stories = buildStories(w, wrapped.group, {
    year,
    isChampion: season.status === "finished",
    players,
    playerSlug,
    query: preview ? "?apercu=1" : "",
    onReplay: () => setReplay((r) => r + 1),
    onClose: close,
  });

  return (
    <StoryPlayer
      key={`${name}-${replay}`}
      stories={stories}
      title={`Wrapped ${year}`}
      badge={season.status !== "finished" ? "Aperçu · provisoire" : undefined}
      onClose={close}
    />
  );
}

function Notice({ title, text }: { title: string; text: string }) {
  return (
    <div className="max-w-xl mx-auto min-h-[70vh] flex flex-col items-center justify-center text-center gap-4 px-6">
      <Lock className="w-10 h-10 text-slate-300" />
      <h1 className="text-3xl font-black uppercase tracking-tighter text-slate-900">{title}</h1>
      <p className="text-sm text-slate-500">{text}</p>
      <Link href="/" className="h-12 px-8 rounded-xl bg-[#2b62e3] text-white text-[11px] font-black uppercase tracking-widest flex items-center hover:bg-[#1d4ed8] transition-colors">
        Retour aux résultats
      </Link>
    </div>
  );
}
