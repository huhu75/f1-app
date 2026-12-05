-- Schéma complet pour une nouvelle base.
-- Base existante : voir le dossier migrations/ pour passer d'une version à l'autre.

-- Table des saisons (une ligne par année)
create table if not exists seasons (
  year integer primary key,
  status text not null default 'active' check (status in ('active', 'finished')),
  champion text,                -- figé à la clôture de la saison
  final_standings jsonb,        -- classement final figé à la clôture
  finished_at timestamptz
);

-- Table des pronostics
create table if not exists predictions (
  id uuid default gen_random_uuid() primary key,
  season integer not null references seasons(year),
  round integer not null,
  player_name text not null,
  quali_positions jsonb not null,
  race_positions jsonb not null,
  special_bet text,
  bet_won boolean,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
  edit_count integer default 0,
  history jsonb default '[]'::jsonb,
  reactions jsonb default '{}'::jsonb,

  constraint predictions_season_round_player_key unique (season, round, player_name)
);

-- Migration pour les bases créées avant les réactions émojis :
-- alter table predictions add column if not exists reactions jsonb default '{}'::jsonb;

-- Table des résultats officiels
create table if not exists race_results (
  season integer not null references seasons(year),
  round integer not null,
  quali_positions jsonb not null,
  race_positions jsonb not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
  primary key (season, round)
);

-- Table du calendrier des courses
create table if not exists races (
  season integer not null references seasons(year),
  round integer not null,
  name text not null,
  date_string text not null,
  race_start timestamptz not null,
  quali_start timestamptz not null,
  primary key (season, round)
);

-- Activer Row Level Security (RLS) en mode public pour simplifier l'accès entre amis
alter table seasons enable row level security;
alter table predictions enable row level security;
alter table race_results enable row level security;
alter table races enable row level security;

create policy "Public access for seasons" on seasons for all using (true) with check (true);
create policy "Public access for predictions" on predictions for all using (true) with check (true);
create policy "Public access for results" on race_results for all using (true) with check (true);
create policy "Public access for races" on races for all using (true) with check (true);
