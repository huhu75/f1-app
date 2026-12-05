"use client";

/**
 * Les slides du Wrapped. `buildStories` assemble le parcours d'un joueur à partir
 * des stats calculées dans lib/wrapped.ts : une slide sans données est sautée.
 */

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { toPng } from "html-to-image";
import { Crown, Heart, RotateCcw, Share2, Trophy, X } from "lucide-react";
import { getTeams } from "@/lib/f1-data";
import { getPlayerColor, isFemale } from "@/lib/players";
import type { CrownCategory, GroupWrapped, PlayerWrapped } from "@/lib/wrapped";
import type { Story } from "./StoryPlayer";
import { burstConfetti, Checker, CountUp, EASE_OUT, ENTER, g, Kicker, lastName, readableOn, Rise, SPRING, Words } from "./kit";

export interface WrappedContext {
  year: number;
  isChampion: boolean;
  players: string[];
  playerSlug: (name: string) => string;
  /** Paramètres d'URL à conserver dans les liens (ex. « ?apercu=1 »). */
  query: string;
  onReplay: () => void;
  onClose: () => void;
}

// ─── Mise en page ─────────────────────────────────────────────────────────────

function Body({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={`absolute inset-0 flex flex-col px-7 pt-24 pb-10 ${className ?? ""}`}>{children}</div>;
}

const Big = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div className={`font-black tracking-tighter leading-[0.9] ${className ?? "text-[72px]"}`}>{children}</div>
);

const sessionLabel = (session: "qualifs" | "course") => (session === "qualifs" ? "Qualifs" : "Course");

const positionLabel = (session: "qualifs" | "course", position: number) =>
  position === 1 ? (session === "qualifs" ? "en pole" : "vainqueur") : `P${position}`;

const plural = (n: number, word: string, pluralWord = `${word}s`) => (Math.abs(n) > 1 ? pluralWord : word);

const crownLabel = (cat: CrownCategory, female: boolean) =>
  ({
    quali: g(female, "L'Expert des Qualifs", "L'Experte des Qualifs"),
    race: g(female, "Le Maître de la Course", "La Maîtresse de la Course"),
    bets: g(female, "Le Roi des Paris", "La Reine des Paris"),
  })[cat];

const crownCategoryName: Record<CrownCategory, string> = { quali: "Qualifs", race: "Course", bets: "Paris" };

/** Choix stable dans une liste (même joueur, même phrase à chaque visionnage). */
const pick = <T,>(items: T[], seed: string) =>
  items[[...seed].reduce((s, c) => s + c.charCodeAt(0), 0) % items.length];

// ─── 1. Intro ─────────────────────────────────────────────────────────────────

function IntroSlide({ w, year }: { w: PlayerWrapped; year: number }) {
  return (
    <Body>
      <Kicker className="opacity-80">{w.name} · saison {year}</Kicker>
      <div className="mt-auto mb-8">
        <Rise delay={ENTER} y={0}>
          <motion.div initial={{ scale: 0.6 }} animate={{ scale: 1 }} transition={{ ...SPRING, delay: ENTER }}>
            <Big className="text-[120px]">
              <CountUp to={w.intro.gpCount} />
            </Big>
          </motion.div>
        </Rise>
        <Rise delay={ENTER + 0.4}>
          <div className="text-2xl font-black uppercase tracking-tight mt-2 mb-5">Grands Prix</div>
        </Rise>
        <Words
          className="text-xl font-bold leading-snug"
          delay={ENTER + 1}
          text={`${w.intro.driversPlaced} pilotes placés. Voyons ce que ça a donné.`}
        />
      </div>
      <Checker className="-mx-7 -mb-10" delay={ENTER + 0.2} />
    </Body>
  );
}

// ─── 2. Week-end de rêve ──────────────────────────────────────────────────────

function DreamSlide({ w }: { w: PlayerWrapped }) {
  const d = w.dreamWeekend!;
  const max = Math.max(...d.scores.map((s) => s.points), 1);
  const bestIdx = d.scores.findIndex((s) => s.gp === d.gp && s.points === d.points);
  const barsEnd = ENTER + d.scores.length * 0.05;
  return (
    <Body>
      <Kicker className="text-indigo-200">Ton week-end de rêve</Kicker>
      <div className="flex items-end gap-1 h-40 mt-10">
        {d.scores.map((s, i) => (
          <motion.div
            key={i}
            className="flex-1 rounded-t-md origin-bottom"
            style={{ height: `${Math.max(6, (s.points / max) * 100)}%`, backgroundColor: i === bestIdx ? "#FAC775" : "rgba(255,255,255,0.28)" }}
            initial={{ scaleY: 0 }}
            animate={i === bestIdx ? { scaleY: [0, 1, 1.12, 1] } : { scaleY: 1 }}
            transition={
              i === bestIdx
                ? { duration: 1.2, delay: ENTER + i * 0.05, times: [0, 0.35, 0.7, 1] }
                : { ...SPRING, delay: ENTER + i * 0.05 }
            }
          />
        ))}
      </div>
      <div className="mt-auto">
        <Rise delay={barsEnd + 0.2}>
          <div className="text-lg font-bold text-indigo-200">{d.gp}</div>
        </Rise>
        <Rise delay={barsEnd + 0.4}>
          <Big className="text-[96px] text-[#FAC775]">
            <CountUp to={d.points} delay={barsEnd + 0.4} duration={0.9} />
            <span className="text-3xl tracking-normal ml-2">pts</span>
          </Big>
        </Rise>
        <Words
          className="block text-lg font-bold leading-snug mt-4"
          delay={barsEnd + 1}
          text={`Le groupe a fait ${String(d.groupAverage).replace(".", ",")} pts en moyenne ce jour-là.`}
        />
        {d.soloBestCount > 0 && (
          <Rise delay={barsEnd + 1.8}>
            <p className="text-base text-indigo-200 mt-3">
              Et {d.soloBestCount} GP où tu as fait mieux que tout le monde.
            </p>
          </Rise>
        )}
      </div>
    </Body>
  );
}

