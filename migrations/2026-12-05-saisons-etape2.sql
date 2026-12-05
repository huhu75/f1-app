-- Migration : ajout de la notion de saison, étape 2 sur 2.
-- À exécuter dans Supabase > SQL Editor APRÈS le déploiement de la version qui gère
-- les saisons, et avant le premier pronostic de la saison 2027.
-- (L'ancienne version du code ne peut plus enregistrer de pronostics après cette étape.)

begin;

-- Supprime l'ancienne contrainte unique (round, player_name), qui empêcherait
-- de réutiliser un numéro de manche d'une saison à l'autre.
do $$
declare c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'predictions'::regclass
      and contype = 'u'
      and conname <> 'predictions_season_round_player_key'
  loop
    execute format('alter table predictions drop constraint %I', c.conname);
  end loop;
end $$;

-- Plus de valeur par défaut : le code précise toujours la saison
alter table predictions  alter column season drop default;
alter table race_results alter column season drop default;
alter table races        alter column season drop default;

commit;
