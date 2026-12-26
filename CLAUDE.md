@AGENTS.md

# Suivi des évolutions dans le README

À chaque modification du projet (fonctionnalité, correctif, refonte, changement du schéma Supabase ou des dépendances), mettre à jour `README.md` dans le même changement, avant de commiter :

- Ajouter l'évolution en haut de la section « 📝 Évolutions », sous la date du jour au format `AAAA-MM-JJ`. Si une entrée existe déjà pour cette date, compléter cette entrée au lieu d'en créer une nouvelle.
- Une ligne par évolution, en français, courte et centrée sur ce qui change (pour les joueurs ou pour la maintenance).
- Corriger aussi les autres sections du README que la modification rendrait inexactes (installation, schéma, configuration des joueurs…).

# Design : le site est la référence de l'app mobile

L'app mobile (`mobile/`) doit avoir exactement le même design que le site (`src/`). Seule la disposition s'adapte au téléphone.

- Avant de créer ou de modifier un écran mobile, ouvrir le composant équivalent du site et reprendre sa police, sa casse, ses tailles, ses couleurs, ses cartes, ses ombres, ses icônes, ses textes et son contenu. Ne pas partir de zéro.
- Une modification visuelle du site est reportée dans l'app dans le même changement, et inversement.
- Adaptations de disposition admises : barre d'onglets en bas, glisser-déposer des pilotes, panneaux qui montent du bas, onglets Qualifs / Course / Pari, liste verticale des Grands Prix. Elles gardent le style du site. Demander avant tout autre écart.
- Ne pas recopier les défauts du site sur téléphone (texte coupé ou qui déborde).
- Avant d'annoncer qu'un écran est fini, comparer des captures du site (largeur 412 px) et de l'app, et montrer la comparaison.