// ─── 3. Coup de génie ─────────────────────────────────────────────────────────

function GeniusSlide({ w, year }: { w: PlayerWrapped; year: number }) {
  const genius = w.genius!;
  const reel = useMemo(() => {
    const others = getTeams(year).flatMap((t) => t.drivers).filter((d) => d !== genius.driver);
    const shuffled = [...others].sort((a, b) => (a.length * 7 + a.charCodeAt(1)) % 11 - (b.length * 7 + b.charCodeAt(1)) % 11);
    return [...shuffled.slice(0, 14), genius.driver];
  }, [year, genius.driver]);
  const ITEM = 88;
  const spinEnd = ENTER + 2.4;
  return (
    <Body>
      <Kicker className="text-indigo-200">Ton coup de génie</Kicker>
      <Rise delay={ENTER}>
        <div className="text-lg font-bold text-indigo-200 mt-2">
          {genius.gp} · {sessionLabel(genius.session)} · {positionLabel(genius.session, genius.position)}
        </div>
      </Rise>
      <div className="my-auto">
        <motion.div
          className="relative overflow-hidden rounded-2xl bg-[#3C3489]"
          style={{ height: ITEM }}
          animate={{ scale: [1, 1, 1.08, 1] }}
          transition={{ duration: 0.6, delay: spinEnd, times: [0, 0.01, 0.5, 1] }}
        >
          <motion.div
            className="absolute inset-x-0 top-0"
            initial={{ y: 0 }}
            animate={{ y: -(reel.length - 1) * ITEM }}
            transition={{ duration: 2.4, delay: ENTER, ease: [0.15, 0.7, 0.2, 1.03] }}
          >
            {reel.map((d, i) => (
              <div key={`${d}-${i}`} className="flex items-center justify-center text-4xl font-black tracking-tight" style={{ height: ITEM }}>
                {lastName(d)}
              </div>
            ))}
          </motion.div>
        </motion.div>
      </div>
      <Words className="block text-xl font-bold leading-snug" delay={spinEnd + 0.3} text="Pile à la bonne place. Personne d'autre ne l'avait vu." />
      <div className="flex gap-2 mt-5">
        {genius.others.map((o, i) => (
          <motion.div
            key={o.name}
            className="flex-1 rounded-xl bg-[#3C3489] px-3 py-3"
            initial={{ opacity: 0, y: -30, rotate: -4 }}
            animate={{ opacity: 1, y: 0, rotate: 0 }}
            transition={{ ...SPRING, delay: spinEnd + 1 + i * 0.15 }}
          >
            <div className="text-xs text-indigo-200">{o.name}</div>
            <div className="text-lg font-black">{o.label}</div>
          </motion.div>
        ))}
      </div>
    </Body>
  );
}

// ─── 4. Seul contre tous ──────────────────────────────────────────────────────

function SoloSlide({ w }: { w: PlayerWrapped }) {
  const s = w.soloFinds;
  const items = s.solo.slice(0, 3);
  return (
    <Body>
      <Kicker>Seul{g(isFemale(w.name), "", "e")} contre tous</Kicker>
      {items.length > 0 ? (
        <>
          <div className="mt-8">
            <Big className="text-[110px]">
              <CountUp to={s.solo.length} duration={0.8} />
            </Big>
            <Words
              className="block text-xl font-bold leading-snug mt-2"
              delay={ENTER + 0.5}
              text={`fois, tu étais ${g(isFemale(w.name), "le seul", "la seule")} à trouver.`}
            />
          </div>
          <div className="mt-auto space-y-2" style={{ perspective: 800 }}>
            {items.map((it, i) => (
              <motion.div
                key={`${it.gp}-${it.kind}`}
                className="rounded-2xl bg-white/70 px-4 py-3 flex items-center justify-between"
                initial={{ rotateX: -90, opacity: 0 }}
                animate={{ rotateX: 0, opacity: 1 }}
                transition={{ ...SPRING, delay: ENTER + 1.3 + i * 0.35 }}
              >
                <div>
                  <div className="text-[10px] font-black uppercase tracking-widest opacity-60">
                    {it.kind === "victoire" ? "Vainqueur" : "Pole"} · {it.gp}
                  </div>
                  <div className="text-xl font-black">{lastName(it.driver)}</div>
                </div>
                <Trophy className="w-5 h-5 opacity-60" />
              </motion.div>
            ))}
          </div>
        </>
      ) : (
        <div className="mt-auto">
          <Big className="text-[110px]">
            <CountUp to={s.exactCount} />
          </Big>
          <Words className="block text-xl font-bold mt-2" delay={ENTER + 0.6} text="placements exacts sur la saison." />
        </div>
      )}
      <Rise delay={ENTER + 2.4}>
        <p className="text-sm font-bold opacity-70 mt-5">
          {s.exactCount} placements exacts au total, dont {s.winnersFound} {plural(s.winnersFound, "vainqueur")} et {s.polesFound}{" "}
          {plural(s.polesFound, "pole")}.
        </p>
      </Rise>
    </Body>
  );
}

