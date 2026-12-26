"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { Check, Zap, History, ChevronRight, ChevronUp, ChevronDown, Lock, Trophy } from "lucide-react";
import { getTeams, formatCountdown, getNextRaceFromList } from "@/lib/f1-data";
import { useCalendar } from "@/hooks/useCalendar";
import { useSeasons } from "@/hooks/useSeasons";
import CalendarManager from "@/components/CalendarManager";
import { FullPageLoader, LoadErrorNotice, NoSeasonNotice } from "@/components/PageState";
import ChampionBadge from "@/components/ChampionBadge";
import { getPlayerTitles, joinNames } from "@/lib/titles";
import { storageService } from "@/lib/storage";
import { DEFAULT_PLAYER, getSeasonPlayers } from "@/lib/players";
import { motion, AnimatePresence } from "framer-motion";

export default function Pronostics() {
  const positions = Array.from({ length: 10 }, (_, i) => i);
  // Les pronostics se font toujours sur la saison courante
  const { seasons, currentSeason, isLoading: seasonsLoading, error: seasonsError, retry: retrySeasons } = useSeasons();
  const year = currentSeason?.year ?? null;
  const titles = year === null ? {} : getPlayerTitles(seasons, year);
  const teams = getTeams(year ?? new Date().getFullYear());
  const players = getSeasonPlayers(year ?? new Date().getFullYear());
  const { calendar, isLoading: calendarLoading, refresh: refreshCalendar } = useCalendar(year);

  const [qualiSelections, setQualiSelections] = useState<string[]>(Array(10).fill(""));
  const [raceSelections, setRaceSelections] = useState<string[]>(Array(10).fill(""));
  
  const [selectedRound, setSelectedRound] = useState<number>(1);
  const [currentPlayer, setCurrentPlayer] = useState<string>(DEFAULT_PLAYER);
  const [predictionHistory, setPredictionHistory] = useState<any[]>([]);
  const [editCount, setEditCount] = useState<number>(0);
  const [showHistory, setShowHistory] = useState(false);
  const [countdown, setCountdown] = useState<string>("");
  const [specialBet, setSpecialBet] = useState<string>("");
  const [isSaving, setIsSaving] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  // Numéro du dernier chargement lancé : la réponse d'un chargement plus ancien est ignorée
  const latestLoad = useRef(0);
  // Le formulaire n'est enregistrable qu'une fois rempli avec le prono du GP et du joueur affichés
  const selectionKey = `${year}-${selectedRound}-${currentPlayer}`;
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const isLoaded = loadedKey === selectionKey;
  const [loadError, setLoadError] = useState<{ key: string; message: string } | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);

  // Derived state for the selected race
  const selectedRace = calendar.find(r => r.round === selectedRound) ?? calendar[0] ?? null;
  // Les qualifications sont verrouillées après leur début
  const isQualiLocked = selectedRace ? new Date() > selectedRace.qualiDate : false;
  // La course et le pari spécial sont verrouillés après le début de la course
  const isRaceLocked = selectedRace ? new Date() > selectedRace.startDate : false;

  // Pré-sélectionner le prochain GP une fois le calendrier chargé
  useEffect(() => {
    if (calendar.length > 0) {
      const nextR = getNextRaceFromList(calendar) ?? calendar[0];
      setSelectedRound(nextR.round);
    }
  }, [calendar]);

  // Update countdown dynamically based on selection
  useEffect(() => {
    if (!selectedRace) return;
    const updateCountdown = () => {
      const now = new Date();
      if (now < selectedRace.qualiDate) {
        setCountdown(formatCountdown(selectedRace.qualiDate));
      } else {
        setCountdown(formatCountdown(selectedRace.startDate));
      }
    };
    updateCountdown();
    const interval = setInterval(updateCountdown, 60000);
    return () => clearInterval(interval);
  }, [selectedRace]);

  useEffect(() => {
    if (year === null) return;
    const load = ++latestLoad.current;
    const loadData = async () => {
      const all = await storageService.getAllPredictions(year);
      if (load !== latestLoad.current) return;
      const saved = all[selectedRound]?.[currentPlayer];
      if (saved) {
        setQualiSelections(saved.qualiPositions);
        setRaceSelections(saved.racePositions);
        setSpecialBet(saved.specialBet);
        setEditCount(saved.editCount || 0);
        setPredictionHistory(saved.history || []);
      } else {
        setQualiSelections(Array(10).fill(""));
        setRaceSelections(Array(10).fill(""));
        setSpecialBet("");
        setEditCount(0);
        setPredictionHistory([]);
      }
      setLoadedKey(selectionKey);
      setLoadError(null);
    };
    loadData().catch((e: Error) => {
      if (load === latestLoad.current) setLoadError({ key: selectionKey, message: e.message });
    });
  }, [year, selectedRound, currentPlayer, selectionKey, loadAttempt]);

  const retryLoad = () => {
    setLoadError(null);
    setLoadedKey(null);
    setLoadAttempt((n) => n + 1);
  };

  const handleQualiChange = (index: number, value: string) => {
    if (isQualiLocked) return;
    const newSelections = [...qualiSelections];
    newSelections[index] = value;
    setQualiSelections(newSelections);
  };

  const handleRaceChange = (index: number, value: string) => {
    if (isRaceLocked) return;
    const newSelections = [...raceSelections];
    newSelections[index] = value;
    setRaceSelections(newSelections);
  };

  const moveQualiPosition = (fromIndex: number, direction: -1 | 1) => {
    if (isQualiLocked) return;
    const toIndex = fromIndex + direction;
    if (toIndex < 0 || toIndex >= 10) return;
    const newSelections = [...qualiSelections];
    const temp = newSelections[fromIndex];
    newSelections[fromIndex] = newSelections[toIndex];
    newSelections[toIndex] = temp;
    setQualiSelections(newSelections);
  };

  const moveRacePosition = (fromIndex: number, direction: -1 | 1) => {
    if (isRaceLocked) return;
    const toIndex = fromIndex + direction;
    if (toIndex < 0 || toIndex >= 10) return;
    const newSelections = [...raceSelections];
    const temp = newSelections[fromIndex];
    newSelections[fromIndex] = newSelections[toIndex];
    newSelections[toIndex] = temp;
    setRaceSelections(newSelections);
  };

  const handleSave = async () => {
    if (isRaceLocked || year === null || !isLoaded) return;
    const load = latestLoad.current;
    setIsSaving(true);
    try {
      await storageService.savePrediction(year, {
        round: selectedRound,
        playerName: currentPlayer,
        qualiPositions: qualiSelections,
        racePositions: raceSelections,
        specialBet: specialBet,
      });
      setShowSuccess(true);
      // Le prono est enregistré : si cette relecture échoue, seul le compteur de modifications n'est pas à jour
      const all = await storageService.getAllPredictions(year).catch(() => null);
      const saved = all?.[selectedRound]?.[currentPlayer];
      // Le joueur ou le GP a pu changer pendant l'enregistrement
      if (saved && load === latestLoad.current) {
        setEditCount(saved.editCount);
        setPredictionHistory(saved.history || []);
      }
      setTimeout(() => setShowSuccess(false), 3000);
    } catch (e) {
      console.error(e);
      alert("Erreur lors de la sauvegarde");
    } finally {
      setIsSaving(false);
    }
  };

  if (seasonsLoading) return <FullPageLoader label="Chargement..." />;
  if (seasonsError && !currentSeason) return <LoadErrorNotice error={seasonsError} onRetry={retrySeasons} />;
  if (!currentSeason || year === null) return <NoSeasonNotice />;

  if (currentSeason.status === "finished") return (
    <div className="max-w-xl mx-auto min-h-[70vh] flex flex-col items-center justify-center text-center gap-5 px-6">
      <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-400 to-yellow-500 flex items-center justify-center shadow-lg shadow-amber-200">
        <Trophy className="w-8 h-8 text-white" />
      </div>
      <div className="space-y-2">
        <h1 className="text-3xl font-black uppercase tracking-tighter text-slate-900">Saison {year} terminée</h1>
        <p className="text-sm text-slate-500">
          {currentSeason.champions.length > 0 ? <>Bravo à <strong className="text-slate-900">{joinNames(currentSeason.champions)}</strong> ! </> : null}
          Les pronostics rouvriront avec la saison {year + 1}.
        </p>
      </div>
      <Link
        href="/"
        className="h-12 px-8 rounded-xl bg-[#2b62e3] text-white text-[11px] font-black uppercase tracking-widest flex items-center hover:bg-[#1d4ed8] transition-colors"
      >
        Voir les résultats {year}
      </Link>
    </div>
  );

  if (calendarLoading) return <FullPageLoader label="Chargement..." />;
  if (loadError?.key === selectionKey) return <LoadErrorNotice error={loadError.message} onRetry={retryLoad} />;
  if (loadedKey === null) return <FullPageLoader label="Chargement..." />;

  if (!selectedRace) return (
    <div className="max-w-xl mx-auto min-h-[70vh] flex flex-col items-center justify-center text-center gap-3 px-6">
      <h1 className="text-3xl font-black uppercase tracking-tighter text-slate-900">Saison {year}</h1>
      <p className="text-sm text-slate-500">
        Le calendrier {year} n&apos;est pas encore renseigné. Les pronostics ouvriront dès que les Grands Prix seront ajoutés.
      </p>
    </div>
  );

  return (
    <div className="max-w-5xl mx-auto p-4 sm:p-8 space-y-10 pb-24 text-slate-900 bg-white min-h-screen">
      {/* HEADER SOFT FLAT */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-8 border-b border-slate-100 pb-8">
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-1 bg-[#2b62e3]" />
            <span className="text-[10px] font-black uppercase tracking-[0.4em] text-[#2b62e3]/60">Pronostics</span>
          </div>
          <h1 className="text-4xl font-black uppercase tracking-tighter text-slate-900 leading-none">
            {selectedRace.name}
          </h1>
          <div className="flex flex-wrap gap-2 pt-2">
            <div className="px-3 py-1 bg-slate-50 text-slate-500 text-[10px] font-black uppercase tracking-widest border border-slate-200 rounded-md">
              Round {selectedRace.round}
            </div>
            <div className="px-3 py-1 bg-[#2b62e3] text-white text-[10px] font-black uppercase tracking-widest rounded-md shadow-lg shadow-blue-100">
              F1 {year}
            </div>
          </div>
        </div>

        <div className="space-y-4 min-w-[240px]">
          <div className="flex gap-1 p-1 bg-slate-50 border border-slate-100 rounded-xl">
            {players.map(player => (
              <button
                key={player}
                onClick={() => setCurrentPlayer(player)}
                className={`flex-1 h-10 inline-flex items-center justify-center gap-1.5 text-[10px] font-black uppercase tracking-widest rounded-lg transition-all ${
                  currentPlayer === player 
                    ? 'bg-white text-slate-900 shadow-sm border border-slate-200' 
                    : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                {player}
                <ChampionBadge name={player} titles={titles[player]} size="sm" />
              </button>
            ))}
          </div>
          
          <div className="flex gap-3">
            <div className="relative flex-1">
              <select 
                value={selectedRound}
                onChange={(e) => setSelectedRound(parseInt(e.target.value))}
                className="w-full h-12 bg-white border border-slate-200 rounded-xl pl-4 pr-10 text-xs font-black uppercase tracking-wider sm:tracking-widest text-slate-900 outline-none appearance-none focus:border-slate-400 transition-colors"
              >
                {calendar.map(r => (
                  <option key={r.round} value={r.round}>
                    R{r.round} • {r.name}
                  </option>
                ))}
              </select>
              <ChevronRight className="w-4 h-4 text-slate-400 absolute right-4 top-1/2 -translate-y-1/2 rotate-90 pointer-events-none" />
            </div>
            <CalendarManager season={year} onSaved={refreshCalendar} />
          </div>
        </div>
      </header>

      {/* COUNTDOWN SECTION - DYNAMIC & LOCKING */}
      <div className={`border rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6 sm:gap-8 shadow-xl transition-all ${
        isRaceLocked 
          ? 'bg-rose-50 border-rose-100 shadow-rose-50' 
          : isQualiLocked 
            ? 'bg-gradient-to-r from-amber-500 to-amber-600 border-amber-400/20 text-white shadow-amber-100' 
            : 'bg-[#2b62e3] border-blue-400/20 shadow-blue-100'
      }`}>
        <div className="flex items-center gap-6">
          <div className={`w-14 h-14 rounded-xl flex items-center justify-center border ${
            isRaceLocked 
              ? 'bg-rose-100 border-rose-200' 
              : isQualiLocked 
                ? 'bg-white/10 border-white/20' 
                : 'bg-white/10 border-white/20'
          }`}>
            {isRaceLocked ? <Lock className="w-7 h-7 text-rose-500" /> : <Zap className="w-7 h-7 text-white" />}
          </div>
          <div>
            <div className={`text-[9px] font-black uppercase tracking-[0.3em] mb-1 ${
              isRaceLocked 
                ? 'text-rose-400' 
                : isQualiLocked 
                  ? 'text-amber-200' 
                  : 'text-white/60'
            }`}>
              {isRaceLocked 
                ? "Paris Clos" 
                : isQualiLocked 
                  ? "Clôture Pronos Course" 
                  : "Clôture Pronos Qualifs"}
            </div>
            <div className={`text-2xl font-black tracking-tight tabular-nums ${
              isRaceLocked 
                ? 'text-rose-600' 
                : 'text-white'
            }`}>
              {isRaceLocked ? "Course commencée" : countdown}
            </div>
          </div>
        </div>
        
        <div className="flex items-center gap-6">
          {editCount > 0 && (
            <button 
              onClick={() => setShowHistory(!showHistory)}
              className="flex items-center gap-2 px-4 py-2 text-slate-400 hover:text-slate-900 transition-colors"
            >
              <History className="w-4 h-4" />
              <span className="text-[10px] font-black uppercase tracking-widest">{editCount} modif{editCount > 1 ? 's' : ''}</span>
            </button>
          )}
          <div className={`px-4 py-2 text-[10px] font-black uppercase tracking-widest rounded-lg border ${
            isRaceLocked 
              ? 'bg-rose-100 text-rose-600 border-rose-200' 
              : isQualiLocked 
                ? 'bg-amber-100 text-amber-700 border-amber-200' 
                : 'bg-emerald-50 text-emerald-600 border-emerald-100'
          }`}>
            {isRaceLocked 
              ? "Fermé" 
              : isQualiLocked 
                ? "Course Seule" 
                : "Ouvert"}
          </div>
        </div>
      </div>

      <AnimatePresence>
        {showHistory && (
          <motion.section 
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="p-6 bg-slate-50 border border-slate-200 rounded-2xl space-y-4">
              <h2 className="text-[10px] font-black uppercase tracking-widest text-slate-800 flex items-center gap-2">
                <History className="w-3.5 h-3.5" /> Historique
              </h2>
              <div className="grid gap-2 max-h-60 overflow-y-auto pr-2 scrollbar-hide">
                {[...predictionHistory].reverse().map((h, i) => (
                  <div key={i} className="text-[10px] p-3 bg-white border border-slate-100 rounded-xl flex justify-between items-center shadow-sm">
                    <span className="font-bold text-slate-400">#{h.editCount} - {h.changes}</span>
                    <span className="text-slate-400 italic">{new Date(h.timestamp).toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                ))}
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
        {/* QUALIFICATIONS */}
        <section className={`bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm transition-opacity ${isQualiLocked ? 'opacity-70' : 'opacity-100'}`}>
          <div className="bg-slate-50/50 border-b border-slate-100 px-4 sm:px-6 py-4 flex items-center justify-between">
            <h2 className="text-[11px] font-black uppercase tracking-[0.2em] text-slate-900">Qualifs</h2>
            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Top 10</span>
          </div>
          <div className="p-3 sm:p-6 space-y-3">
            {positions.map((index) => (
              <div key={`quali-${index}`} className="flex items-center gap-1.5 sm:gap-2.5 relative">
                <div className="w-7 h-7 flex items-center justify-center text-[10px] font-black text-slate-400 border border-slate-100 rounded-md bg-slate-50 shrink-0">
                  {index + 1}
                </div>
                {/* Swap controls */}
                <div className="flex sm:flex-col sm:gap-0.5 shrink-0">
                  <button
                    type="button"
                    disabled={index === 0 || isQualiLocked}
                    onClick={() => moveQualiPosition(index, -1)}
                    className="w-9 h-11 sm:w-5 sm:h-3.5 flex items-center justify-center rounded text-slate-400 hover:text-slate-800 hover:bg-slate-100 disabled:opacity-20 disabled:pointer-events-none transition-colors"
                    title="Monter d'une place"
                  >
                    <ChevronUp className="w-5 h-5 sm:w-3.5 sm:h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={index === 9 || isQualiLocked}
                    onClick={() => moveQualiPosition(index, 1)}
                    className="w-9 h-11 sm:w-5 sm:h-3.5 flex items-center justify-center rounded text-slate-400 hover:text-slate-800 hover:bg-slate-100 disabled:opacity-20 disabled:pointer-events-none transition-colors"
                    title="Descendre d'une place"
                  >
                    <ChevronDown className="w-5 h-5 sm:w-3.5 sm:h-3.5" />
                  </button>
                </div>
                <div className="flex-1 relative">
                  <select 
                    value={qualiSelections[index]}
                    disabled={isQualiLocked}
                    onChange={(e) => handleQualiChange(index, e.target.value)}
                    className={`w-full bg-white border border-slate-200 h-11 pl-3 sm:pl-4 pr-10 text-xs font-bold text-slate-700 rounded-xl outline-none appearance-none transition-all ${isQualiLocked ? 'cursor-not-allowed bg-slate-50' : 'focus:border-slate-400 cursor-pointer'}`}
                  >
                    <option value="">Pilote...</option>
                    {teams.map((team) => (
                      <optgroup key={team.name} label={team.name} className="text-[10px] font-black uppercase tracking-widest">
                        {team.drivers.map(driver => (
                          <option key={driver} value={driver} disabled={qualiSelections.includes(driver) && qualiSelections[index] !== driver}>
                            {driver}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                  {qualiSelections[index] && !isQualiLocked && (
                    <button 
                      onClick={() => handleQualiChange(index, "")}
                      className="absolute right-1 sm:right-3 top-1/2 -translate-y-1/2 w-9 h-9 sm:w-6 sm:h-6 flex items-center justify-center text-slate-300 hover:text-red-500 transition-colors text-lg"
                    >
                      ×
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* COURSE */}
        <section className={`bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm transition-opacity ${isRaceLocked ? 'opacity-70' : 'opacity-100'}`}>
          <div className="bg-slate-50/50 border-b border-slate-100 px-4 sm:px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h2 className="text-[11px] font-black uppercase tracking-[0.2em] text-slate-900">Course</h2>
              <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Top 10</span>
            </div>
            {!isRaceLocked && (
              <button
                type="button"
                onClick={() => setRaceSelections([...qualiSelections])}
                className="text-[9px] font-black uppercase tracking-wider text-[#2b62e3] hover:text-[#1d4ed8] hover:underline transition-colors"
                title="Copier la grille des qualifications vers la course"
              >
                Dupliquer Qualifs ↷
              </button>
            )}
          </div>
          <div className="p-3 sm:p-6 space-y-3">
            {positions.map((index) => (
              <div key={`race-${index}`} className="flex items-center gap-1.5 sm:gap-2.5 relative">
                <div className="w-7 h-7 flex items-center justify-center text-[10px] font-black text-slate-400 border border-slate-100 rounded-md bg-slate-50 shrink-0">
                  {index + 1}
                </div>
                {/* Swap controls */}
                <div className="flex sm:flex-col sm:gap-0.5 shrink-0">
                  <button
                    type="button"
                    disabled={index === 0 || isRaceLocked}
                    onClick={() => moveRacePosition(index, -1)}
                    className="w-9 h-11 sm:w-5 sm:h-3.5 flex items-center justify-center rounded text-slate-400 hover:text-slate-800 hover:bg-slate-100 disabled:opacity-20 disabled:pointer-events-none transition-colors"
                    title="Monter d'une place"
                  >
                    <ChevronUp className="w-5 h-5 sm:w-3.5 sm:h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={index === 9 || isRaceLocked}
                    onClick={() => moveRacePosition(index, 1)}
                    className="w-9 h-11 sm:w-5 sm:h-3.5 flex items-center justify-center rounded text-slate-400 hover:text-slate-800 hover:bg-slate-100 disabled:opacity-20 disabled:pointer-events-none transition-colors"
                    title="Descendre d'une place"
                  >
                    <ChevronDown className="w-5 h-5 sm:w-3.5 sm:h-3.5" />
                  </button>
                </div>
                <div className="flex-1 relative">
                  <select 
                    value={raceSelections[index]}
                    disabled={isRaceLocked}
                    onChange={(e) => handleRaceChange(index, e.target.value)}
                    className={`w-full bg-white border border-slate-200 h-11 pl-3 sm:pl-4 pr-10 text-xs font-bold text-slate-700 rounded-xl outline-none appearance-none transition-all ${isRaceLocked ? 'cursor-not-allowed bg-slate-50' : 'focus:border-slate-400 cursor-pointer'}`}
                  >
                    <option value="">Pilote...</option>
                    {teams.map((team) => (
                      <optgroup key={team.name} label={team.name} className="text-[10px] font-black uppercase tracking-widest">
                        {team.drivers.map(driver => (
                          <option key={driver} value={driver} disabled={raceSelections.includes(driver) && raceSelections[index] !== driver}>
                            {driver}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                  {raceSelections[index] && !isRaceLocked && (
                    <button 
                      onClick={() => handleRaceChange(index, "")}
                      className="absolute right-1 sm:right-3 top-1/2 -translate-y-1/2 w-9 h-9 sm:w-6 sm:h-6 flex items-center justify-center text-slate-300 hover:text-red-500 transition-colors text-lg"
                    >
                      ×
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* SPECIAL BET */}
      <section className={`bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm transition-opacity ${isRaceLocked ? 'opacity-70' : 'opacity-100'}`}>
        <div className="bg-slate-50/50 border-b border-slate-100 px-6 py-4">
          <h2 className="text-[11px] font-black uppercase tracking-[0.2em] text-slate-900">Pari Spécial</h2>
        </div>
        <div className="p-4 sm:p-8 space-y-4">
          <textarea 
            value={specialBet}
            disabled={isRaceLocked}
            onChange={(e) => setSpecialBet(e.target.value)}
            className={`w-full bg-slate-50 border border-slate-100 rounded-2xl p-4 sm:p-6 min-h-[140px] text-xs font-bold text-slate-600 outline-none resize-none transition-all placeholder:text-slate-300 ${isRaceLocked ? 'cursor-not-allowed' : 'focus:bg-white focus:border-slate-300'}`}
            placeholder="Intuition, abandon, pluie..."
          />
        </div>
      </section>

      {/* FOOTER */}
      {!isRaceLocked && (
        <footer className="flex flex-col sm:flex-row items-center justify-between gap-8 pt-8 border-t border-slate-100">
          <div className="flex items-center gap-4">
            {showSuccess && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex items-center gap-2 text-emerald-600 font-black text-[10px] uppercase tracking-widest">
                <Check className="w-4 h-4" /> Enregistré
              </motion.div>
            )}
          </div>
          
          <button 
            type="button" 
            onClick={handleSave}
            disabled={isSaving || !isLoaded}
            className="w-full sm:w-auto px-12 h-14 text-xs font-black uppercase tracking-[0.2em] text-white rounded-xl transition-all disabled:opacity-50 bg-[#2b62e3] hover:bg-[#1d4ed8] shadow-lg shadow-blue-200"
          >
            {isSaving ? "Envoi..." : "Sauvegarder"}
          </button>
        </footer>
      )}

      {isRaceLocked && (
        <div className="pt-8 border-t border-slate-100 text-center">
          <p className="text-[10px] font-black uppercase tracking-widest text-rose-400">
            Ce Grand Prix est déjà en cours ou terminé. Les pronostics ne peuvent plus être modifiés.
          </p>
        </div>
      )}
    </div>
  );
}
