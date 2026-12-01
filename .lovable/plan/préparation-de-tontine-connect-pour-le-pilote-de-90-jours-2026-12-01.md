# Préparation de Tontine Connect pour le pilote de 90 jours

## Objectif

Préparer une expérimentation avec 3 à 5 associations, sans supprimer les fonctionnalités ni les données existantes. L’administrateur général sera attribué uniquement au compte correspondant à l’adresse fournie par l’utilisateur, après vérification que ce compte existe.

## 1. Isoler les associations et organiser les groupes

- Ajouter un niveau **association** au-dessus des tontines actuelles, qui deviennent les groupes de l’association.
- Rattacher chaque tontine existante à une association créée pour son propriétaire actuel, sans perdre les membres, cotisations, remises ou audits.
- Permettre au responsable de créer et gérer ses groupes et leurs membres.
- Conserver les droits actuels : propriétaire, responsable et trésoriers pour la gestion financière ; commissaires en lecture seule.
- Empêcher toute lecture ou écriture croisée entre associations, même en modifiant manuellement un identifiant dans une requête.

## 2. Ajouter les demandes d’adhésion

- Créer un lien ou code d’invitation propre à chaque association.
- Permettre à une personne connectée de demander son adhésion.
- Ajouter les statuts **en attente**, **acceptée** et **refusée**, avec date et responsable de la décision.
- Créer ou rattacher le membre seulement après validation.
- Éviter les doublons et conserver l’historique des décisions.
- Donner au membre accepté un accès limité à son association et à ses informations personnelles, jamais à une autre association.

## 3. Créer l’espace d’administration générale

Ajouter une page `/admin` réservée à l’administrateur général avec :

- nombre d’associations, responsables, groupes et membres ;
- liste des associations participantes et gestion de leur inscription ;
- date d’inscription, date de début du test et échéance à 90 jours ;
- statut **en préparation**, **actif** ou **terminé** ;
- activité par association : opérations enregistrées, membres actifs et dernière activité ;
- suivi des problèmes techniques et suggestions ;
- notes de satisfaction et commentaires ;
- historique des améliorations publiées ;
- export CSV des statistiques pour le rapport final.

L’administrateur général verra des statistiques agrégées et les informations de pilotage, mais **pas les montants, téléphones, reçus ni journaux financiers détaillés des associations**.

## 4. Préparer la clôture du pilote

- Calculer l’échéance à partir de la date réelle de début de chaque association.
- Afficher les jours écoulés et restants, avec rappels avant l’échéance.
- À 90 jours, demander une **clôture explicite** plutôt que désactiver automatiquement les comptes.
- Enregistrer la date, le responsable de clôture et un bilan.
- Conserver toutes les données, l’historique, les exports et la consultation après clôture.
- Ne jamais supprimer les données financières à la fin du pilote.

## 5. Renforcer la confidentialité du suivi en direct

- Conserver le suivi en direct existant.
- Permettre à chaque association de l’activer ou le désactiver.
- Permettre de régénérer un lien compromis.
- Réduire les informations publiques au strict nécessaire et proposer un accès membre authentifié pour les informations détaillées.
- Maintenir l’exclusion des numéros de téléphone et des références de paiement.

## 6. Sauvegarde et récupération

- Utiliser les sauvegardes quotidiennes de Lovable Cloud et vérifier leur présence avant le lancement.
- Réaliser un export complet avant la migration initiale et avant chaque changement structurel important.
- Conserver les exports financiers et d’audit par association.
- Ajouter une procédure écrite de récupération et de clôture du pilote.
- Prévoir un test de restauration dans un environnement séparé ; cette étape nécessitera un second projet de destination.
- Documenter qu’une restauration revient au snapshot choisi et que les changements postérieurs sont perdus.

## 7. Authentification et contrôles d’accès

- Renforcer la politique de mot de passe et ajouter la récupération de compte.
- Conserver la connexion Google existante.
- Déplacer les pages privées sous la protection commune de connexion sans changer leurs adresses publiques.
- Ajouter une protection spécifique de `/admin`, en plus de la vérification systématique côté base.
- Ne jamais utiliser l’adresse e-mail ou un indicateur du navigateur comme unique preuve du rôle administrateur.
- Revoir les quatre avertissements du contrôle de base sans casser les invitations et le suivi public.

## 8. Vérifications avant lancement

- Tester deux associations avec des comptes propriétaire, responsable, trésorier, commissaire, membre et utilisateur extérieur.
- Vérifier qu’aucun compte ne peut lire ou modifier les données d’une autre association.
- Tester la demande d’adhésion, l’acceptation, le refus et les doublons.
- Tester les cotisations, remises, audits, invitations et messages existants pour éviter toute régression.
- Vérifier que l’administrateur général obtient uniquement les statistiques autorisées.
- Tester les trois statuts du pilote, l’échéance de 90 jours et la conservation des données après clôture.
- Vérifier les exports CSV et les principaux parcours sur téléphone.
- Relancer les contrôles de sécurité de la base et des dépendances après les changements.

## Détails techniques

- Évolution additive du schéma : associations, rattachements des groupes et membres, demandes d’adhésion, administrateurs généraux, retours, notes et améliorations.
- RLS activée et droits explicitement accordés sur chaque nouvelle table.
- Fonctions transactionnelles pour l’acceptation des membres, la clôture et les statistiques globales sensibles.
- Aucun accès général de l’administrateur aux tables financières : utilisation de statistiques agrégées strictement contrôlées.
- Journalisation des décisions d’adhésion, des changements de statut du pilote et des actions d’administration.
- Conserver les données actuelles et les anciennes colonnes pendant la transition ; aucune suppression destructive.

## Ordre d’application

1. Export et sauvegarde préalable.
2. Structure des associations et migration des données existantes.
3. Isolation RLS et tests croisés.
4. Adhésions et comptes membres.
5. Administration générale et suivi du pilote.
6. Retours, satisfaction, améliorations et exports.
7. Clôture, récupération, durcissement de l’authentification et recette complète.