// ─── 5. Si près… ──────────────────────────────────────────────────────────────

function NearMissSlide({ w }: { w: PlayerWrapped }) {
  return (
    <Body>
      <Kicker className="text-[#993C1D]">Si près…</Kicker>
      <div className="flex gap-2 mt-12 relative">
        {["P3", "P4", "P5"].map((p, i) => (
          <div
            key={p}
            className={`flex-1 h-16 rounded-xl border-2 border-dashed flex items-end justify-center pb-1 text-xs font-black ${
              i === 1 ? "border-[#D85A30] text-[#D85A30]" : "border-[#F0997B] text-[#F0997B]"
            }`}
          >
            {p}
          </div>
        ))}
        <motion.div
          className="absolute top-2 h-10 rounded-lg bg-[#D85A30] text-white flex items-center justify-center text-sm font-black"
          style={{ width: "calc((100% - 16px) / 3 - 12px)" }}
          initial={{ left: "-40%" }}
          animate={{ left: ["-40%", "calc(66.6% + 6px)", "calc(66.6% + 6px)"], x: [0, 0, 0, -6, 6, -4, 4, 0] }}
          transition={{
            left: { duration: 1.1, delay: ENTER, ease: EASE_OUT },
            x: { duration: 0.5, delay: ENTER + 1.1 },
          }}
        >
          Ton pilote
        </motion.div>
      </div>
      <div className="mt-auto">
        <Big className="text-[110px] text-[#D85A30]">
          <CountUp to={w.nearMiss.count} delay={ENTER + 1.5} />
        </Big>
        <Words className="block text-xl font-bold leading-snug mt-2" delay={ENTER + 2} text="fois, tu étais à une place près." />
        <Rise delay={ENTER + 2.8}>
          <p className="text-base text-[#712B13] mt-3">
            {w.nearMiss.share} % de tes pronos. Le point t&apos;a filé entre les doigts.
          </p>
        </Rise>
      </div>
    </Body>
  );
}

// ─── 6. Plus gros fail ────────────────────────────────────────────────────────

function FailSlide({ w }: { w: PlayerWrapped }) {
  const f = w.fail!;
  const tagline =
    w.blindSpot && w.blindSpot.bias > 0 && w.blindSpot.driver === f.driver
      ? "L'amour rend aveugle."
      : pick(["Ça arrive aux meilleurs.", "On n'en parlera plus jamais.", "La F1, ce n'est pas une science exacte."], w.name + f.gp);
  return (
    <motion.div
      className="absolute inset-0"
      animate={{ x: [0, 0, -10, 10, -8, 8, -4, 0] }}
      transition={{ duration: 0.6, delay: ENTER + 2, times: [0, 0.01, 0.2, 0.35, 0.5, 0.65, 0.8, 1] }}
    >
      <Body>
        <Kicker className="text-white/80">Ton plus gros fail</Kicker>
        <div className="mt-auto">
          <Rise delay={ENTER}>
            <div className="text-lg font-bold text-white/80">
              {f.gp} · {sessionLabel(f.session)}
            </div>
          </Rise>
          <Rise delay={ENTER + 0.3}>
            <Big className="text-[64px] mt-1">{lastName(f.driver)}</Big>
          </Rise>
          <Words
            className="block text-lg font-bold text-white/85 mt-2"
            delay={ENTER + 0.7}
            text={`mis ${positionLabel(f.session, f.position)} par tes soins.`}
          />
          <div className="flex items-center gap-3 mt-8">
            <motion.div
              className="rounded-xl bg-white text-[#993C1D] px-4 py-2 text-xl font-black"
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ ...SPRING, delay: ENTER + 1.2 }}
            >
              P{f.position}
            </motion.div>
            <motion.div
              className="h-[3px] bg-white rounded-full origin-left"
              style={{ width: 48 }}
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.4, delay: ENTER + 1.5 }}
            />
            <motion.div
              className="rounded-xl border-2 border-dashed border-white px-4 py-2 text-xl font-black"
              initial={{ opacity: 0, scale: 1.6 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ ...SPRING, delay: ENTER + 1.9 }}
            >
              {f.actual === null ? "hors top 10" : `P${f.actual}`}
            </motion.div>
          </div>
          <Rise delay={ENTER + 2.8}>
            <p className="text-lg font-bold mt-6">{tagline}</p>
          </Rise>
        </div>
      </Body>
    </motion.div>
  );
}

// ─── 7. Crash collectif (commun) ──────────────────────────────────────────────

