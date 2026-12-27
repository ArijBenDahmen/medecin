# Cahier des charges : logiciel de gestion de cabinet dentaire

26 déc. 2026 · @Arr

## 1. Présentation du projet et besoins métier

Le produit est un logiciel de gestion installé dans le cabinet, pour un dentiste et sa secrétaire. Il doit fonctionner sans Internet et depuis plusieurs postes. Son critère de réussite est la vitesse : chaque geste fréquent doit être plus rapide que sur papier.

Les besoins ci-dessous sont des **hypothèses métier à confirmer**. Avant le développement, observez 3 à 5 cabinets pendant une demi-journée chacun.

### La journée type

1. La secrétaire ouvre l’agenda, confirme les rendez-vous et prépare la salle d’attente.
2. Le patient arrive, parfois sans rendez-vous. Elle le retrouve ou le crée en moins d’une minute.
3. Le dentiste ouvre le dossier au fauteuil et vérifie les alertes médicales.
4. Il soigne, puis note l’acte et la dent, souvent avec des gants ou entre deux patients.
5. La secrétaire encaisse tout ou partie, donne le prochain rendez-vous et imprime les documents.
6. En fin de journée, la caisse est rapprochée des encaissements.

### Problèmes quotidiens et réponses

| Problème | Réponse du logiciel | Phase |
| --- | --- | --- |
| Fiches papier introuvables ou illisibles | Recherche par nom, téléphone ou numéro de dossier | 1 |
| Allergie ou anticoagulant oublié | Bandeau d’alerte permanent sur le dossier et l’ordonnance | 1 |
| Traitements en plusieurs séances perdus de vue | Plan de traitement avec séances restantes | 1 |
| Paiements échelonnés, soldes oubliés | Solde par patient visible à l’accueil | 1 |
| Rendez-vous manqués | Liste de rappels à J-1, message prêt à copier | 1 |
| Secrétaire qui ignore quoi facturer | Acte validé par le dentiste, envoyé à la caisse | 1 |
| Patients qui ne reviennent pas au contrôle | Liste de relance (détartrage, suivi d’implant) | 2 |
| Travaux de prothésiste en retard | Suivi des commandes au laboratoire | 2 |
| Bulletins de soins CNAM remplis à la main | Pré-remplissage et impression | 2 |
| Temps perdu à rédiger | Dictée avec fiche structurée | 3 |

### Ajouts proposés par rapport à votre liste

Salle d’attente en temps réel, plan de traitement avec devis, clôture de caisse, suivi des prothèses, relances et reprise des données existantes (import Excel). À écarter des premières versions : prise de rendez-vous en ligne, comptabilité complète, multi-cabinets et analyse automatique des radiographies.

## 2. Exigences et liste des fonctionnalités

Le MVP (phase 1) couvre la boucle quotidienne : patient, rendez-vous, consultation, ordonnance, encaissement, sauvegarde. Tout le reste est secondaire.

### Fonctionnalités par module et par phase

| Module | Phase 1 (MVP) | Phases 2 à 4 |
| --- | --- | --- |
| Comptes | Connexion, 2 rôles, verrouillage | Double authentification, rôle assistante |
| Patients | Fiche, recherche, alertes, doublons, import Excel | Familles, relances, fusion avancée |
| Dossier et consultations | Antécédents, note, diagnostic, historique, addendum | Modèles de notes, courriers |
| Traitements | Catalogue d’actes, actes par dent, séances | Devis, plan multi-phases, laboratoire |
| Odontogramme | États par dent et par face, dentitions adulte et enfant | Vue chronologique, parodontal |
| Rendez-vous | Jour et semaine, statuts, salle d’attente | Liste d’attente, rappels SMS |
| Ordonnances | Modèles, PDF, alerte allergie | Base de médicaments enrichie |
| Documents | Import et visualisation d’images et PDF | DICOM, capteur radio, comparaison |
| Paiements | Encaissements, solde, reçu, note d’honoraires, caisse | CNAM, assurances, El Fatoora |
| Dépenses | Saisie simple (phase 2) | Récurrence, justificatifs |
| Statistiques | Recettes du jour et du mois, impayés | Actes, absences, rentabilité |
| Stocks | Aucun | Entrées, sorties, seuils, péremption |
| Assistant vocal | Aucun | Dictée et recherche (phase 3) |
| Paramètres, sauvegarde, audit | Complets dès le départ | Supervision, mises à jour assistées |

### Exigences non fonctionnelles

| Domaine | Exigence mesurable |
| --- | --- |
| Performance | Recherche patient < 500 ms ; écran courant < 2 s avec 20 000 patients |
| Capacité | 10 postes simultanés ; 500 Go de documents |
| Disponibilité | Aucune dépendance à Internet pour les soins et la caisse |
| Fiabilité | Perte maximale 4 h de données (RPO) ; reprise en moins de 2 h (RTO) |
| Ergonomie | Secrétaire autonome après 1 h de formation ; RDV créé en 3 clics et 20 s |
| Langue | Interface française ; saisie et impression en arabe possibles ; i18n et RTL prévus |
| Format local | Dinar à 3 décimales, JJ/MM/AAAA, fuseau Africa/Tunis |
| Compatibilité | Windows 10/11 ; Chrome et Edge récents ; écran dès 1366 × 768 |
| Maintenabilité | TypeScript recommandé ; tests automatisés sur permissions et calculs d’argent |
| Accessibilité | Contraste AA, navigation au clavier, aucune information portée par la seule couleur |

### Diagramme des cas d’utilisation

