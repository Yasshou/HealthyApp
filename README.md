# Mon Plan Repas 🥗💪

Application web (PWA) **Nutrition + Musculation**, en français, qui marche sur téléphone, même hors ligne : plan de repas **halal**, profil et calcul des calories, bibliothèque d'exercices, programmes et suivi des séances. Aucun serveur, aucun compte : tout reste sur votre appareil.

---

## 📁 Contenu du dossier

| Fichier | Rôle |
|---|---|
| `index.html` | La page de l'application |
| `css/styles.css` | Le design (couleurs en haut du fichier, mode clair et sombre) |
| `js/aliments.js` | **La base d'aliments** et le menu « Jour type » : ajoutez vos aliments ici |
| `js/dates.js` | Dates LOCALES : « aujourd'hui », début/fin de jour, semaine du lundi 00:00 au dimanche 23:59:59 (utilisé partout) |
| `js/application.js` | Numéro de version, « Rechercher les mises à jour », « Quoi de neuf ? », réinitialisation complète (Zone de danger), écran de bienvenue |
| `js/nutrition.js` | Le journal nutrition : 4 repas, jours glissés (hier / demain), fenêtre d'ajout d'aliment, portions, objectifs Guidé / Personnalisé, fusion des produits à la synchronisation |
| `js/app.js` | La base de l'appli nutrition : produits, calculs, sauvegarde, export, navigation, feuille Profil, « Supprimer mon compte » |
| `js/off.js` | La connexion à Open Food Facts (code-barres et recherche) |
| `js/scanner.js` | Le scan de code-barres avec la caméra |
| `js/db.js` | La mémoire locale (IndexedDB) du profil, des pesées et de la muscu |
| `js/profil.js` | Le profil (look Réglages d'iPhone) : en-tête avec photo de profil (ou initiales), bouton rond en haut à droite des onglets, calcul des calories et des macros, suivi du poids (glisser pour supprimer une pesée) |
| `js/exercices-data.js` | **La bibliothèque des 114 exercices** (noms, muscles, consignes) |
| `js/muscu-outils.js` | Les calculs muscu : échauffement, disques, records, modèles de programmes |
| `js/muscu.js` | Les écrans muscu (look iOS) : carrousels, bibliothèque, fiche exercice plein écran, éditeur de programmes, séance avec glisser pour dupliquer/supprimer une série, roue pour le temps de repos |
| `js/accueil.js` | L'écran d'accueil : nutrition du jour, fatigue des muscles, séance du jour, bulle de la mascotte |
| `js/progres.js` | L'écran Progrès (look iOS) : régularité, calendrier, historique (glisser pour supprimer), détail et modification d'une séance, graphiques, records, export CSV |
| `js/carte-muscles.js` | La carte des muscles (fatigue et volume de la semaine) |
| `js/fatigue.js` | Le calcul de la fatigue des muscles (en %) |
| `js/fatigue-reglages.js` | Tous les nombres du calcul de fatigue, avec leur source scientifique (⚠️ ESTIMATION quand aucune étude ne donne le chiffre), modifiables |
| `RECHERCHE_FATIGUE.md` | Résumé des études utilisées pour la fatigue musculaire (auteurs, année, revue, lien DOI/PubMed, ce que j'en retiens) |
| `demo-styles.html` | Page de démonstration des 5 styles (hors app) |
| `css/themes.css` | **Les couleurs** (fonds iOS clair / noir, couleur d'accent au choix), modifiables |
| `css/ios.css` | L'habillage iOS : barre d'onglets flottante en capsule (effet verre), bouton rond de profil, tailles de texte d'Apple, cartes, boutons, contrôles segmentés, feuilles qui glissent du bas, listes groupées, menu de l'appui long, écrans Progrès et Profil |
| `js/ios.js` | Les comportements iOS : onglets (pastille qui glisse, barre qui se réduit en faisant défiler), grands titres, vibrations, chiffres animés, appui long et menu contextuel, roue de sélection (temps de repos), « tirer pour actualiser », briques de listes iOS |
| `vendor/framework7/` | Framework7 8.3.4 (licence MIT) : les composants iOS, inclus pour marcher hors ligne |
| `fonts/inter.woff2` | Police Inter (licence SIL OFL), utilisée seulement sur Android et PC |
| `js/mensurations.js` | Poids, mensurations, photos de progression et rappel mensuel |
| `js/coach.js` | **Le coach automatique** : toutes ses règles (double progression, messages), modifiables |
| `js/recompenses.js` | Niveaux de la mascotte, série de semaines, joker, badges, journal nutrition, réglages du coach |
| `js/mascotte.js` | Le dessin de la mascotte (expressions, muscles, accessoires) |
| `js/graphique.js`, `js/corps.js` | Le graphique du poids et la silhouette des muscles |
| `js/config.js` | **Les réglages de la sauvegarde en ligne** (adresse et clé publique Supabase) |
| `js/sync.js` | La sauvegarde en ligne : connexion par code e-mail, synchronisation hors ligne d'abord, suppression du compte |
| `supabase/installation.sql` | Le script à coller une fois dans Supabase (table + sécurité) |
| `js/coach-ia.js` | Le chat du coach IA (optionnel) : contexte envoyé, propositions de programme à valider |
| `supabase/coach-ia.sql` | Le compteur qui limite les messages envoyés à l'IA |
| `supabase/functions/coach-ia/index.ts` | La fonction serveur qui garde la clé API Anthropic secrète |
| `js/natif.js` | Les fonctions de l'iPhone dans l'app de l'App Store : notifications (fin du repos, rappels), Apple Santé, scanner et appareil photo natifs, widget. Dans le navigateur, il ne fait rien |
| `confidentialite.html` | La politique de confidentialité (à mettre en ligne pour Apple, aussi lisible dans l'app) |
| `package.json`, `capacitor.config.json` | La configuration de l'app iPhone (Capacitor) |
| `scripts/` | Les scripts lancés sur le Mac pour construire l'app iPhone |
| `natif-ios/` | Le code natif iPhone (Swift) : Apple Santé et widget d'écran d'accueil |
| `assets/` | L'icône et l'écran de lancement de l'app iPhone |
| `docs/GUIDE-APP-STORE.md` | **Le guide pas à pas pour publier sur l'App Store** |
| `supabase/functions/supprimer-compte/index.ts` | La fonction serveur qui supprime définitivement un compte en ligne et ses données (exigé par l'App Store) |
| `images/exercices/` | Les 228 images des exercices (format WebP, 3,4 Mo au total) |
| `sw.js` | Le « service worker » qui permet le fonctionnement hors ligne |
| `manifest.webmanifest` + `icons/` | Ce qu'il faut pour installer l'app sur l'écran d'accueil |

> Le dossier `.claude` ne sert qu'à l'aperçu local. Vous n'avez pas besoin de le mettre en ligne.

---

## 🖥️ Ouvrir l'app sur l'ordinateur (pour tester)

Le service worker et la caméra ne fonctionnent pas si vous double-cliquez sur `index.html`. Lancez plutôt un petit serveur local. Ouvrez PowerShell dans le dossier `FoodApp` et tapez :

```powershell
python -m http.server 5173
```

Ouvrez ensuite **http://localhost:5173** dans votre navigateur. Faites `Ctrl + C` dans PowerShell pour arrêter.

---

## 🌍 Mettre l'app en ligne gratuitement (GitHub Pages)

La caméra du téléphone ne fonctionne qu'en **HTTPS**. GitHub Pages le fournit gratuitement.

### Étape 1 : créer un compte GitHub
1. Allez sur **https://github.com** et cliquez sur **Sign up**.
2. Choisissez un nom d'utilisateur, par exemple `yassin-repas`. Il apparaîtra dans l'adresse de votre app.
3. Validez votre e-mail.

### Étape 2 : créer un « dépôt » (le dossier en ligne)
1. Une fois connecté, cliquez sur le **+** en haut à droite, puis sur **New repository**.
2. **Repository name** : `plan-repas`
3. Cochez **Public** (obligatoire pour GitHub Pages gratuit).
4. Cliquez sur **Create repository**.

### Étape 3 : envoyer les fichiers
1. Sur la page du dépôt, cliquez sur le lien **uploading an existing file**.
2. Ouvrez le dossier `FoodApp` sur votre ordinateur, sélectionnez **tout son contenu** (`index.html`, `sw.js`, `manifest.webmanifest`, `README.md` et les dossiers `css`, `js`, `icons`, `images`, `supabase`) et glissez-le dans la page.
   ⚠️ Glissez le **contenu** du dossier, pas le dossier `FoodApp` lui-même : `index.html` doit être à la racine du dépôt.
3. Attendez la fin de l'envoi, puis cliquez sur **Commit changes** en bas.

### Étape 4 : activer GitHub Pages
1. Dans le dépôt, cliquez sur **Settings** (l'onglet avec la roue dentée).
2. Dans le menu de gauche, cliquez sur **Pages**.
3. Sous **Build and deployment** → **Source**, choisissez **Deploy from a branch**.
4. Sous **Branch**, choisissez `main` et `/ (root)`, puis cliquez sur **Save**.
5. Attendez 1 à 2 minutes et rechargez la page. L'adresse de votre app s'affiche en haut :
   **`https://VOTRE-NOM.github.io/plan-repas/`**

C'est fini ! Ouvrez cette adresse sur votre téléphone.

### Mettre à jour l'app plus tard
1. Modifiez vos fichiers sur l'ordinateur.
2. Dans `sw.js`, **augmentez le numéro de version** (par exemple `mpr-v2.0.0` → `mpr-v2.0.1`). Sans ça, les téléphones garderont l'ancienne version en cache.
3. Sur GitHub : **Add file** → **Upload files**, glissez les fichiers modifiés, puis **Commit changes**. Vous pouvez glisser des dossiers entiers (`js`, `images`…) : GitHub garde leur structure et remplace les fichiers qui existent déjà.
4. Sur le téléphone, fermez complètement l'app et rouvrez-la (deux fois si besoin).

### Mettre en ligne une nouvelle étape (2.1, 2.2…)
- Fichiers à envoyer : `index.html`, `sw.js`, `README.md`, et les dossiers `css`, `js` et `supabase` en entier. Le dossier `images` n'a pas changé depuis la version 2.0.
- Sur le téléphone : ouvre l'app avec internet. Elle se recharge toute seule quand la nouvelle version est prête (sinon, ferme-la et rouvre-la).

### Passer de la version 1 à la version 2
- Envoyez sur GitHub **tout le contenu** du dossier `FoodApp`, y compris le nouveau dossier **`images`** (le premier envoi peut prendre une minute : il y a 228 petites images).
- Sur le téléphone, ouvrez l'app avec internet, attendez 10 secondes, fermez-la complètement et rouvrez-la. Faites-le **deux fois** : la v1 ne sait pas encore se recharger toute seule, les versions suivantes le feront automatiquement.
- Vos menus, produits et objectifs sont gardés tels quels.
- Si GitHub refuse de glisser plus de 100 fichiers d'un coup, envoyez d'abord tout sauf `images`, puis le dossier `images` seul, en deux fois (moitié des fichiers à chaque fois).

### Autre option : Netlify
1. Créez un compte gratuit sur **https://app.netlify.com**.
2. Allez sur **https://app.netlify.com/drop** et glissez le dossier `FoodApp` entier dans la page.
3. Netlify vous donne une adresse `https://xxxx.netlify.app`, que vous pouvez renommer dans **Site configuration** → **Change site name**.

---

## ☁️ Sauvegarde en ligne (optionnel, gratuit)

Sans rien faire, l'app marche **sans compte** : tout reste sur le téléphone. La sauvegarde en ligne sert à :
- ne rien perdre si vous changez ou perdez de téléphone ;
- retrouver les mêmes données sur plusieurs appareils (téléphone + ordinateur, par exemple).

Elle utilise **Supabase** (gratuit). Comptez 15 minutes, une seule fois.

### Étape 1 : créer le compte et le projet Supabase
1. Allez sur **https://supabase.com** et cliquez sur **Start your project**. Inscrivez-vous (le plus simple : **Continue with GitHub**, avec le compte créé pour GitHub Pages).
2. Cliquez sur **New project**.
3. **Name** : `plan-repas`. **Database Password** : cliquez sur **Generate a password** et gardez-le dans un coin (l'app n'en a pas besoin). **Region** : choisissez l'Europe (par exemple *Paris* ou *Frankfurt*).
4. Cliquez sur **Create new project** et attendez 1 à 2 minutes.

### Étape 2 : créer la table sécurisée
1. Dans le menu de gauche, cliquez sur **SQL Editor**.
2. Ouvrez le fichier `supabase/installation.sql` de ce dossier avec le Bloc-notes, sélectionnez tout (Ctrl+A), copiez (Ctrl+C).
3. Collez-le dans Supabase (Ctrl+V), puis cliquez sur **Run**. Le message **Success** doit s'afficher.
   Ce script crée la table de vos données et active la sécurité **Row Level Security** : chaque ligne appartient à un compte, et personne d'autre ne peut la lire.

### Étape 3 : copier l'adresse et la clé publique dans l'app
1. Dans Supabase, cliquez sur **Project Settings** (roue dentée en bas à gauche).
2. Dans **Data API** (ou **API**), copiez le **Project URL** (il ressemble à `https://abcdefghijkl.supabase.co`).
3. Dans **API Keys**, copiez la clé **publishable** (elle commence par `sb_publishable_…`). Sur un ancien projet, c'est la clé **anon public**.
   ⚠️ Ne copiez **jamais** la clé **secret** ni **service_role** : elle donne tous les droits.
4. Ouvrez `js/config.js` avec le Bloc-notes et remplissez les deux lignes, entre les apostrophes :
   ```js
   url: 'https://abcdefghijkl.supabase.co',
   cleAnon: 'sb_publishable_xxxxxxxxxxxx',
   ```
5. Enregistrez le fichier.

🔐 Ces deux valeurs sont **publiques par conception** : elles peuvent être sur GitHub sans risque. Ce qui protège vos données, c'est la connexion par code e-mail et la sécurité installée à l'étape 2.

### Étape 4 : régler les e-mails de connexion
1. Dans Supabase : **Authentication** → **URL Configuration**.
   - **Site URL** : l'adresse de votre app, par exemple `https://VOTRE-NOM.github.io/plan-repas/`
   - **Redirect URLs** → **Add URL** : la même adresse suivie de `**`, par exemple `https://VOTRE-NOM.github.io/plan-repas/**`, puis **Save**.
2. **Authentication** → **Emails** (ou **Email Templates**) → modèle **Magic Link** : dans le texte du message, ajoutez une ligne avec le code, par exemple :
   ```html
   <p>Ton code : <strong>{{ .Token }}</strong></p>
   ```
   Cliquez sur **Save**. Faites la même chose dans le modèle **Confirm signup** (utilisé pour la toute première connexion).

ℹ️ Le service d'e-mail gratuit de Supabase envoie **peu d'e-mails par heure** et seulement **aux adresses des membres du projet**, donc à la vôtre. C'est parfait pour un usage personnel. Si vous ne recevez rien, regardez dans les spams et attendez quelques minutes avant de redemander un code.

### Étape 5 : mettre l'app à jour et se connecter
1. Envoyez sur GitHub les dossiers `js`, `css` et `supabase`, ainsi que `index.html`, `sw.js` et `README.md` (voir « Mettre en ligne une nouvelle étape »).
2. Sur le téléphone, ouvrez l'app → **Profil** → carte **☁️ Sauvegarde en ligne**.
3. Tapez votre e-mail → **Recevoir un code**.
4. Tapez le code à 6 chiffres reçu par e-mail → **Valider**.
   Sur iPhone, avec l'app installée sur l'écran d'accueil, utilisez **le code** plutôt que le lien de l'e-mail : le lien s'ouvrirait dans Safari et pas dans l'app.
5. C'est fait : tout ce qui est sur le téléphone est envoyé en ligne. **Rien n'est effacé.**
6. Sur un deuxième appareil, ouvrez l'app et connectez-vous avec **le même e-mail** : vos données arrivent.

### Comment ça marche
- **Hors ligne d'abord** : tout s'enregistre d'abord sur le téléphone, puis part en ligne dès qu'il y a du réseau (quelques secondes après chaque modification, et à chaque ouverture de l'app).
- L'indicateur en haut de l'écran affiche : **☁️ Synchronisé**, **⏳ En attente** ou **📴 Hors ligne**.
- Si la même donnée a été modifiée sur deux appareils, **la modification la plus récente gagne**.
- **Photos** : elles ne sont envoyées que si vous cochez **Sauvegarder aussi mes photos en ligne**. Si vous décochez, elles sont effacées du serveur mais restent sur le téléphone.
- **Se déconnecter** garde toutes les données sur le téléphone.
- Le bouton **Exporter toutes mes données** (fichier JSON) reste disponible comme sauvegarde de secours.
- Un projet Supabase gratuit **se met en pause** après une semaine sans utilisation. L'app continue de marcher hors ligne. Pour le relancer, ouvrez supabase.com → votre projet → **Restore project**. Rien n'est perdu.

### Optionnel : connexion avec Google
C'est plus long à configurer. Le code par e-mail suffit largement.
1. Sur **https://console.cloud.google.com** : créez un projet, puis **APIs & Services** → **OAuth consent screen** (type *External*, renseignez le nom de l'app et votre e-mail).
2. **Credentials** → **Create credentials** → **OAuth client ID** → type **Web application**. Dans **Authorized redirect URIs**, ajoutez `https://abcdefghijkl.supabase.co/auth/v1/callback` (votre Project URL suivi de `/auth/v1/callback`).
3. Copiez le **Client ID** et le **Client secret**, puis collez-les dans Supabase → **Authentication** → **Sign In / Providers** → **Google** → activez → **Save**. Le secret reste dans Supabase, jamais dans le code de l'app.
4. Dans `js/config.js`, mettez `google: true`. Le bouton **Continuer avec Google** apparaît.

---

## 💬 Coach IA (optionnel)

Un petit chat avec votre mascotte, propulsé par **Claude** (l'IA d'Anthropic) : technique d'un exercice, douleur, remplacement, alimentation, bilan. Il est **désactivé par défaut**. Sans lui, le coach automatique fonctionne exactement comme avant, même sans réseau.

**Comment c'est protégé :**
- La clé API n'est **jamais** dans l'app ni sur GitHub. Elle est rangée dans les « secrets » de Supabase. L'app parle à une petite fonction serveur (`coach-ia`) qui, elle seule, utilise la clé.
- Seul **votre compte** (connecté à la sauvegarde en ligne) peut utiliser cette fonction.
- Une **limite** de messages (20 par jour et 300 par mois par défaut) protège votre facture.
- L'IA reçoit seulement un résumé : profil sans prénom ni e-mail, objectifs nutrition, programme actif, 5 dernières séances.
- Elle peut **proposer** de modifier votre programme, mais rien ne change sans que vous touchiez **Appliquer**.

**Prérequis :** la sauvegarde en ligne doit fonctionner (section précédente).

### Étape 1 : créer la clé API sur console.anthropic.com
1. Allez sur **https://console.anthropic.com** et créez un compte (e-mail ou Google).
2. Ajoutez un peu de crédit : **Settings** → **Billing** → **Buy credits** (le minimum suffit pour des mois d'usage personnel). L'API est payante à l'usage, indépendamment d'un abonnement Claude.ai.
3. Conseillé : **Settings** → **Limits**, fixez une **limite de dépense mensuelle** basse (par exemple 10 $). C'est une deuxième sécurité en plus de celle de l'app.
4. **Settings** → **API Keys** → **Create Key**. Nom : `plan-repas`. Cliquez sur **Create**.
5. **Copiez la clé tout de suite** (elle commence par `sk-ant-…` et ne s'affiche qu'une fois). Gardez-la dans un endroit sûr, temporairement.
   ⚠️ Ne la collez **jamais** dans un fichier de l'app, ni sur GitHub, ni dans un message.

### Étape 2 : installer le compteur de messages
1. Supabase → **SQL Editor** → **New query**.
2. Copiez tout le fichier `supabase/coach-ia.sql`, collez-le, cliquez sur **Run** (message **Success**).

### Étape 3 : créer la fonction serveur
1. Supabase → **Edge Functions** (menu de gauche) → **Deploy a new function** → **Via Editor**.
2. Nommez la fonction exactement **`coach-ia`**.
3. Effacez le code d'exemple, puis collez **tout** le contenu du fichier `supabase/functions/coach-ia/index.ts` (ouvert avec le Bloc-notes).
4. Cliquez sur **Deploy function** et attendez la fin du déploiement.

### Étape 4 : ranger la clé dans les secrets
1. Supabase → **Edge Functions** → **Secrets** (ou **Project Settings** → **Edge Functions**).
2. **Add new secret** : Name `ANTHROPIC_API_KEY`, Value : la clé `sk-ant-…` copiée à l'étape 1. Cliquez sur **Save**.
3. Facultatif, d'autres secrets pour régler la fonction :
   - `LIMITE_JOUR` : messages par jour (20 par défaut)
   - `LIMITE_MOIS` : messages par mois (300 par défaut)
   - `MODELE_IA` : le modèle Claude. Par défaut `claude-opus-5-5`, le plus capable. Mettez `claude-haiku-5-5` pour un coût bien plus faible, avec des réponses un peu moins fines.

### Étape 5 : activer le coach dans l'app
1. Envoyez sur GitHub les fichiers modifiés (voir « Mettre en ligne une nouvelle étape »).
2. Sur le téléphone : **Profil** (bouton rond en haut à droite) → carte **Coach et mascotte** → cochez **Activer le coach IA**, lisez le message, puis touchez **Activer**.
3. Touchez **💬 Parler au coach IA** (aussi sur l'Accueil, sous la mascotte).

### Combien ça coûte ?
Avec le modèle par défaut, comptez environ **2 à 3 centimes par message** (estimation : cela dépend de la longueur des échanges). Avec les limites par défaut, la dépense reste sous une dizaine d'euros par mois **au maximum**, et bien moins en usage normal. Avec `claude-haiku-5-5`, c'est environ 40 fois moins cher. Votre consommation réelle est visible sur console.anthropic.com → **Usage**.

### En cas de problème
| Message dans le chat | Solution |
|---|---|
| 🔑 Ta connexion a expiré | Profil → Sauvegarde en ligne : déconnectez-vous puis reconnectez-vous. Si ça continue : Edge Functions → `coach-ia` → **Details**, désactivez **Verify JWT** puis **Save** (la fonction vérifie elle-même la connexion). |
| 🔧 La fonction n'est pas installée | Refaites l'étape 3 en vérifiant le nom exact `coach-ia`. |
| ⏳ Limite atteinte | Normal : la limite protège votre facture. Augmentez `LIMITE_JOUR` si besoin. |
| 😕 … Clé API refusée / crédit épuisé | Vérifiez le secret `ANTHROPIC_API_KEY` et votre crédit sur console.anthropic.com. |

⚕️ Le coach IA ne remplace pas un médecin ni un kinésithérapeute : en cas de douleur vive, qui dure ou qui empire, consultez un professionnel.

---

## 🗑️ Supprimer mon compte (fonction serveur, à installer une fois)

Dans **Profil** (bouton rond en haut à droite) → groupe **Compte** → **Supprimer mon compte**.

- **Sans sauvegarde en ligne** : rien à installer. Le bouton efface toutes les données du téléphone (après confirmation).
- **Avec la sauvegarde en ligne** : le bouton supprime le compte Supabase et toutes les données en ligne. Seule une fonction serveur a le droit de supprimer un compte, il faut donc l'installer **une fois** (5 minutes). Aucune clé secrète à copier : Supabase la fournit tout seul à la fonction.

### Installer la fonction `supprimer-compte`
1. Ouvrez votre projet sur **supabase.com** → **Edge Functions** (menu de gauche) → **Deploy a new function** → **Via Editor**.
2. Nommez la fonction exactement **`supprimer-compte`**.
3. Effacez le code d'exemple, puis collez **tout** le contenu du fichier `supabase/functions/supprimer-compte/index.ts` (ouvert avec le Bloc-notes).
4. Cliquez sur **Deploy function** et attendez la fin.
5. Si l'app affiche « Connexion expirée » en supprimant : Edge Functions → `supprimer-compte` → **Details**, désactivez **Verify JWT** puis **Save** (la fonction vérifie elle-même qui fait la demande).

🔒 Sécurité : la fonction ne peut supprimer **que** le compte de la personne connectée qui fait la demande, jamais celui de quelqu'un d'autre.

---

## 🍎 Publier l'app sur l'App Store

Tout est prêt pour transformer l'app en vraie app iPhone avec **Capacitor**, avec les mêmes fichiers. Elle ajoute les fonctions natives : notifications, Apple Santé, scanner, appareil photo et widget. Il faut un **Mac**.

👉 Suivez le guide **[docs/GUIDE-APP-STORE.md](docs/GUIDE-APP-STORE.md)** : installation de Xcode, simulateur, iPhone, compte développeur, App Store Connect, étiquettes de confidentialité, TestFlight et soumission.

---

## 📲 Ajouter l'app à l'écran d'accueil

### Sur iPhone (obligatoirement avec **Safari**)
1. Ouvrez l'adresse de l'app dans **Safari**.
2. Touchez le bouton **Partager** (le carré avec une flèche vers le haut, en bas de l'écran).
3. Faites défiler et touchez **Sur l'écran d'accueil**.
4. Touchez **Ajouter**. L'icône verte « Plan Repas » apparaît sur votre écran d'accueil.

### Sur Android (avec **Chrome**)
1. Ouvrez l'adresse de l'app dans **Chrome**.
2. Touchez le menu **⋮** en haut à droite.
3. Touchez **Installer l'application** ou **Ajouter à l'écran d'accueil**.
4. Confirmez. Vous pouvez aussi utiliser le bouton **📲 Installer l'app** dans l'onglet *Profil* de l'app.

> 💡 La première fois que vous scannez, le téléphone demande l'autorisation d'utiliser la caméra : répondez **Autoriser**. Si vous avez refusé par erreur :
> - **iPhone** : Réglages → Safari → Caméra → Autoriser.
> - **Android** : touchez le cadenas à gauche de l'adresse dans Chrome → Autorisations → Caméra.

---

## 🧭 Utilisation rapide

**Ma journée et l'historique**
- Onglet **Nutrition** → **Menu** → **📅 Aujourd'hui** : notez ce que vous mangez vraiment aujourd'hui. Chaque jour part d'une copie de votre menu type : modifiez les quantités, ajoutez ou retirez des aliments, sans toucher au menu type.
- La liste **Journée partie du menu** permet de repartir d'un autre menu type (par exemple « Jour repos »).
- **À minuit** (heure du téléphone), la journée est rangée dans l'historique avec le détail des aliments, et une nouvelle journée commence.
- **🕓 Historique** : la liste des jours passés (calories, protéines). Touchez un jour pour voir tout ce que vous avez mangé, ou pour le recopier dans aujourd'hui.
- Sur l'accueil, **✓ Valider ma journée** marque la journée comme suivie (pour la série et les badges).

**Créer un menu type**
- Onglet **Nutrition** → **Menu** → **📋 Menus types** → bouton **⋯ Gérer** → *Nouveau menu vide* ou *Dupliquer ce menu* (par exemple « Jour entraînement » et « Jour repos »).
- Passez d'un menu à l'autre avec la liste déroulante **Menu type** : le menu choisi sert de base aux journées suivantes.
- Dans chaque repas, touchez **＋ Ajouter une ligne**, choisissez l'aliment, puis tapez la **quantité** (nombre de pièces) ou les **grammes** : l'un met l'autre à jour, et tout se calcule tout seul.
- Touchez le nom d'un aliment pour le changer, et **✕** pour supprimer la ligne.

**Scanner un produit**
- Onglet **Nutrition** → **Mes produits** → **📷 Scanner un code-barres** → visez le code-barres.
- Vous pouvez aussi taper le code à la main, ou chercher par nom ou marque (« skyr Siggi's »).
- Vérifiez la fiche (comparez avec l'étiquette), corrigez si besoin, puis touchez **Enregistrer**. Le produit est maintenant disponible dans la liste des aliments du tableau, en haut, sous « Mes produits ».
- Raccourci : quand vous choisissez un aliment dans le tableau, le bouton **🛒 Produit du commerce** permet de scanner un produit et de l'ajouter directement à cette ligne.

**Mon profil et mes calories**
- Onglet **Profil** : remplissez sexe, âge, taille, poids, activité et objectif. L'app calcule vos calories (formule de Mifflin-St Jeor) et vos macros, avec l'explication du calcul.
- Touchez **Appliquer à mes objectifs nutrition** pour mettre à jour les barres de l'onglet Nutrition.
- Notez votre poids régulièrement : la courbe et la moyenne sur 7 jours s'affichent, et l'app vous propose de recalculer si votre poids a bien changé.

**Musculation**
- Onglet **Musculation** → **Programmes** → **＋ Nouveau programme** : partez d'un modèle (Full body 3 jours, PPL 6 jours, Haut/Bas 4 jours) ou d'un programme vide.
- Onglet **Exercices** : 114 exercices avec images, consignes et erreurs à éviter. Vous pouvez créer les vôtres, avec une photo.
- **Démarrer la séance** : pour chaque série, tapez les kg et les reps puis touchez **✓**. Le minuteur de repos se lance tout seul en bas de l'écran.
- L'échauffement est calculé automatiquement pour les grands mouvements (squat, développé couché, soulevé de terre, développé militaire, rowing barre), avec les disques à mettre de chaque côté.
- Si vous fermez l'app pendant une séance, elle reprend là où vous en étiez.

**Progrès**
- **Séances** : nombre de séances par semaine, calendrier du mois, historique. Touche une séance pour la voir, la **modifier** (valeurs, date, note) ou la supprimer. Bouton d'export CSV pour Excel.
- **Exercices** : courbes du poids max, du 1RM estimé et du volume, tes records avec leur date.
- **Muscles** : la silhouette colorée. *Récupération* : rouge = travaillé récemment, orange = en récupération, vert = prêt. *Volume semaine* : séries depuis lundi, repère 10 à 20. Touche un muscle pour voir ses séries, sa dernière séance et des exercices à ajouter à ta séance.
- **Corps** : courbe du poids, mensurations (toutes facultatives), photos face / profil / dos avec la photo précédente en transparence pour reprendre la même pose, et comparaison avant / après (côte à côte ou avec un curseur).
- 🔒 Les photos restent **uniquement sur le téléphone**. Elles sont incluses dans l'export JSON (un fichier qui reste chez toi).

**Le coach et la mascotte**
- Pendant une séance, le coach propose la charge et les reps (champs en pointillés verts) d'après ta dernière séance : **✓ OK** pour garder, **Comme la dernière fois** pour revenir aux anciennes valeurs, ou tape simplement tes chiffres. Touche le conseil pour savoir pourquoi.
- Règle de base (double progression) : quand tu fais le haut de ta fourchette sur toutes les séries (ex. 12-12-12 en 8-12), il propose d'ajouter un palier de charge et de repartir au bas (8 reps).
- Toutes les règles sont dans `js/coach.js`, avec des commentaires : tu peux les modifier.
- **Profil → Coach et mascotte** : désactiver le coach, choisir sa présence (Discret, Normal, Bavard), renommer la mascotte, choisir ses accessoires, masquer la série et les badges.
- La mascotte gagne de l'XP avec tes séances (50 XP + 2 par série), tes records (25 XP) et tes semaines validées (100 XP). 10 niveaux, avec de nouveaux accessoires à certains niveaux.
- **Série** : une semaine est validée quand tu as fait le nombre de séances de ton programme. Un joker par mois protège une semaine ratée.
- **Journal nutrition** : sur l'accueil, « J'ai suivi mon menu aujourd'hui » note ta journée. Le coach s'en sert pour les protéines, et 7 jours de suite donnent un badge.

**Sauvegarder**
- Tout s'enregistre automatiquement sur le téléphone.
- **Profil → Exporter toutes mes données (JSON)** : à faire de temps en temps, et avant de changer de téléphone. Le fichier contient la nutrition **et** la muscu. Sur le nouveau téléphone, utilisez **Importer des données**.
- **Exporter en CSV** : le fichier s'ouvre dans Excel (séparateur point-virgule, virgule décimale).

---

## 🔧 Personnaliser

- **Ajouter un aliment à la base** : dans `js/aliments.js`, copiez une ligne et changez l'`id` (il doit être unique), le nom et les valeurs pour 100 g.
- **Changer le menu de départ** : modifiez `MENU_JOUR_TYPE` en bas de `js/aliments.js`. Il ne sert qu'au premier lancement ou après une réinitialisation.
- **Changer les couleurs** : les variables `--accent`, `--fond`… en haut de `css/styles.css`.
- Après chaque modification mise en ligne, pensez à augmenter `VERSION` dans `sw.js`.

---

## ℹ️ Sources et limites

- Base intégrée : valeurs d'après la table **Ciqual (ANSES)**, arrondies. Pour les produits absents de Ciqual (msemen, galette, labneh, whey…), ce sont des moyennes d'étiquettes. Les poids « par pièce » sont des moyennes : pesez si vous voulez être précis.
- Produits du commerce : **Open Food Facts** (base collaborative, licence ODbL). Les données peuvent être incomplètes : vérifiez toujours la fiche.
- Limites respectées : au maximum 10 recherches par minute, une recherche lancée seulement quand vous avez fini de taper, et les produits déjà consultés gardés en cache.
- Sans connexion : la base intégrée et vos produits enregistrés restent utilisables. Le scan et la recherche Open Food Facts demandent internet.
- Images des exercices : **Free Exercise DB** (github.com/yuhonas/free-exercise-db), sous licence **Unlicense** (domaine public, aucune restriction). Elles ont été converties en WebP et sont stockées dans l'app pour marcher hors ligne. Noms, consignes et erreurs à éviter ont été rédigés en français pour l'app.
- Les calculs de calories sont des **estimations**. Ils ne remplacent pas l'avis d'un médecin ou d'un diététicien.