function CrashSlide({ crash, players, name }: { crash: NonNullable<GroupWrapped["crash"]>; players: string[]; name: string }) {
  const fallAt = ENTER + 2.6;
  return (
    <Body>
      <Kicker className="text-stone-400">Le crash collectif</Kicker>
      <Words
        className="block text-xl font-bold mt-3 text-stone-300"
        delay={ENTER}
        text={`Rassure-toi, tu n'étais pas ${g(isFemale(name), "seul", "seule")}.`}
      />
      <div className="mt-auto">
        <Rise delay={ENTER + 0.8}>
          <div className="text-lg font-bold text-stone-400">{crash.gp}</div>
          <div className="text-[30px] leading-tight font-black mt-1 mb-6">
            Vous aviez tous mis {lastName(crash.driver)} {crash.session === "course" ? "vainqueur" : "en pole"}.
          </div>
        </Rise>
        <div className="flex gap-2">
          {players.map((p, i) => (
            <motion.div
              key={p}
              className="flex-1 rounded-xl bg-stone-700 py-3 text-center"
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: [0, 1, 1, 0], y: [40, 0, 0, 380], rotate: [0, 0, 0, (i - 1) * 25 + 8] }}
              transition={{ duration: fallAt + 1.2 - (ENTER + 1.2), delay: ENTER + 1.2 + i * 0.1, times: [0, 0.12, 0.7, 1], ease: "easeIn" }}
            >
              <div className="w-2.5 h-2.5 rounded-full mx-auto mb-1.5" style={{ backgroundColor: getPlayerColor(p) }} />
              <div className="text-xs text-stone-300">{p}</div>
              <div className="text-lg font-black">P1</div>
            </motion.div>
          ))}
        </div>
        <Rise delay={fallAt + 0.8}>
          <p className="text-xl font-black mt-4">
            {crash.actual === null ? "Il a fini hors du top 10." : `Il a fini P${crash.actual}.`}
          </p>
          {crash.alsoAt.length > 0 && <p className="text-sm text-stone-400 mt-1">Même chose à {crash.alsoAt.slice(0, 2).join(" et ")}.</p>}
        </Rise>
      </div>
      <Checker className="-mx-7 -mb-10 mt-6 text-white" delay={ENTER} />
    </Body>
  );
}

// ─── 8. Chouchou ──────────────────────────────────────────────────────────────

function FavouriteSlide({ w }: { w: PlayerWrapped }) {
  const fav = w.favourite!;
  const rate = fav.wins / fav.picks;
  const verdict = rate >= 0.5 ? "Bon flair." : rate >= 0.25 ? "Une relation compliquée." : "Une foi inébranlable.";
  const blind = w.blindSpot;
  return (
    <Body>
      <Kicker className="text-emerald-200">Ton chouchou</Kicker>
      <motion.div
        className="mt-10 w-14 h-14 rounded-full bg-white/15 flex items-center justify-center"
        animate={{ scale: [1, 1.15, 1] }}
        transition={{ duration: 0.9, repeat: Infinity, delay: ENTER }}
      >
        <Heart className="w-7 h-7 fill-white/80" />
      </motion.div>
      <div className="mt-auto">
        <Rise delay={ENTER + 0.2}>
          <Big className="text-[64px]">{lastName(fav.driver)}</Big>
        </Rise>
        <Words
          className="block text-xl font-bold mt-3"
          delay={ENTER + 0.6}
          text={`Tu l'as mis vainqueur ${fav.picks} fois.`}
        />
        <Rise delay={ENTER + 1.4}>
          <div className="flex items-baseline gap-2 mt-4">
            <Big className="text-[72px] text-emerald-200">
              <CountUp to={fav.wins} delay={ENTER + 1.4} duration={1} />
            </Big>
            <span className="text-xl font-black">{plural(fav.wins, "victoire")}</span>
          </div>
        </Rise>
        <Rise delay={ENTER + 2.4}>
          <p className="text-xl font-black mt-2">{verdict}</p>
        </Rise>
        {blind && (
          <Rise delay={ENTER + 3.2}>
            <p className="text-sm text-emerald-100/90 mt-5 border-t border-white/20 pt-4">
              Ton angle mort : {lastName(blind.driver)}, {blind.bias > 0 ? "surestimé" : "sous-estimé"} de{" "}
              {String(Math.abs(blind.bias)).replace(".", ",")} place{Math.abs(blind.bias) >= 2 ? "s" : ""} en moyenne.
            </p>
          </Rise>
        )}
      </div>
    </Body>
  );
}

// ─── 9. Pilote surprise (commun) ──────────────────────────────────────────────

function SurpriseSlide({ surprise, name }: { surprise: NonNullable<GroupWrapped["surprise"]>; name: string }) {
  const label = lastName(surprise.driver).toUpperCase();
  const max = Math.max(surprise.top10Count, ...surprise.picks.map((p) => p.count));
  return (
    <Body className="px-0">
      <div className="px-7">
        <Kicker className="text-stone-400">Le pilote que personne n&apos;a vu venir</Kicker>
      </div>
      <div className="overflow-hidden mt-10 py-2">
        <motion.div
          className="flex whitespace-nowrap text-[64px] font-black tracking-tighter leading-none"
          animate={{ x: ["0%", "-50%"] }}
          transition={{ duration: 7, repeat: Infinity, ease: "linear" }}
        >
          {Array.from({ length: 6 }).map((_, i) => (
            <span key={i} className={`pr-6 ${i % 2 ? "text-transparent [-webkit-text-stroke:2px_white]" : ""}`}>
              {label}
            </span>
          ))}
        </motion.div>
      </div>
      <div className="mt-auto px-7">
        <div className="flex items-baseline gap-2">
          <Big className="text-[80px]">
            <CountUp to={surprise.top10Count} delay={ENTER + 0.6} />
          </Big>
          <span className="text-lg font-black">fois dans le top 10</span>
        </div>
        <Rise delay={ENTER + 1.4}>
          <p className="text-base font-bold text-stone-300 mt-2 mb-4">Et vous, vous l&apos;avez placé :</p>
        </Rise>
        <div className="space-y-2">
          {surprise.picks.map((p, i) => (
            <div key={p.name} className="flex items-center gap-3">
              <span className={`w-20 text-sm font-black ${p.name === name ? "text-white" : "text-stone-400"}`}>{p.name}</span>
              <div className="flex-1 h-5 rounded bg-stone-800 overflow-hidden">
                <motion.div
                  className="h-full rounded origin-left"
                  style={{ width: `${(p.count / max) * 100}%`, backgroundColor: getPlayerColor(p.name) }}
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ ...SPRING, delay: ENTER + 1.8 + i * 0.15 }}
                />
              </div>
              <span className="w-6 text-right text-sm font-black tabular-nums">{p.count}</span>
            </div>
          ))}
        </div>
      </div>
      <Checker className="mt-6 -mb-10 text-white" delay={ENTER} />
    </Body>
  );
}

