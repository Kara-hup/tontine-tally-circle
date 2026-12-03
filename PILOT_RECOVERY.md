# Sauvegarde et clôture du pilote

## Avant de lancer les associations

1. Vérifier la sauvegarde la plus récente dans **More → Database → Manage → Backups** et consigner son horodatage UTC. Les sauvegardes sont quotidiennes, conservées environ 14 jours, sans récupération à un instant arbitraire.
2. Exporter la base complète depuis **More → Database → Manage → Settings → Export project data → Export data → Database → Export → Start export**. L’export contient structure, données et comptes avec mots de passe chiffrés sous forme de hachages. Un export par 24 heures, jusqu’à 500 GiB ; le backend doit être actif.
3. Télécharger séparément les éventuels fichiers depuis **More → Storage** : ni les snapshots ni l’export ne les incluent.
4. Tester l’export dans un projet séparé que vous possédez. Les secrets, fournisseurs de connexion, paramètres et clés externes doivent être reconfigurés. Vérifier la connexion, les associations, membres, cotisations, remises et droits.
5. Régler la longueur minimale des mots de passe à 12 dans **More → Users → Auth settings → Email**. Vérifier les URL de retour de connexion/récupération dans Auth settings → Advanced.

## Clôture des 90 jours

- L’échéance est la date de début + 90 jours calendaires ; un rappel s’affiche dans les 14 derniers jours.
- L’échéance ne supprime pas les données et ne désactive pas les comptes.
- Le responsable prépare les relevés et journaux CSV de chaque groupe.
- L’administrateur général exporte les statistiques, avertit les responsables, consigne le bilan et confirme explicitement le statut « Terminé ».
- Les données et comptes restent accessibles après la clôture ; les opérations ordinaires ne sont pas bloquées automatiquement.

## Restauration en place

Avant de confirmer : **les changements postérieurs au snapshot seront perdus**, **la structure reviendra aussi à cette date**, et **un export préalable conserve la situation actuelle**. La base sera indisponible pendant quelques minutes. Cette action est permanente.

Dans Backups, sélectionner le snapshot quotidien antérieur puis « Restore to this backup ». Après restauration, vérifier les parcours et corriger les éventuels écarts de structure par une nouvelle migration. Ne pas modifier les tables à la main.

## État de vérification

Les règles d’accès, cotisations, remises, exports, adhésions et clôture ont été testés dans l’application. L’inventaire des sauvegardes, l’export complet et une restauration isolée nécessitent encore la vérification du propriétaire. Aucun test de restauration ni export complet n’a été exécuté par l’agent.