*Diagram: Le médecin ajoute les cas cliniques aux cas communs (cas d'utilisation UML · 2 rôles)*

Logiciel du cabinet\
Médecin\
Utilisateur\
Secrétaire\
Consulter le dossier médical\
Saisir une consultation\
Gérer l'odontogramme\
Rédiger une ordonnance\
Dicter une note\
Paramétrer et auditer\
Gérer les patients\
Gérer les rendez-vous\
Encaisser un paiement\
Imprimer un document\
Se connecter

La secrétaire et le médecin héritent des cas communs ; les cas cliniques restent réservés au médecin.

## 3. Rôles et matrice des permissions

Le médecin a tous les droits ; la secrétaire n’accède à aucune donnée clinique. Le refus est la règle par défaut et il est appliqué par le serveur, pas seulement par l’interface.

L = lire, C = créer, M = modifier, A = archiver ou annuler.

| Ressource | Médecin | Secrétaire |
| --- | --- | --- |
| Identité et coordonnées patient | L C M A | L C M |
| Antécédents, allergies, notes médicales | L C M | Aucun accès |
| Consultations et diagnostics | L C M (addendum après validation) | Aucun accès |
| Odontogramme et plan de traitement | L C M | Aucun accès |
| Actes à facturer (libellé, dent, prix) | L C M | L |
| Rendez-vous et salle d’attente | L C M A | L C M A |
| Ordonnances | L C M A | Réimprimer une ordonnance validée, sur option |
| Certificats et courriers | L C M | Imprimer ceux marqués « à remettre » |
| Documents administratifs | L C M A | L C M |
| Radiographies et documents cliniques | L C M A | Importer sans consulter ensuite |
| Paiements et notes d’honoraires | L C M A | L C ; annulation soumise au médecin |
| Dépenses | L C M A | L C, sur option |
| Stocks | L C M A | L C M |
| Statistiques financières | L | Caisse du jour uniquement |
| Assistant vocal | Oui | Non |
| Utilisateurs, paramètres, restauration | Oui | Non |
| Journal d’audit | L | Non |

- La secrétaire signe un engagement de confidentialité : la loi réserve le traitement des données de santé aux médecins et aux personnes tenues au secret.
- Le motif d’un rendez-vous est choisi dans une liste neutre (contrôle, soin, urgence), sans diagnostic.
- Les droits sont codés en permissions fines (`patient.medical.read`) pour ajouter plus tard un rôle sans réécrire le code.
- En cabinet à plusieurs dentistes, chaque dossier garde son médecin référent ; le partage entre médecins est un paramètre.

## 4. Modules fonctionnels et règles métier

Chaque module est décrit selon la même grille. Les règles métier sont numérotées (R1, R2…) pour servir de référence aux tests.

### 4.1 Authentification et utilisateurs · Phase 1

- **Objectif et besoin :** savoir qui agit, sur des postes partagés.
- **Utilisateurs :** tous ; gestion par le médecin.
- **Fonctions :** connexion, déconnexion, verrouillage, PIN de reprise rapide, création et désactivation de comptes, réinitialisation.
- **Données :** nom, identifiant, mot de passe haché, rôle, état, dernière connexion.
- **Règles :** R1 compte nominatif, jamais partagé. R2 blocage temporaire après 5 échecs. R3 un compte est désactivé, jamais supprimé. R4 verrouillage après 10 min (maximum 30).
- **Liens :** tous les modules, audit.

### 4.2 Tableau de bord médecin · Phase 1

- **Objectif et besoin :** voir en 5 secondes la journée et le prochain patient.
- **Utilisateurs :** médecin.
- **Fonctions :** agenda du jour, salle d’attente, ouvrir le dossier, démarrer une consultation, brouillons à valider, recettes du jour, alerte de sauvegarde.
- **Données :** aucune propre ; agrégation.
- **Règles :** R5 les montants sont masquables d’un clic, car l’écran peut être vu par le patient.
- **Liens :** rendez-vous, consultations, paiements, sauvegarde.

### 4.3 Tableau de bord secrétaire · Phase 1

- **Objectif et besoin :** gérer l’accueil sans changer d’écran.
- **Utilisateurs :** secrétaire.
- **Fonctions :** arrivées, file d’attente, actes à encaisser, rappels de demain, nouveau patient, nouveau RDV.
- **Données :** aucune propre.
- **Règles :** R6 aucune information clinique affichée.
- **Liens :** patients, rendez-vous, paiements.

### 4.4 Patients · Phase 1

- **Objectif et besoin :** une fiche unique par personne, retrouvée instantanément.
- **Utilisateurs :** médecin, secrétaire.
- **Fonctions :** créer, modifier, rechercher, détecter les doublons, archiver, importer depuis Excel.
- **Données :** numéro de dossier, nom et prénom (latin et arabe), naissance, sexe, téléphones, adresse, CIN (facultatif), couverture CNAM ou assurance, tuteur, consentements.
- **Règles :** R7 nom, prénom et téléphone suffisent pour créer ; la date de naissance ou l’âge est exigé avant la première ordonnance. R8 un mineur a un responsable légal. R9 un même téléphone peut servir à une famille. R10 aucune suppression d’un patient ayant un historique.
- **Liens :** dossier, rendez-vous, paiements, documents.

### 4.5 Dossier médical électronique · Phase 1

- **Objectif et besoin :** sécuriser le soin par une vue médicale complète.
- **Utilisateurs :** médecin.
- **Fonctions :** antécédents, allergies, traitements en cours, grossesse, tabac, questionnaire médical, alertes, export du dossier pour le patient.
- **Données :** listes structurées avec date et auteur, plus texte libre.
- **Règles :** R11 les alertes (allergie, anticoagulant, valvulopathie, diabète, grossesse) restent visibles sur tous les écrans cliniques. R12 le dossier indique la date de dernière révision.
- **Liens :** consultations, ordonnances, odontogramme.

### 4.6 Consultations et historique · Phase 1

- **Objectif et besoin :** tracer chaque visite et la relire vite.
- **Utilisateurs :** médecin.
- **Fonctions :** brouillon enregistré automatiquement, modèles (détartrage, extraction), actes par dent, validation, addendum, filtres par date, dent et acte, copie d’une note antérieure.
- **Données :** date, motif, observations, diagnostic, actes, suivi, auteur, statut, versions.
- **Règles :** R13 une consultation validée n’est plus modifiée, elle reçoit un addendum daté. R14 la validation crée les actes à facturer et met à jour l’odontogramme.
- **Liens :** rendez-vous, traitements, paiements, assistant vocal.

### 4.7 Traitements dentaires · Phase 1, devis en phase 2

- **Objectif et besoin :** suivre les soins en plusieurs séances et leur prix.
- **Utilisateurs :** médecin ; secrétaire sur les montants.
- **Fonctions :** catalogue d’actes (code, tarif, durée, cotation CNAM), plan de traitement, priorité, séances, devis imprimable, prothèses au laboratoire.
- **Données :** acte, dents, faces, statut (proposé, accepté, en cours, terminé, abandonné), prix convenu, remise.
- **Règles :** R15 le prix est figé à l’acceptation, même si le catalogue change. R16 la facturation suit l’avancement choisi : à l’acte, à la séance ou en échéancier.
- **Liens :** odontogramme, rendez-vous, paiements, stocks.

### 4.8 Odontogramme interactif · Phase 1

- **Objectif et besoin :** voir l’état de la bouche et désigner une dent en un clic.
- **Utilisateurs :** médecin.
- **Fonctions :** numérotation FDI (11 à 48, 51 à 85), dentitions permanente, lactéale et mixte, 5 faces, états (carie, obturation, couronne, traitement canalaire, absente, implant, bridge, à extraire), sélection multiple, historique par dent.
- **Données :** événements par dent : dent, faces, état ou acte, existant ou prévu ou réalisé, date, auteur.
- **Règles :** R17 le schéma se calcule à partir des événements, sans écraser le passé. R18 état initial, prévu et réalisé se distinguent par motif et légende, pas seulement par couleur.
- **Liens :** consultations, traitements.

### 4.9 Rendez-vous · Phase 1

- **Objectif et besoin :** remplir l’agenda sans conflit et suivre l’attente.
- **Utilisateurs :** médecin, secrétaire.
- **Fonctions :** vues jour et semaine, glisser-déposer, durée par type, récurrence des séances, blocage (congé, pause), liste d’attente, liste de rappels, statuts.
- **Données :** patient, praticien, fauteuil, début, durée, type, statut, source.
- **Règles :** R19 statuts : prévu, confirmé, arrivé, au fauteuil, terminé, absent, annulé. R20 chevauchement interdit sauf « urgence » confirmée. R21 une annulation garde son motif. R22 horaires d’été, Ramadan et jours fériés paramétrables.
- **Liens :** patients, consultations, tableaux de bord.

### 4.10 Ordonnances · Phase 1

- **Objectif et besoin :** prescrire en moins d’une minute, lisiblement.
- **Utilisateurs :** médecin.
- **Fonctions :** modèles par situation, liste de médicaments du cabinet, posologie, PDF A5 ou A4, duplication, annulation.
- **Données :** patient, médicaments, dosage, forme, posologie, durée, date, médecin.
- **Règles :** R23 alerte si une allergie déclarée correspond ; le médecin décide. R24 une ordonnance imprimée est figée : correction par annulation et nouvelle version. R25 aucune posologie proposée automatiquement par IA.
- **Liens :** dossier, documents.

### 4.11 Documents et radiographies · Phase 1 simple

- **Objectif et besoin :** regrouper clichés, consentements et courriers.
- **Utilisateurs :** médecin ; secrétaire pour l’administratif.
- **Fonctions :** glisser-déposer, scanner, visionneuse avec zoom et contraste, lien à une dent, comparaison avant et après ; DICOM et capteur en phase 2.
- **Données :** type, catégorie, fichier, taille, empreinte SHA-256, dent, date, auteur.
- **Règles :** R26 fichiers hors de la base, hors dossier public, servis après contrôle des droits. R27 types et taille vérifiés ; l’original n’est jamais modifié.
- **Liens :** patients, consultations, sauvegarde.

### 4.12 Paiements et notes d’honoraires · Phase 1

- **Objectif et besoin :** savoir qui doit combien et fermer la caisse juste.
- **Utilisateurs :** médecin, secrétaire.
- **Fonctions :** encaissement total ou partiel, avance, échéancier, espèces, chèque (numéro, banque, échéance), carte, virement, reçu, note d’honoraires, avoir, clôture de caisse, liste des impayés.
- **Données :** lignes facturées, taxes, timbre, montant, mode, date, encaisseur, affectation.
- **Règles :** R28 montants entiers en millimes. R29 numérotation continue sans trou. R30 un paiement n’est jamais supprimé : contre-écriture motivée. R31 solde = total facturé moins paiements affectés moins avoirs. R32 TVA, timbre et mentions paramétrables, validés par le comptable.
- **Liens :** actes, patients, statistiques.

### 4.13 Dépenses · Phase 2

- **Objectif et besoin :** approcher le résultat du cabinet sans faire de comptabilité.
- **Utilisateurs :** médecin ; saisie par la secrétaire sur option.
- **Fonctions :** saisie, catégories, justificatif, récurrence, export Excel pour le comptable.
- **Données :** date, fournisseur, catégorie, montant, TVA, mode, pièce.
- **Règles :** R33 toute modification est tracée.
- **Liens :** stocks, statistiques.

### 4.14 Statistiques · Base en phase 1

- **Objectif et besoin :** piloter avec peu d’indicateurs fiables.
- **Utilisateurs :** médecin.
- **Fonctions :** encaissé, facturé, impayés, nouveaux patients, actes fréquents, taux d’absence, occupation, dépenses ; filtres par période et praticien ; export.
- **Données :** calculées à la demande.
- **Règles :** R34 distinguer toujours facturé et encaissé. R35 les annulations sont exclues et comptées à part.
- **Liens :** paiements, rendez-vous, traitements, dépenses.

### 4.15 Assistant vocal · Phase 3

Voir la section 5.

### 4.16 Stocks dentaires · Phase 2, optionnel

- **Objectif et besoin :** éviter les ruptures et les produits périmés.
- **Utilisateurs :** médecin, secrétaire ou assistante.
- **Fonctions :** articles, entrées, sorties, inventaire, seuils, péremption, fournisseurs, lots d’implants.
- **Données :** article, unité, quantité, seuil, lot, date de péremption, mouvements.
- **Règles :** R36 le stock résulte des mouvements. R37 pas de décompte automatique par acte au départ, trop contraignant. R38 le lot d’un implant posé est lié au patient.
- **Liens :** dépenses, traitements.

### 4.17 Paramètres du cabinet · Phase 1

- **Objectif et besoin :** adapter sans développeur.
- **Utilisateurs :** médecin.
- **Fonctions :** identité, matricule fiscal, numéro d’ordre, en-têtes, horaires, catalogue d’actes, modèles, taxes, sauvegardes.
- **Données :** document de configuration versionné.
- **Règles :** R39 un changement ne modifie jamais les documents déjà émis.
- **Liens :** tous.

### 4.18 Sauvegarde et restauration · Phase 1

- **Objectif et besoin :** survivre à une panne, un vol ou un rançongiciel.
- **Utilisateurs :** médecin ; technicien encadré.
- **Fonctions :** sauvegarde planifiée et manuelle, chiffrement, copie externe, vérification, restauration guidée.
- **Données :** date, taille, empreinte, destination, résultat.
- **Règles :** R40 alerte bloquante à l’ouverture si aucune sauvegarde réussie depuis 24 h. R41 test de restauration chaque trimestre.
- **Liens :** base, fichiers, audit.

### 4.19 Journal d’audit · Phase 1

- **Objectif et besoin :** prouver qui a consulté ou modifié quoi.
- **Utilisateurs :** médecin.
- **Fonctions :** recherche par patient, utilisateur, action et période ; export.
- **Données :** auteur, action, ressource, date, poste, champs modifiés.
- **Règles :** R42 journal en ajout seul, sans écran de modification. R43 aucun mot de passe ni texte médical complet dans le journal.
- **Liens :** tous.

## 5. Assistant vocal intelligent

L’assistant produit un **brouillon** ; seul le dentiste enregistre. La transcription doit être locale, et sa qualité sur la parole réelle des cabinets doit être prouvée avant d’être promise.

### Parcours

1. Ouvrir une consultation : le patient est ainsi choisi sans ambiguïté.
2. Appuyer pour enregistrer ; un voyant et un chronomètre restent visibles. Pause et annulation possibles.
3. Transcrire sur le serveur du cabinet.
4. Corriger avec un lexique dentaire et les noms de médicaments du cabinet.
5. Répartir en motif, observations, diagnostic, traitement, suivi.
6. Afficher la transcription brute à côté de la fiche ; signaler les passages incertains, les dents, les chiffres et les négations.
7. Modifier, puis « Valider et enregistrer ».

### Choix techniques

| Option | Avantages | Limites | Décision |
| --- | --- | --- | --- |
| Whisper local (faster-whisper ou whisper.cpp) | Hors ligne, aucune donnée sortante | Matériel plus puissant ; dialecte à tester | Retenue |
| API cloud de transcription | Mise en œuvre rapide, souvent précise | Transfert à l’étranger, Internet, coût, dépendance | Écartée par défaut |
| Reconnaissance vocale du navigateur | Gratuite | Peut envoyer l’audio à un tiers | Interdite |

**Structuration.** Commencer par des mots-clés dictés (« motif », « diagnostic », « suivi ») et des règles. Ajouter ensuite un petit modèle de langage local seulement s’il gagne nettement du temps. Sa consigne : reclasser les phrases dites, sans rien ajouter. Une rubrique non dictée reste vide.

**Prototype obligatoire avant la phase 3.** Enregistrer 2 à 3 heures de dictées fictives par plusieurs dentistes : français, arabe tunisien, mélange des deux, bruit de turbine et d’aspiration, masque. Seuils proposés : moins de 10 % de mots erronés en français et plus de 98 % de numéros de dents exacts. Si le dialecte mélangé échoue, proposer la dictée en français seulement.

**Matériel.** Micro-casque ou micro directionnel. Un GPU sur le serveur est probablement nécessaire ; le dimensionner après le prototype.

### Recherche dans les dossiers

« Affiche-moi les traitements précédents de ce patient » est traduit en une **intention prédéfinie** (traitements, dernière visite, ordonnances, historique d’une dent, solde). L’application exécute alors sa requête habituelle, avec les droits de l’utilisateur, et affiche les enregistrements d’origine. Le modèle ne génère jamais de requête MongoDB et ne résume pas de mémoire.

### Règles et risques

- Aucun diagnostic proposé, déduit ou validé automatiquement.
- Aucune commande vocale ne supprime, ne valide ou n’encaisse.
- L’audio est supprimé après validation ; un brouillon non traité expire après 7 jours.
- Le patient est informé si sa voix risque d’être captée.
- Un service externe exigerait une analyse juridique, l’autorisation INPDP de transfert et un contrat de sous-traitance. Retirer le nom ne suffit pas à anonymiser une dictée.

| Risque | Parade |
| --- | --- |
| Mauvaise dent ou négation perdue (« pas d’allergie ») | Surlignage et relecture obligatoire |
| Texte inventé sur un silence | Détection de voix, comparaison avec la transcription brute |
| Note rattachée au mauvais patient | Identité affichée en grand, enregistrement lié à la consultation |
| Validation machinale | Rubriques incertaines à confirmer une par une |

## 6. Interfaces et navigation

Une barre latérale fixe, une recherche patient toujours accessible (Ctrl+K) et au plus deux niveaux de navigation suffisent.

- **Menu médecin :** Aujourd’hui, Patients, Agenda, Caisse, Statistiques, Paramètres.
- **Menu secrétaire :** Aujourd’hui, Patients, Agenda, Caisse.
- **Dossier patient :** onglets Résumé, Consultations, Odontogramme, Ordonnances, Documents, Paiements.

### Règles d’interface communes

- Fond clair, une couleur principale, texte d’au moins 14 px, une seule action principale par écran.
- Succès : message bref (« Rendez-vous enregistré »). Erreur : près du champ, avec la correction attendue.
- Confirmation seulement pour une action difficile à annuler, avec le nom du patient et la conséquence.
- Brouillons enregistrés automatiquement ; avertissement avant de quitter un formulaire modifié.
- Perte du réseau : bandeau « Serveur injoignable » et aucune fausse confirmation.
- Modification simultanée : « Cette fiche a été modifiée par un autre poste. Recharger ? »

### Écran par écran

**Connexion.** Composants : logo, nom du cabinet, identifiant, mot de passe. Boutons : Se connecter, Afficher le mot de passe. Messages : « Identifiant ou mot de passe incorrect », « Compte bloqué 15 minutes ».

**Tableau de bord médecin.** Composants : prochain patient avec alertes, agenda du jour, salle d’attente, brouillons, recettes masquables. Boutons : Ouvrir le dossier, Démarrer, Nouveau RDV. Filtre : praticien. Messages : « Aucune sauvegarde depuis 24 h ».

**Tableau de bord secrétaire.** Composants : tableau des RDV (heure, patient, statut, solde), file d’attente, à encaisser, à rappeler. Boutons : Arrivé, Encaisser, Nouveau patient, Nouveau RDV. Messages : « Patient signalé au dentiste ».

**Liste des patients.** Tableau : numéro, nom, âge, téléphone, dernière visite, prochain RDV, solde. Filtres : actifs ou archivés, avec solde, sans visite depuis 6 ou 12 mois. Actions : ouvrir, RDV, encaisser. Message vide : « Aucun patient. Créer “Ben…” ? »

**Création d’un patient.** Formulaire en une page : identité, contact, couverture, responsable légal si mineur, champs facultatifs repliés. Boutons : Enregistrer, Enregistrer et donner un RDV, Annuler. Messages : « Téléphone invalide », « Un patient semblable existe » avec Ouvrir ou Créer quand même.

**Dossier médical.** En-tête : nom, âge, numéro, alertes rouges avec icône et texte, solde. Résumé : antécédents, traitements en cours, plan, dernière visite. Boutons : Nouvelle consultation, Ordonnance, Ajouter un document. Messages : « Antécédents non revus depuis plus d’un an ».

**Historique des consultations.** Liste chronologique : date, praticien, dents, actes, extrait. Filtres : période, dent, acte, praticien. Actions : lire, addendum, imprimer. Message : « Consultation validée : ajoutez un addendum ».

**Nouvelle consultation.** Gauche : rubriques motif, observations, diagnostic, traitement, suivi. Droite : odontogramme et dernières visites. Tableau des actes (dent, face, acte, prix). Boutons : Dicter, Modèle, Ordonnance, Enregistrer le brouillon, Valider. Messages : « Valider ? Le texte ne sera plus modifiable », « Acte sans dent sélectionnée ».

**Odontogramme.** Schéma FDI, palette d’états, légende, panneau d’historique de la dent. Filtres : initial, prévu, réalisé ; date. Actions : sélectionner dents et faces, ajouter un état ou un acte, annuler avant validation. Message : « Dent notée absente : confirmer l’acte ? »

**Calendrier.** Vues jour et semaine, colonnes par praticien ou fauteuil, panneau de détail. Formulaire : patient, type, date, heure, durée, note administrative. Filtres : praticien, statut. Actions : créer au clic, déplacer, annuler. Messages : « Créneau déjà occupé », « Déplacer le RDV de … à 15 h 30 ? »

**Paiements.** Tableau : date, patient, note, total, payé, reste, mode. Formulaire : montant, mode, champs chèque, actes réglés. Filtres : période, mode, impayés, chèques à échéance. Boutons : Encaisser, Reçu, Note d’honoraires, Clôturer la caisse. Messages : « Montant supérieur au solde : enregistrer une avance ? », « Annulation : motif obligatoire ».

**Ordonnances.** Tableau des ordonnances passées ; formulaire ligne par ligne avec modèles ; aperçu. Filtres : patient, date. Boutons : Ajouter un médicament, Valider et imprimer, Dupliquer, Annuler. Messages : « Allergie déclarée à la pénicilline », « Posologie manquante ».

**Assistant vocal.** Bouton micro, niveau sonore, chronomètre, transcription brute, fiche structurée. Boutons : Pause, Arrêter, Recommencer, Insérer dans la consultation, Supprimer. Messages : « Micro non autorisé », « Transcription impossible : l’audio est conservé pour réessayer ».

**Paramètres.** Onglets : Cabinet, Utilisateurs, Horaires, Actes et tarifs, Modèles, Facturation, Sauvegarde, Journal. Tableaux avec ajouter, modifier, désactiver. Boutons : Sauvegarder maintenant, Vérifier, Restaurer. Messages : restauration confirmée par mot de passe et saisie du mot RESTAURER.

## 7. Architecture technique et diagrammes UML

Une application web servie par un seul serveur local est le choix le plus simple à installer, mettre à jour et sécuriser. L’architecture est un monolithe modulaire : un module par domaine, sans microservices.

| Couche | Choix | Raison |
| --- | --- | --- |
| Interface | React, Vite, Tailwind, React Router, TanStack Query, React Hook Form, Zod | Formulaires rapides, cache et validation partagée |
| Serveur | Node.js LTS, Express, API REST `/api/v1` | Imposé ; sert aussi le build React |
| Données | MongoDB Community, Mongoose, replica set à un nœud | Les transactions exigent un replica set |
| Fichiers | Dossier chiffré hors racine web | Base légère, sauvegarde simple |
| PDF | Gabarits HTML rendus par Chromium (Playwright ou Puppeteer) | Mise en page fidèle, arabe correct |
| Graphiques | Recharts | Suffisant et intégré à React |
| Voix | Service local séparé, file de tâches | Un calcul lourd ne bloque pas l’API |
| Temps réel | Server-Sent Events | Salle d’attente mise à jour sans complexité |

**Point à ne pas manquer :** le micro du navigateur et l’installation PWA exigent HTTPS sur le réseau local. Prévoir un certificat interne installé sur chaque poste.

### Diagramme de classes

*Diagram: Le patient est au centre du modèle (diagramme de classes UML · 11 classes)*

Utilisateur\
RendezVous\
DossierMedical\
Consultation\
Patient\
Document\
Traitement\
NoteHonoraires\
Paiement\
EvenementDentaire\
Ordonnance\
nom, identifiant\
rôle, actif\
seConnecter()\
début, durée\
type, statut\
annuler(motif)\
allergies, antécédents\
traitements en cours\
alertes()\
date, motif, diagnostic\
statut, addenda\
valider()\
numéro, nom, naissance\
téléphones, couverture\
solde()\
catégorie, fichier\
empreinte, clinique\
ouvrir()\
acte, dents, prix figé\
statut, séances\
avancer()\
numéro, lignes\
taxe, timbre, total\
emettreAvoir()\
montant, mode, date\
affectations\
contrePasser(motif)\
dent, faces\
état, phase, date\
lignes, date, statut\
genererPDF()\
1 — \*\
\* — 1\
1 — 1\
\* — 1\
1 — \*\
1 — \*\
1 — \*\
1 — \*\
\* — 1\
\* — \*\
1 — \*

Les multiplicités se lisent de gauche à droite ou de haut en bas ; une consultation peut produire plusieurs ordonnances.

### Séquence 1 : de l’arrivée à l’encaissement

*Diagram: La validation du médecin alimente directement la caisse (séquence UML · arrivée à encaissement)*

Secrétaire\
API\
Médecin\
MongoDB\
1\. Patient arrivé\
2\. Statut : arrivé\
3\. Salle d'attente à jour\
4\. Ouvre le dossier\
5\. Droit vérifié, lecture et audit\
6\. Valide la consultation\
7\. Transaction : note, dents, actes\
8\. Actes à encaisser\
9\. Paiement et clé unique\
10\. Paiement et numéro de reçu\
11\. Reçu PDF

Aucune ressaisie : les actes validés au fauteuil arrivent à l’accueil sans la note médicale.

La connexion suit le même principe : l’API vérifie le mot de passe haché, crée une session, pose le cookie et journalise l’événement.

### Séquence 2 : dictée d’une consultation

*Diagram: Rien n'est enregistré sans validation du dentiste (séquence UML · dictée et validation)*

Médecin\
Interface\
API\
Service vocal local\
1\. Démarre la dictée\
2\. Audio en HTTPS\
3\. File de transcription\
4\. Texte et rubriques\
5\. Brouillon et doutes\
6\. Corrige et valide\
7\. Enregistre la note\
8\. Confirmé, audio effacé

Si la transcription échoue, l’audio reste en brouillon et la saisie au clavier reste possible.

## 8. Modèle de données MongoDB

On référence par `ObjectId` tout ce qui grandit ou se consulte seul, et on embarque les petites listes propres à un document. Seules duplications voulues : les libellés et prix figés sur les pièces émises.

Conventions : tous les documents portent `createdAt`, `updatedAt`, `createdBy` et `version` (contrôle des modifications simultanées). L’astérisque marque un champ obligatoire. Les montants sont des entiers en millimes, les dates en UTC.

| Collection | Champs principaux et types | Références | Index |
| --- | --- | --- | --- |
| users | username\* String, passwordHash\* String, fullName\* String, role\* Enum, active\* Boolean | aucune | username unique |
| sessions | tokenHash\* String, userId\* ObjectId, expiresAt\* Date | users | tokenHash unique ; TTL |
| patients | fileNumber\* Int, lastName\* String, firstName\* String, searchName\* String, birthDate Date, phones\* \[String\], guardian Object, coverage Object, archivedAt Date | users | fileNumber unique ; searchName ; phones |
| medicalRecords | patientId\*, allergies \[Object\], conditions \[Object\], medications \[Object\], notes String, reviewedAt Date | patients (1 à 1) | patientId unique |
| consultations | patientId\*, doctorId\*, date\* Date, reason String, observations, diagnosis, followUp String, status\* Enum, addenda \[Object\] | patients, users, appointments | patientId + date ; status |
| dentalTreatments | patientId\*, procedureId\*, label\* String, teeth \[Int\], surfaces \[String\], status\* Enum, price\* Long, sessions \[Object\] | consultations, procedures | patientId + status |
| toothEvents | patientId\*, tooth\* Int, surfaces \[String\], condition\* Enum, phase\* Enum, date\* Date | consultations, dentalTreatments | patientId + tooth + date |
| procedures | code\* String, label\* String, defaultPrice\* Long, duration Int, cnamCode String, active Boolean | aucune | code unique |
| appointments | patientId, doctorId\*, chair String, start\* Date, end\* Date, type\* Enum, status\* Enum, cancelReason String | patients, users | doctorId + start ; patientId |
| prescriptions | patientId\*, doctorId\*, date\* Date, lines\* \[Object\], status\* Enum, pdfId | patients, consultations, documents | patientId + date |
| documents | patientId, category\* Enum, path\* String, mime\* String, size\* Long, sha256\* String, clinical\* Boolean | patients, consultations | patientId + category |
| invoices | number\* String, patientId\*, lines\* \[Object\], tax Long, stamp Long, total\* Long, status\* Enum | patients, dentalTreatments | number unique ; status |
| payments | patientId\*, amount\* Long, method\* Enum, date\* Date, cheque Object, allocations \[Object\], reversalOf ObjectId, idempotencyKey\* String | invoices | date ; patientId ; idempotencyKey unique |
| expenses | date\* Date, category\* Enum, amount\* Long, supplier String, documentId | documents | date + category |
| inventory | name\* String, unit\* String, minQty Int, lots \[Object\], quantity\* Int | aucune | name ; lots.expiry |
| stockMovements | itemId\*, type\* Enum, qty\* Int, date\* Date | inventory, patients | itemId + date |
| transcriptions | consultationId\*, rawText String, structured Object, status\* Enum, expiresAt Date | consultations | consultationId ; TTL sur brouillons |
| auditLogs | at\* Date, userId, action\* String, resource\* String, resourceId, patientId, ip String, fields \[String\] | users, patients | patientId + at ; userId + at |
| settings, counters, backups | configuration, séquences de numérotation, résultats de sauvegarde | aucune | clé unique |

La collection des dossiers reste séparée des patients pour que la secrétaire ne la charge jamais. La phase 2 ajoute `labOrders` (commandes au prothésiste).

### Exemples fictifs

```json
// patients
{ "_id": "ObjectId('66a000000000000000000001')", "fileNumber": 1042,
  "firstName": "Yasmine", "lastName": "Exemple", "searchName": "exemple yasmine",
  "birthDate": "1991-03-14", "phones": ["+216 00 000 000"],
  "coverage": { "type": "CNAM", "number": "FICTIF-0001" }, "archivedAt": null }
```

```json
// consultations
{ "_id": "ObjectId('66a000000000000000000002')",
  "patientId": "ObjectId('66a000000000000000000001')",
  "doctorId": "ObjectId('66a000000000000000000009')",
  "date": "2026-12-21T09:30:00Z", "reason": "Douleur au froid",
  "observations": "Carie occlusale sur 36", "diagnosis": "Saisi par le dentiste",
  "followUp": "Contrôle dans 2 semaines", "status": "validated", "addenda": [] }
```

```json
// payments : 60,000 DT en espèces
{ "patientId": "ObjectId('66a000000000000000000001')", "amount": 60000,
  "method": "cash", "date": "2026-12-21T10:05:00Z",
  "allocations": [{ "invoiceId": "ObjectId('66a000000000000000000003')", "amount": 60000 }],
  "idempotencyKey": "demo-7f3a" }
```

## 9. Backend et API REST

Le code est organisé par domaine : route, validation, contrôleur, service, modèle. Les règles métier vivent dans les services et les contrôleurs restent minces.

```text
server/src/
  app.ts  server.ts  config/
  middlewares/  requestId, security, session, csrf, authorize, validate, upload, audit, error
  modules/
    auth/ users/ patients/ medical-records/ consultations/ treatments/ odontogram/
    appointments/ prescriptions/ documents/ billing/ expenses/ inventory/
    statistics/ voice/ settings/ backup/ audit/
      *.routes  *.controller  *.service  *.schema (Zod)  *.model (Mongoose)
  shared/  errors, money, dates, permissions, pdf
  jobs/    backup, reminders, transcription
tests/
```

- **Chaîne d’une requête :** identifiant, en-têtes de sécurité, limite de débit, session, CSRF, permission, validation, contrôleur, audit, gestion d’erreur.
- **Validation :** schémas Zod en liste blanche, champs inconnus refusés, opérateurs MongoDB filtrés.
- **Erreurs :** format unique `{ code, message, fields, requestId }` ; codes 400, 401, 403, 404, 409 (conflit), 422 (règle métier), 500 sans détail technique.
- **Listes :** pagination, tri et filtres par paramètres.
- **Argent :** transaction et clé d’idempotence contre le double clic.

### Endpoints

M = médecin, S = secrétaire. Les chemins commencent par `/api/v1`.

| Méthodes et chemin | Rôle de l’endpoint | Autorisés |
| --- | --- | --- |
| POST /auth/login, /auth/logout, /auth/unlock ; GET /auth/me | Session | M S (login public) |
| GET, POST /users ; PATCH /users/:id | Comptes | M |
| GET, POST /patients ; GET, PATCH /patients/:id | Fiche administrative | M S |
| POST /patients/:id/archive ; POST /patients/import | Archivage, import | M |
| GET, PATCH /patients/:id/medical-record | Dossier médical | M |
| GET, POST /patients/:id/consultations ; GET, PATCH /consultations/:id | Consultations (PATCH sur brouillon) | M |
| POST /consultations/:id/validate, /addenda | Validation, addendum | M |
| GET, POST /patients/:id/treatments ; PATCH /treatments/:id | Plan et actes | M |
| GET /billing/pending-acts | Actes à encaisser, sans note clinique | M S |
| GET, POST /patients/:id/tooth-events | Odontogramme | M |
| GET, POST /appointments ; PATCH /appointments/:id | Agenda | M S |
| POST /appointments/:id/status ; GET /events | Statut, temps réel | M S |
| GET, POST /patients/:id/prescriptions ; POST /prescriptions/:id/cancel | Ordonnances | M |
| GET /prescriptions/:id/pdf | Impression | M, S sur option |
| GET, POST /patients/:id/documents ; GET /documents/:id/content | Fichiers, filtrés selon le champ clinical | M S |
| GET, POST /invoices ; GET /invoices/:id/pdf | Notes d’honoraires | M S |
| GET, POST /payments | Encaissements | M S |
| POST /payments/:id/reverse ; POST /invoices/:id/credit | Annulation, avoir | M |
| POST /cash-closings | Clôture de caisse | M S |
| GET, POST /expenses ; PATCH /expenses/:id | Dépenses | M, S sur option |
| GET, POST /inventory ; POST /inventory/:id/movements | Stocks | M S |
| GET /statistics/:report | Indicateurs | M |
| POST /consultations/:id/transcriptions ; GET /transcriptions/:id ; POST /assistant/query | Voix et recherche | M |
| GET /procedures, /settings/public | Catalogue et en-têtes | M S |
| POST, PATCH /procedures ; PATCH /settings | Configuration | M |
| GET, POST /backups ; POST /backups/:id/verify, /restore | Sauvegarde | M |
| GET /audit-logs | Journal | M |

Aucune route DELETE n’existe sur les données médicales ou financières.

## 10. Sécurité, confidentialité et conformité

Une application locale n’est pas automatiquement conforme. Des formalités auprès de l’INPDP sont à accomplir **avant** de traiter des données de santé, et un juriste doit valider le dispositif.

### Mesures techniques

| Sujet | Exigence |
| --- | --- |
| Mots de passe | Hachage Argon2id ; 12 caractères recommandés |
| Sessions | Côté serveur, cookie HttpOnly, Secure, SameSite=Strict ; révocables ; préférées aux JWT |
| Accès | Permissions vérifiées à chaque requête, y compris sur les fichiers |
| API | HTTPS, CSRF, limite de débit, validation stricte, en-têtes Helmet |
| Base | Authentification activée, écoute sur localhost uniquement |
| Stockage | Disque du serveur chiffré (BitLocker) ; clé de récupération gardée hors du poste |
| Sauvegardes | Chiffrées, copie hors cabinet, au moins une copie hors ligne |
| Fichiers | Noms aléatoires, contrôle du type réel, antivirus, aucun lien public |
| Suppressions | Archivage, contre-écritures, double confirmation |
| Accès non autorisés | Blocage, alerte au médecin, pare-feu, Wi-Fi patients séparé |
| Maintenance | Aucun accès permanent du prestataire ; intervention autorisée et journalisée |

### Cadre tunisien (état recherché le 26 décembre 2026)

La loi organique n° 2004-63 et la délibération INPDP n° 4 du 5 septembre 2018 sur les données de santé encadrent le cabinet. Un [guide pour les médecins publié par le Conseil de l’Europe](https://rm.coe.int/protection-des-donnees-personnelles-guide-pratique-a-destination-des-m/1680a8dd33) en tire les points suivants :

- déclaration **et** autorisation préalable de l’INPDP pour les données de santé ;
- désignation d’un chargé de la protection des données et tenue d’un registre des traitements ;
- information des patients (affiche ou notice) et réponse aux demandes de droits sous un mois ;
- conservation préconisée : 20 ans après la dernière consultation, avec des règles propres aux mineurs et aux décès ;
- sauvegarde au moins hebdomadaire, copies mensuelles sur 12 mois, hors du cabinet ;
- verrouillage après 30 minutes au plus ; personnel administratif sans accès global aux dossiers ;
- contrat de sous-traitance avec l’éditeur ou le mainteneur ;
- incident informatique à signaler à l’agence nationale de sécurité informatique ; notification à l’INPDP recommandée.

Le transfert de données à l’étranger exige l’autorisation de l’INPDP (article 52). Cela vise aussi un cloud, une IA externe ou un support distant hébergé hors de Tunisie.

Une [proposition de loi organique](https://www.levellers.ai/what-is/ai-regulation-tunisia) (n° 095/2025) doit moderniser ce cadre ; elle était encore en commission en juin 2026. Des sources en ligne se contredisent sur son avancement : **à vérifier au Journal officiel** avant développement et avant vente.

### Facturation électronique

La loi de finances 2026 a étendu la facture électronique aux prestations de services, et les notes d’honoraires des professions libérales [y sont assimilées](https://www.efatourti.tn/faq/). La loi de finances 2027 [reporte les sanctions au 1er janvier 2028](https://www.tunisienumerique.com/facturation-electronique-en-tunisie-ce-qui-va-changer-avec-la-loi-de-finances-2027/), sans supprimer l’obligation.

Conséquence : prévoir dès le modèle de données le format TEIF, la signature TunTrust et une file d’envoi vers El Fatoora. C’est la seule fonction qui exige Internet ; les soins restent hors ligne. Ne transmettre que les mentions requises, sans détail clinique superflu. Faire confirmer par un expert-comptable le calendrier, la TVA applicable et le timbre.

### Restauration

1. Isoler le serveur en cas d’attaque et conserver les traces.
2. Préparer une machine saine avec la même version de l’application.
3. Choisir la dernière sauvegarde vérifiée et fournir la clé de récupération.
4. Restaurer la base, puis les fichiers et la configuration.
5. Contrôler les nombres de patients, la dernière consultation, la caisse et un échantillon de fichiers.
6. Ressaisir la période perdue, consigner l’incident, faire les notifications utiles.

## 11. Fonctionnement local et déploiement

Un mini-PC dédié fait serveur ; les autres postes n’ont besoin que d’un navigateur. Il est branché sur onduleur, en réseau filaire, et personne ne travaille dessus.

**Matériel indicatif :** processeur récent 6 cœurs, 16 Go de RAM, SSD de 1 To, disque externe pour les sauvegardes. La voix peut exiger un GPU et 32 Go.

### Installation

1. Installer Windows à jour, activer le chiffrement du disque et l’antivirus.
2. Installer l’application par un installateur unique qui ajoute Node.js et MongoDB.
3. Activer l’authentification MongoDB, le replica set à un nœud et les services Windows à démarrage automatique avec relance sur échec.
4. Réserver une adresse IP fixe sur le routeur et un nom (`cabinet.local` ou DNS du routeur).
5. Installer le certificat du cabinet sur chaque poste ; ouvrir le seul port HTTPS sur le réseau privé.
6. Ouvrir l’adresse dans Chrome ou Edge et installer la PWA.
7. Créer les comptes, importer les patients, tester une sauvegarde **et** sa restauration.

Aucun port n’est ouvert vers Internet. Sans Internet, tout fonctionne sauf les envois externes, mis en file d’attente.

### Sauvegardes et pannes

| Élément | Règle proposée |
| --- | --- |
| Base | `mongodump` avec oplog toutes les 4 h |
| Fichiers | Copie incrémentale toutes les 4 h |
| Rétention | 14 quotidiennes, 8 hebdomadaires, 12 mensuelles au moins |
| Destinations | Disque externe ou NAS, plus support chiffré conservé hors cabinet |
| Serveur en panne | Restaurer sur un PC de secours en moins de 2 h |

Ces copies ne remplacent pas l’archivage de 20 ans, assuré par la base et ses sauvegardes successives.

### Mises à jour

Paquet signé, appliqué hors consultation : sauvegarde automatique, migration de base versionnée, contrôle de santé, retour arrière en cas d’échec. Les postes se mettent à jour en rechargeant la page. Suivre aussi les correctifs de Windows, Node.js et MongoDB, et vérifier la licence MongoDB avant commercialisation.

### Web local ou Electron

| Critère | Web local + PWA | Electron |
| --- | --- | --- |
| Mise à jour | Sur le serveur seulement | Sur chaque poste |
| Poids | Léger | Application lourde par poste |
| Matériel (capteur, scanner) | Accès limité | Accès étendu |
| Sécurité | Protections du navigateur | Surface plus large à maîtriser |
| Certificat local | Nécessaire | Nécessaire aussi pour chiffrer le réseau |

**Décision :** web local avec PWA. Réévaluer Electron, ou un petit agent local, seulement si un capteur radiographique l’impose.

## 12. Roadmap, complexité et risques

Le MVP demande environ 3 à 4 mois à une équipe de 2,5 équivalents temps plein. L’ensemble représente 82 à 116 semaines-personne, estimation à affiner après les observations en cabinet.

| Phase | Contenu | Dépendances | Validation | Effort (semaines-personne) |
| --- | --- | --- | --- | --- |
| 1. MVP | Modules marqués phase 1 au § 2 | Entretiens, maquettes testées, avis juridique | Cabinet pilote 4 semaines ; aucune perte de données ; restauration réussie ; tests de permissions passés | 30 à 40 |
| 2. Gestion dentaire avancée | Devis, laboratoire, CNAM, dépenses, stocks, relances, El Fatoora | MVP stable, formulaires et règles confirmés | Devis à caisse sans ressaisie ; totaux validés par le comptable | 22 à 30 |
| 3. Voix et IA | Dictée, structuration, recherche | Prototype réussi, matériel, avis juridique | Seuils du § 5 atteints ; dictée plus rapide que la saisie | 14 à 22 |
| 4. Commercialisation | Installateur, licences, multi-cabinets, support, audit de sécurité, optimisation | 3 à 5 cabinets satisfaits | Installation en moins de 2 h ; test d’intrusion sans faille critique | 16 à 24 |

La conformité El Fatoora peut devoir remonter en phase 1 selon le calendrier confirmé par le comptable.

### Complexité par module

| Niveau | Modules |
| --- | --- |
| Faible | Paramètres, dépenses, tableaux de bord |
| Moyenne | Patients, dossier, consultations, ordonnances, documents, stocks, statistiques, audit |
| Élevée | Agenda, odontogramme, paiements et notes, permissions, sauvegarde, installation |
| Très élevée | Assistant vocal en dialecte mélangé, capteurs DICOM, El Fatoora |

### Risques et solutions

| Risque | Impact | Solution |
| --- | --- | --- |
| Adoption faible au fauteuil | Élevé | Tester les maquettes avec 3 cabinets ; compter les clics |
| Périmètre qui enfle | Élevé | MVP figé ; demandes classées pour la phase 2 |
| Panne, vol, rançongiciel | Critique | Sauvegardes hors ligne et restauration testée |
| Non-conformité légale | Critique | Juriste et comptable dès la phase 1 |
| Transcription insuffisante | Élevé | Prototype avec critère d’arrêt |
| Erreur de patient ou de dent | Critique | Identité visible, confirmation, relecture |
| Réseau ou certificat mal installé | Moyen | Installateur, diagnostic intégré, nom fixe |
| Reprise des anciennes données | Moyen | Import avec aperçu et rapport d’erreurs |
| Dépendance à un seul développeur | Moyen | Documentation, tests, code versionné |

### Décisions à prendre avant de démarrer

- [ ] Un ou plusieurs dentistes par cabinet ?
- [ ] Produit pour un seul client ou à commercialiser ?
- [ ] La CNAM est-elle indispensable au cabinet pilote ?
- [ ] Quels capteurs radio et scanners faut-il prendre en charge ?
- [ ] La secrétaire peut-elle réimprimer les ordonnances ?