// ─── 10. Couronne ─────────────────────────────────────────────────────────────

function CrownSlide({ w }: { w: PlayerWrapped }) {
  const female = isFemale(w.name);
  const c = w.crown;
  const hasTitle = c.titles.length > 0;
  useEffect(() => {
    if (!hasTitle) return;
    const t = setTimeout(() => burstConfetti(["#FAC775", "#ffffff", "#BA7517"]), (ENTER + 1.1) * 1000);
    return () => clearTimeout(t);
  }, [hasTitle]);
  return (
    <Body>
      <Kicker className="text-[#633806]">Ta couronne</Kicker>
      <div className="mt-auto">
        {hasTitle ? (
          <>
            <motion.div
              initial={{ y: -160, opacity: 0, rotate: -15 }}
              animate={{ y: 0, opacity: 1, rotate: 0 }}
              transition={{ type: "spring", stiffness: 180, damping: 12, delay: ENTER }}
            >
              <Crown className="w-16 h-16 fill-[#FAC775]" strokeWidth={1.5} />
            </motion.div>
            {c.titles.map((t, i) => (
              <Rise key={t} delay={ENTER + 0.9 + i * 0.3}>
                <Big className="text-[44px] mt-3">{crownLabel(t, female)}</Big>
              </Rise>
            ))}
          </>
        ) : (
          <>
            <Rise delay={ENTER}>
              <Big className="text-[44px]">Pas de couronne cette année…</Big>
            </Rise>
            {c.closest && (
              <Words
                className="block text-xl font-bold mt-4"
                delay={ENTER + 0.6}
                text={`Tu étais à ${c.closest.gap} ${plural(c.closest.gap, "pt")} du titre de ${crownLabel(c.closest.category, isFemale(c.closest.holder))} (${c.closest.holder}).`}
              />
            )}
          </>
        )}
        <div className="space-y-3 mt-8">
          {(["quali", "race", "bets"] as CrownCategory[]).map((cat, i) => {
            const best = c.best[cat].value || 1;
            const mine = c.points[cat];
            const won = c.titles.includes(cat);
            return (
              <div key={cat}>
                <div className="flex justify-between text-xs font-black uppercase tracking-widest mb-1">
                  <span>{crownCategoryName[cat]}</span>
                  <span className="tabular-nums">
                    {mine} / {c.best[cat].value} pts
                  </span>
                </div>
                <div className="h-3 rounded-full bg-[#412402]/15 overflow-hidden">
                  <motion.div
                    className="h-full rounded-full origin-left"
                    style={{ width: `${(mine / best) * 100}%`, backgroundColor: won ? "#412402" : "#854F0B" }}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: 0.9, delay: ENTER + 1.6 + i * 0.2, ease: EASE_OUT }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </Body>
  );
}

// ─── 11. Paris spéciaux ───────────────────────────────────────────────────────

function useTypewriter(text: string, delay: number, speed = 28) {
  const [shown, setShown] = useState("");
  useEffect(() => {
    let i = 0;
    let interval: ReturnType<typeof setInterval> | undefined;
    const start = setTimeout(() => {
      interval = setInterval(() => {
        i++;
        setShown(text.slice(0, i));
        if (i >= text.length && interval) clearInterval(interval);
      }, speed);
    }, delay * 1000);
    return () => {
      clearTimeout(start);
      if (interval) clearInterval(interval);
    };
  }, [text, delay, speed]);
  return shown;
}

function BetsSlide({ w }: { w: PlayerWrapped }) {
  const b = w.bets;
  const rate = b.total ? b.won / b.total : 0;
  const verdict = rate >= 0.2 ? "Un vrai don de voyance." : rate > 0 ? "Rare, mais mémorable." : "La voyance, ce sera pour l'an prochain.";
  const typed = useTypewriter(b.quote?.text ?? "", ENTER + 1.6);
  return (
    <Body>
      <Kicker className="text-[#993556]">Paris spéciaux</Kicker>
      <div className="mt-8 flex items-baseline gap-1">
        <Big className="text-[100px]">
          <CountUp to={b.won} duration={0.8} />
        </Big>
        <span className="text-4xl font-black opacity-60">/{b.total}</span>
      </div>
      <Words className="block text-xl font-bold mt-1" delay={ENTER + 0.6} text={`${plural(b.won, "pari gagné", "paris gagnés")}. ${verdict}`} />
      {b.quote && (
        <motion.div
          className="mt-auto rounded-3xl rounded-bl-md bg-white px-5 py-4 shadow-sm"
          initial={{ opacity: 0, scale: 0.8, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ ...SPRING, delay: ENTER + 1.2 }}
        >
          <div className="text-[10px] font-black uppercase tracking-widest text-[#993556] mb-2">
            {b.quote.gp} · {b.quote.won ? "✓ gagné" : "ton pari le plus audacieux"}
          </div>
          <p className="text-lg font-bold leading-snug min-h-[3.5rem]">
            « {typed}
            <motion.span animate={{ opacity: [1, 0] }} transition={{ duration: 0.6, repeat: Infinity }}>
              |
            </motion.span>
            {typed.length >= b.quote.text.length ? " »" : ""}
          </p>
        </motion.div>
      )}
    </Body>
  );
}

// ─── 12. Tout ça pour ça ──────────────────────────────────────────────────────

function EditsSlide({ w }: { w: PlayerWrapped }) {
  const e = w.edits;
  const blocks = Math.min(e.total, 90);
  const pileEnd = ENTER + blocks * 0.018;
  const facts: string[] = [];
  if (e.mostEdited) facts.push(`${e.mostEdited.gp} : ${e.mostEdited.count} versions de ton prono.`);
  if (e.lastMinute) {
    const t = e.lastMinute.minutes < 60 ? `${e.lastMinute.minutes} min` : `${Math.round(e.lastMinute.minutes / 60)} h`;
    facts.push(`Dernier changement ${t} avant le départ (${e.lastMinute.gp}).`);
  }
  if (e.earliest && e.earliest.days >= 3) facts.push(`Un prono bouclé ${Math.round(e.earliest.days)} jours avant les qualifs (${e.earliest.gp}).`);
  const net = e.netEffect;
  const netText = net > 0 ? "Bien vu, ça a payé." : net < 0 ? "Tu aurais dû t'écouter la première fois." : "Tout ça pour ça.";
  return (
    <Body>
      <Kicker className="text-slate-400">Tout ça pour ça</Kicker>
      <div className="flex flex-wrap gap-1 mt-6 w-full">
        {Array.from({ length: blocks }).map((_, i) => (
          <motion.div
            key={i}
            className="w-3 h-3 rounded-[3px] bg-slate-500"
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, delay: ENTER + i * 0.018 }}
          />
        ))}
      </div>
      <div className="flex items-baseline gap-2 mt-4">
        <Big className="text-[72px]">
          <CountUp to={e.total} duration={blocks * 0.018 + 0.2} />
        </Big>
        <span className="text-lg font-black">modifs de pronos</span>
      </div>
      <div className="space-y-2 mt-4">
        {facts.map((f, i) => (
          <Rise key={f} delay={pileEnd + 0.3 + i * 0.4}>
            <p className="text-base font-bold text-slate-300">{f}</p>
          </Rise>
        ))}
      </div>
      <div className="mt-auto">
        <Rise delay={pileEnd + 0.4 + facts.length * 0.4}>
          <div className="text-xs font-black uppercase tracking-widest text-slate-400">Effet de tes retouches</div>
          <Big className={`text-[80px] ${net > 0 ? "text-emerald-400" : net < 0 ? "text-rose-400" : ""}`}>
            {net > 0 ? "+" : net < 0 ? "−" : ""}
            {Math.abs(net)} {plural(net, "pt")}
          </Big>
          <p className="text-lg font-bold mt-1">{netText}</p>
        </Rise>
      </div>
    </Body>
  );
}

// ─── 13. Duels ────────────────────────────────────────────────────────────────

function DuelsSlide({ w }: { w: PlayerWrapped }) {
  const ranked = [...w.duels].sort((a, b) => b.wins - b.losses - (a.wins - a.losses));
  const victim = ranked[0] && ranked[0].wins > ranked[0].losses ? ranked[0] : null;
  const nemesis = ranked.at(-1) && ranked.at(-1)!.losses > ranked.at(-1)!.wins ? ranked.at(-1)! : null;
  return (
    <Body>
      <Kicker className="text-blue-200">Duels</Kicker>
      <Words className="block text-xl font-bold mt-3 text-blue-100" delay={ENTER} text="GP par GP, qui a marqué le plus ?" />
      <div className="mt-auto space-y-7">
        {w.duels.map((d, i) => {
          const total = d.wins + d.draws + d.losses || 1;
          const delay = ENTER + 0.6 + i * 0.5;
          return (
            <div key={d.opponent}>
              <div className="flex justify-between items-baseline mb-2">
                <span className="text-sm font-black uppercase">Toi</span>
                <span className="text-2xl font-black tabular-nums">
                  {d.wins} – {d.losses}
                </span>
                <span className="text-sm font-black uppercase">{d.opponent}</span>
              </div>
              <div className="flex h-6 rounded-full overflow-hidden bg-white/10">
                <motion.div
                  style={{ backgroundColor: getPlayerColor(w.name) }}
                  initial={{ width: "33%" }}
                  animate={{ width: ["33%", "60%", "40%", `${(d.wins / total) * 100}%`] }}
                  transition={{ duration: 1.4, delay, ease: "easeInOut" }}
                />
                <motion.div
                  className="bg-white/25"
                  initial={{ width: "34%" }}
                  animate={{ width: `${(d.draws / total) * 100}%` }}
                  transition={{ duration: 1.4, delay, ease: "easeInOut" }}
                />
                <motion.div
                  className="flex-1"
                  style={{ backgroundColor: getPlayerColor(d.opponent) }}
                />
              </div>
              <div className="text-xs text-blue-200 mt-1 text-center">
                {d.draws} {plural(d.draws, "nul")}
              </div>
            </div>
          );
        })}
        <Rise delay={ENTER + 0.8 + w.duels.length * 0.5 + 0.8}>
          {victim && <p className="text-lg font-black">Ta victime préférée : {victim.opponent}.</p>}
          {nemesis && <p className="text-lg font-black">Ta bête noire : {nemesis.opponent}.</p>}
          {!victim && !nemesis && <p className="text-lg font-black">Match nul sur toute la ligne.</p>}
        </Rise>
      </div>
    </Body>
  );
}

// ─── 14. Course au titre ──────────────────────────────────────────────────────

function TitleRaceSlide({ w }: { w: PlayerWrapped }) {
  const t = w.titleRace;
  const n = w.final.playerCount;
  let story: string;
  if (w.final.rank === 1 && t.leadCount === t.ranks.length) story = "En tête du début à la fin.";
  else if (w.final.rank === 1 && t.tookLeadAt) story = `En tête au moment qui compte : depuis ${t.tookLeadAt}.`;
  else if (t.longestLead && t.longestLead.length >= 3)
    story = `${t.longestLead.length} GP d'affilée en tête. Jusqu'à ${t.longestLead.lostAt ?? "la fin"}.`;
  else if (t.leadCount > 0) story = `En tête le temps de ${t.leadCount} GP. Ça compte aussi.`;
  else story = "Jamais en tête… mais toujours dans le rétro.";
  const barsEnd = ENTER + t.ranks.length * 0.09;
  return (
    <Body>
      <Kicker className="text-[#854F0B]">La course au titre</Kicker>
      <div className="mt-auto">
        <div className="flex items-baseline gap-2">
          <Big className="text-[100px]">
            <CountUp to={t.leadCount} duration={barsEnd - ENTER} />
          </Big>
          <span className="text-lg font-black">GP en tête</span>
        </div>
        <div className="flex items-end gap-[3px] h-20 mt-6">
          {t.ranks.map((r, i) => (
            <motion.div
              key={i}
              className="flex-1 rounded-sm origin-bottom"
              style={{
                height: `${((n - r + 1) / n) * 100}%`,
                backgroundColor: r === 1 ? "#BA7517" : "#EF9F27",
                opacity: r === 1 ? 1 : 0.45,
              }}
              initial={{ scaleY: 0 }}
              animate={{ scaleY: 1 }}
              transition={{ ...SPRING, delay: ENTER + i * 0.09 }}
            />
          ))}
        </div>
        <div className="flex justify-between text-[11px] font-bold text-[#854F0B] mt-1.5">
          <span>{t.gps[0]}</span>
          <span>{t.gps.at(-1)}</span>
        </div>
        <Words className="block text-xl font-black leading-snug mt-5" delay={barsEnd + 0.3} text={story} />
      </div>
    </Body>
  );
}

// ─── 15. Révélation finale ────────────────────────────────────────────────────

function FinaleSlide({ w, ctx, color, fg }: { w: PlayerWrapped; ctx: WrappedContext; color: string; fg: string }) {
  const female = isFemale(w.name);
  const cardRef = useRef<HTMLDivElement>(null);
  const [sharing, setSharing] = useState(false);
  const champion = ctx.isChampion && w.final.rank === 1;
  const crownTitles = w.crown.titles.map((t) => crownLabel(t, female));
  const subtitle = champion
    ? `${g(female, "Champion", "Championne")} ${ctx.year}`
    : crownTitles[0] ?? w.final.profile.title;
  const rankLabel = w.final.rank === 1 ? g(female, "1er", "1ère") : `${w.final.rank}e`;

  useEffect(() => {
    if (!champion) return;
    const t = setTimeout(() => burstConfetti(["#FAC775", "#ffffff", color]), 2600);
    return () => clearTimeout(t);
  }, [champion, color]);

  const share = async () => {
    if (!cardRef.current) return;
    setSharing(true);
    try {
      const dataUrl = await toPng(cardRef.current, { pixelRatio: 3, cacheBust: true });
      const blob = await (await fetch(dataUrl)).blob();
      const file = new File([blob], `wrapped-${ctx.year}-${ctx.playerSlug(w.name)}.png`, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `Mon Wrapped F1 Friends ${ctx.year}` });
      } else {
        const a = document.createElement("a");
        a.href = dataUrl;
        a.download = file.name;
        a.click();
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") console.error(e);
    } finally {
      setSharing(false);
    }
  };

  return (
    <Body>
      <motion.div
        className="absolute inset-x-7 top-1/3 text-center"
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 1, 1, 0] }}
        transition={{ duration: 2, delay: ENTER, times: [0, 0.2, 0.8, 1] }}
      >
        <Big className="text-[52px]">Et au final…</Big>
      </motion.div>

      <div className="mt-auto" style={{ perspective: 1200 }}>
        <motion.div
          ref={cardRef}
          className="rounded-3xl p-6"
          style={{ backgroundColor: "#ffffff", color: "#1c1917", transformStyle: "preserve-3d" }}
          initial={{ rotateY: 180, opacity: 0, scale: 0.85 }}
          animate={{ rotateY: 0, opacity: 1, scale: 1 }}
          transition={{ type: "spring", stiffness: 90, damping: 14, delay: ENTER + 2 }}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-[0.25em] text-stone-400">F1 Friends {ctx.year}</span>
            <span
              className="h-5 w-12 opacity-30"
              style={{ backgroundImage: "repeating-conic-gradient(#1c1917 0 25%, transparent 0 50%)", backgroundSize: "10px 10px" }}
            />
          </div>
          <div className="text-[40px] font-black uppercase tracking-tighter leading-none mt-4">{w.name}</div>
          <div className="flex items-center gap-1.5 mt-2 text-sm font-black" style={{ color: champion ? "#BA7517" : color }}>
            {champion && <Trophy className="w-4 h-4" />}
            {subtitle}
          </div>
          <div className="grid grid-cols-3 gap-2 mt-6 text-center">
            {[
              { v: rankLabel, l: "au final" },
              { v: String(w.final.points), l: "points" },
              { v: `${w.soloFinds.exactCount}`, l: "exacts" },
            ].map((s) => (
              <div key={s.l} className="rounded-2xl py-3" style={{ backgroundColor: `${color}22` }}>
                <div className="text-2xl font-black tabular-nums">{s.v}</div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-stone-500">{s.l}</div>
              </div>
            ))}
          </div>
          <div className="h-1.5 rounded-full mt-6" style={{ backgroundColor: color }} />
        </motion.div>

        <Rise delay={ENTER + 3}>
          <div className="flex gap-2 mt-4">
            <button
              type="button"
              onClick={share}
              disabled={sharing}
              className="flex-1 h-12 rounded-full font-black text-sm flex items-center justify-center gap-2 disabled:opacity-60"
              style={{ backgroundColor: fg, color }}
            >
              <Share2 className="w-4 h-4" /> {sharing ? "Préparation…" : "Partager"}
            </button>
            <button
              type="button"
              onClick={ctx.onReplay}
              aria-label="Revoir le Wrapped"
              className="w-12 h-12 rounded-full border-2 flex items-center justify-center"
              style={{ borderColor: fg }}
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={ctx.onClose}
              aria-label="Fermer le Wrapped"
              className="w-12 h-12 rounded-full border-2 flex items-center justify-center"
              style={{ borderColor: fg }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 mt-4 text-xs font-bold opacity-80">
            {ctx.players
              .filter((p) => p !== w.name)
              .map((p) => (
                <Link key={p} href={`/wrapped/${ctx.year}/${ctx.playerSlug(p)}${ctx.query}`} className="underline underline-offset-4">
                  Voir le Wrapped de {p}
                </Link>
              ))}
          </div>
        </Rise>
      </div>
    </Body>
  );
}

