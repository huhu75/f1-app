-- Migration : ajout de la notion de saison, étape 1 sur 2.
-- À exécuter une seule fois dans Supabase > SQL Editor.
--
-- Sans risque pour la version déjà en ligne : l'ancien code (sans saison) continue de
-- fonctionner, car la colonne season vaut 2026 par défaut et l'ancienne contrainte
-- unique (round, player_name) est conservée. Toutes les données existantes passent en 2026.
--
-- Une fois la nouvelle version déployée, lancer l'étape 2 (2026-12-05-saisons-etape2.sql)
-- avant le premier pronostic de la saison 2027.

begin;

-- 1. Table des saisons
create table if not exists seasons (
  year integer primary key,
  status text not null default 'active' check (status in ('active', 'finished')),
  champion text,
  final_standings jsonb,
  finished_at timestamptz
);

alter table seasons enable row level security;
drop policy if exists "Public access for seasons" on seasons;
create policy "Public access for seasons" on seasons for all using (true) with check (true);

insert into seasons (year) values (2026) on conflict (year) do nothing;

-- 2. Colonne season sur les trois tables (les lignes existantes passent en 2026)
alter table predictions  add column if not exists season integer not null default 2026 references seasons(year);
alter table race_results add column if not exists season integer not null default 2026 references seasons(year);
alter table races        add column if not exists season integer not null default 2026 references seasons(year);

-- 3. Clés primaires des résultats et du calendrier : (season, round)
do $$
declare c record;
begin
  for c in
    select conrelid::regclass as tbl, conname from pg_constraint
    where conrelid in ('race_results'::regclass, 'races'::regclass) and contype = 'p'
  loop
    execute format('alter table %s drop constraint %I', c.tbl, c.conname);
  end loop;
end $$;

alter table race_results add primary key (season, round);
alter table races        add primary key (season, round);

-- 4. Pronostics : nouvelle contrainte unique (l'ancienne reste jusqu'à l'étape 2)
alter table predictions drop constraint if exists predictions_season_round_player_key;
alter table predictions add constraint predictions_season_round_player_key unique (season, round, player_name);

commit;