// ─── Assemblage ───────────────────────────────────────────────────────────────

export function buildStories(w: PlayerWrapped, group: GroupWrapped, ctx: WrappedContext): Story[] {
  const color = getPlayerColor(w.name);
  const fg = readableOn(color);
  const stories: (Story | null | false)[] = [
    { key: "intro", duration: 6.5, background: color, foreground: fg, render: () => <IntroSlide w={w} year={ctx.year} /> },
    w.dreamWeekend && { key: "dream", duration: 8, background: "#3C3489", foreground: "#ffffff", render: () => <DreamSlide w={w} /> },
    w.genius && { key: "genius", duration: 8.5, background: "#534AB7", foreground: "#ffffff", render: () => <GeniusSlide w={w} year={ctx.year} /> },
    { key: "solo", duration: 8, background: "#CECBF6", foreground: "#26215C", render: () => <SoloSlide w={w} /> },
    w.nearMiss.count > 0 && { key: "near", duration: 7, background: "#FAECE7", foreground: "#4A1B0C", render: () => <NearMissSlide w={w} /> },
    w.fail && { key: "fail", duration: 7.5, background: "#D85A30", foreground: "#ffffff", render: () => <FailSlide w={w} /> },
    group.crash && {
      key: "crash",
      duration: 8.5,
      background: "#1c1917",
      foreground: "#ffffff",
      render: () => <CrashSlide crash={group.crash!} players={ctx.players} name={w.name} />,
    },
    w.favourite && { key: "favourite", duration: 8.5, background: "#0F6E56", foreground: "#ffffff", render: () => <FavouriteSlide w={w} /> },
    group.surprise && {
      key: "surprise",
      duration: 8,
      background: "#1c1917",
      foreground: "#ffffff",
      render: () => <SurpriseSlide surprise={group.surprise!} name={w.name} />,
    },
    { key: "crown", duration: 8, background: "#EF9F27", foreground: "#412402", render: () => <CrownSlide w={w} /> },
    w.bets.total > 0 && { key: "bets", duration: 9, background: "#F4C0D1", foreground: "#4B1528", render: () => <BetsSlide w={w} /> },
    w.edits.total > 0 && { key: "edits", duration: 9, background: "#1e293b", foreground: "#ffffff", render: () => <EditsSlide w={w} /> },
    w.duels.length > 0 && { key: "duels", duration: 8, background: "#185FA5", foreground: "#ffffff", render: () => <DuelsSlide w={w} /> },
    w.titleRace.ranks.length > 0 && { key: "title", duration: 8.5, background: "#FAEEDA", foreground: "#412402", render: () => <TitleRaceSlide w={w} /> },
    { key: "finale", duration: Infinity, background: color, foreground: fg, render: () => <FinaleSlide w={w} ctx={ctx} color={color} fg={fg} /> },
  ];
  return stories.filter((s): s is Story => !!s);
}
