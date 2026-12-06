# 📱 Publier Mon Plan Repas sur l'App Store — guide pas à pas

L'app iPhone est **la même app** que la version web, emballée avec **Capacitor**. En plus, elle utilise de vraies fonctions de l'iPhone, ce qui évite un refus d'Apple pour « app trop simple » (règle 4.2) :

| Fonction native | Où dans l'app |
|---|---|
| 🔔 Notification de **fin du repos**, même app fermée | Pendant une séance, dès qu'un repos démarre |
| 🔔 **Rappels de séance** (jours + heure) et rappel mensuel des mesures | Profil › Notifications et sons |
| ❤️ **Apple Santé** : pesées et séances enregistrées, poids d'une balance connectée importé | Profil › Apple Santé |
| 📳 **Vibrations** natives (série cochée, fin du repos, records) | Partout |
| 📷 **Scanner de code-barres** natif et **appareil photo** pour les photos de progression | Nutrition › Ajouter, Progrès › Photos |
| 🟥 **Widget** d'écran d'accueil : calories restantes + séance du jour | Écran d'accueil de l'iPhone |

Compte environ **2 heures** pour la première fois (hors attente de validation par Apple).

> 💡 Dans ce guide, « Terminal » est l'app **Terminal** du Mac (Launchpad › Autres › Terminal). Chaque ligne grise est une commande : copie-la, colle-la dans le Terminal, appuie sur **Entrée**, et attends que le Terminal te rende la main avant la suivante.

---

## Sommaire
1. [Installer les outils sur le Mac](#1-installer-les-outils-sur-le-mac)
2. [Récupérer le projet sur le Mac](#2-récupérer-le-projet-sur-le-mac)
3. [Choisir l'identifiant de l'app](#3-choisir-lidentifiant-de-lapp)
4. [Créer le projet iPhone](#4-créer-le-projet-iphone)
5. [Régler le projet dans Xcode](#5-régler-le-projet-dans-xcode)
6. [Ajouter le widget](#6-ajouter-le-widget)
7. [Tester sur le simulateur](#7-tester-sur-le-simulateur)
8. [Tester sur ton iPhone](#8-tester-sur-ton-iphone)
9. [Mettre l'app à jour après une modification](#9-mettre-lapp-à-jour-après-une-modification)
10. [S'inscrire au programme développeur Apple](#10-sinscrire-au-programme-développeur-apple)
11. [Mettre la politique de confidentialité en ligne](#11-mettre-la-politique-de-confidentialité-en-ligne)
12. [Créer l'app dans App Store Connect](#12-créer-lapp-dans-app-store-connect)
13. [Les étiquettes de confidentialité (quoi cocher)](#13-les-étiquettes-de-confidentialité-quoi-cocher)
14. [Faire les captures d'écran](#14-faire-les-captures-décran)
15. [Envoyer une version de test (TestFlight)](#15-envoyer-une-version-de-test-testflight)
16. [Soumettre à la validation d'Apple](#16-soumettre-à-la-validation-dapple)
17. [En cas de problème](#17-en-cas-de-problème)

---

## 1. Installer les outils sur le Mac

### Xcode (l'atelier d'Apple pour créer des apps)
1. Ouvre l'**App Store** du Mac, cherche **Xcode**, clique sur **Obtenir**. C'est gros (plus de 10 Go) : prévois du temps.
2. Il faut **Xcode 27 ou plus récent** (Capacitor 9 l'exige). Si ton Mac ne peut pas l'installer, mets d'abord macOS à jour (Réglages Système › Général › Mise à jour de logiciels).
3. Ouvre Xcode une première fois, accepte la licence, et laisse-le installer les composants proposés. Coche **iOS** si une liste de plateformes s'affiche.

### Homebrew, Node.js et CocoaPods
**Homebrew** installe facilement les outils en ligne de commande.

1. Va sur **brew.sh**, copie la commande affichée sous « Install Homebrew », colle-la dans le Terminal, Entrée. Tape le mot de passe de ta session Mac quand il est demandé (rien ne s'affiche pendant la frappe, c'est normal).
2. À la fin, Homebrew affiche « Next steps » avec 2 ou 3 lignes à copier : **copie-les et exécute-les** aussi.
3. Installe ensuite Node.js (le moteur des scripts) et CocoaPods (qui télécharge les modules iPhone) :
   ```
   brew install node cocoapods
   ```
4. Vérifie :
   ```
   node -v
   pod --version
   ```
   `node -v` doit afficher **v24** ou plus. Sinon : `brew upgrade node`.

---

## 2. Récupérer le projet sur le Mac

1. Sur GitHub, ouvre ton dépôt, bouton vert **Code** › **Download ZIP**.
2. Double-clique sur le ZIP téléchargé pour le décompresser, puis range le dossier dans **Documents** et renomme-le **FoodApp**.
3. Dans le Terminal :
   ```
   cd ~/Documents/FoodApp
   ```
   ⚠️ Toutes les commandes suivantes se lancent depuis ce dossier. Si tu fermes le Terminal, refais ce `cd`.

> 🔐 Si tu utilises la sauvegarde en ligne, vérifie que `js/config.js` contient bien ton `url` et ta clé `publishable` (voir README › Sauvegarde en ligne). Laisse `google: false` : la connexion Google ne marche pas dans l'app iPhone. La connexion par **code e-mail** marche.

---

## 3. Choisir l'identifiant de l'app

Chaque app de l'App Store a un identifiant unique, écrit à l'envers comme une adresse web. Par défaut : `com.monplanrepas.app`.

Il est conseillé de le personnaliser pour être sûr qu'il est libre, par exemple `com.tonpseudo.monplanrepas` (lettres minuscules, chiffres et points uniquement) :
1. Ouvre `capacitor.config.json` avec **TextEdit** (clic droit › Ouvrir avec › TextEdit).
2. Remplace `com.monplanrepas.app` par ton identifiant. Enregistre.

⚠️ Choisis-le **avant** l'étape 4 et ne le change plus ensuite.

---

## 4. Créer le projet iPhone

```
npm install
```
(télécharge Capacitor et ses modules : 1 à 2 minutes)

```
npm run ios:creer
```
Cette commande :
- copie l'app web dans le dossier `www` ;
- crée le projet Xcode dans le dossier `ios` (avec CocoaPods) ;
- installe le code natif (Apple Santé, widget) et les phrases d'autorisation (caméra, photos, Santé).

Lis les lignes ✅ et ⚠️ affichées à la fin : elles te disent quoi faire ensuite.

Puis crée l'icône et l'écran de lancement à partir des images du dossier `assets` :
```
npm run icones
```

---

## 5. Régler le projet dans Xcode

Ouvre le projet :
```
npx cap open ios
```

### 5.1 Ajouter le code natif (une seule fois)
1. Dans la colonne de gauche, fais un clic droit sur le dossier jaune **App** (celui qui contient `AppDelegate.swift`) › **Add Files to "App"…**
2. Va dans `Documents/FoodApp/ios/App/App`, sélectionne **MonPlanPlugin.swift** et **MonPlanViewController.swift** (Cmd + clic pour les deux).
3. En bas, vérifie que la cible **App** est cochée, puis clique sur **Add**.

### 5.2 Signature
1. Clique sur le projet **App** tout en haut de la colonne de gauche, puis sur la cible **App** (sous « TARGETS »).
2. Onglet **Signing & Capabilities** :
   - coche **Automatically manage signing** ;
   - **Team** : choisis ton compte Apple (bouton **Add Account…** si besoin) ;
   - **Bundle Identifier** : doit être celui de l'étape 3.

### 5.3 Capacités (Apple Santé et groupe d'apps)
Toujours dans **Signing & Capabilities** de la cible **App** :
1. Clique sur **+ Capability** (en haut à gauche), cherche **HealthKit**, double-clique.
2. Encore **+ Capability**, ajoute **App Groups**. Dans le cadre App Groups, clique sur **+** et tape `group.` suivi de ton identifiant. Exemple : `group.com.tonpseudo.monplanrepas`. Le Terminal l'a affiché à la fin de l'étape 4.

### 5.4 iPhone seulement
Onglet **General** › **Supported Destinations** : si **iPad** est dans la liste, sélectionne-le et clique sur **–**. Sinon, Apple exigerait aussi des captures d'écran d'iPad.

---

## 6. Ajouter le widget

1. Menu **File › New › Target…**
2. Choisis **Widget Extension**, puis **Next**.
3. **Product Name** : `MonPlanWidget` (exactement). **Décoche** « Include Live Activity », « Include Control » et « Include Configuration App Intent » (s'ils sont présents). **Finish**.
4. Si Xcode demande « Activate "MonPlanWidget" scheme? », clique sur **Don't Activate** (ou **Cancel**).
5. Sélectionne la nouvelle cible **MonPlanWidget** (sous « TARGETS ») › **Signing & Capabilities** :
   - même **Team** que l'app ;
   - **+ Capability** › **App Groups**, puis coche **le même groupe** qu'à l'étape 5.3.
6. Onglet **General** de MonPlanWidget › **Minimum Deployments** : mets **iOS 16.0**.
7. Dans le Terminal :
   ```
   npm run ios:widget
   ```
   Le code du widget remplace celui du modèle. Si le Terminal signale des fichiers « à supprimer », fais-le dans Xcode : clic droit sur le fichier › **Delete** › **Move to Trash**.

---

## 7. Tester sur le simulateur

1. En haut au centre de Xcode, choisis la cible **App** et un simulateur, par exemple **iPhone 17 Pro Max**.
2. Clique sur ▶ (ou Cmd + R). La première compilation prend quelques minutes.
3. À vérifier :
   - [ ] l'app s'ouvre avec la nouvelle icône, et tes menus et produits sont là ;
   - [ ] Profil (bouton rond) › **Rappel de séance** : la question d'autorisation des notifications apparaît ;
   - [ ] une séance avec repos : quitte l'app (Cmd + Maj + H) → la notification « Repos terminé » arrive ;
   - [ ] Profil › **Apple Santé** : la fenêtre d'Apple s'ouvre (le simulateur a une app Santé) ;
   - [ ] widget : reste appuyé sur l'écran d'accueil du simulateur › **Modifier** › **Ajouter un widget** › Mon Plan Repas.

ℹ️ Le simulateur n'a pas de vraie caméra : le scan et l'appareil photo se testent sur l'iPhone.

---

## 8. Tester sur ton iPhone

1. Branche l'iPhone au Mac avec un câble. Sur l'iPhone, touche **Se fier à cet ordinateur**.
2. Sur l'iPhone : **Réglages › Confidentialité et sécurité › Mode développeur** › active-le, puis redémarre quand c'est demandé.
3. Dans Xcode, choisis ton iPhone en haut au centre, puis ▶.
4. Au premier lancement, si l'iPhone affiche « Développeur non approuvé » : **Réglages › Général › VPN et gestion de l'appareil** › ton compte › **Approuver**.
5. Teste en plus : **scan d'un vrai code-barres**, **photo de progression** avec l'appareil photo, **vibrations**, **widget**.

> Avec un compte Apple gratuit, l'app installée par câble cesse de s'ouvrir au bout de 7 jours (il suffit de refaire ▶). Si Xcode refuse HealthKit ou App Groups avec un compte gratuit, ces capacités demandent l'abonnement développeur (étape 10).

---

## 9. Mettre l'app à jour après une modification

Quand tu changes un fichier de l'app web (js, css, index.html…), sur le Mac :
```
npm run ios
```
Cette commande recopie l'app web, met à jour le projet iPhone et ouvre Xcode. Clique ensuite sur ▶.

---

## 10. S'inscrire au programme développeur Apple

Il est obligatoire pour publier. Il coûte **99 $ par an** (prix affiché en euros au moment de payer).

1. Ton identifiant Apple doit avoir la **double authentification** activée (Réglages de l'iPhone › ton nom › Connexion et sécurité).
2. Installe l'app **Apple Developer** sur ton iPhone (App Store), connecte-toi, touche **Account** › **Enroll Now**. C'est le plus simple. Sinon, passe par developer.apple.com/programs/enroll.
3. Choisis **Individual / Sole Proprietor** (particulier). Ton nom apparaîtra comme vendeur sur l'App Store.
4. Paie. La validation prend de quelques heures à 2 jours ; tu reçois un e-mail.
5. Dans Xcode › **Settings** › **Accounts**, vérifie que ton équipe s'appelle maintenant « … (Individual) » et non « Personal Team ». Choisis-la dans **Team** pour les deux cibles (App et MonPlanWidget).

---

## 11. Mettre la politique de confidentialité en ligne

Apple exige une adresse web publique.
1. Ouvre `confidentialite.html` avec le Bloc-notes (ou TextEdit). Remplace :
   - `[NOM DE L’ÉDITEUR]` par ton nom (celui du compte développeur) ;
   - `[ADRESSE E-MAIL DE CONTACT]` par une adresse où l'on peut te joindre.
2. Envoie ce fichier sur GitHub (Add file › Upload files).
3. Son adresse sera : `https://TON-PSEUDO.github.io/TON-DEPOT/confidentialite.html`. Ouvre-la dans Safari pour vérifier, et garde-la pour l'étape 12.

Elle est aussi lisible dans l'app : Profil › Informations › Politique de confidentialité.

---

## 12. Créer l'app dans App Store Connect

1. Va sur **appstoreconnect.apple.com**, connecte-toi.
2. **Apps** › bouton **+** › **New App** :
   - **Platforms** : iOS
   - **Name** : `Mon Plan Repas` (si le nom est pris, ajoute un mot, par exemple « Mon Plan Repas – Muscu »)
   - **Primary Language** : French (France)
   - **Bundle ID** : choisis ton identifiant. S'il n'apparaît pas, lance une fois l'app depuis Xcode avec l'équipe payante (étape 10), puis recharge la page.
   - **SKU** : un code à toi, par exemple `monplanrepas001`
   - **User Access** : Full Access
3. Onglet **App Information** :
   - **Category** : Primary **Health & Fitness**, Secondary **Food & Drink** ;
   - **Content Rights** : réponds **Yes** (« contains third-party content »), car l'app affiche des données d'Open Food Facts, et coche que tu as les droits nécessaires (licence ODbL, attribution présente dans l'app) ;
   - **Age Rating** : remplis le questionnaire (tout à « None » / « No », sauf si on te demande des conseils médicaux : « Medical/Treatment Information » → **Infrequent/Mild**, car l'app donne des estimations nutritionnelles).
4. Onglet **Pricing and Availability** : **Free**. Pays : tous, ou ceux que tu veux.
5. Onglet **App Privacy** :
   - **Privacy Policy URL** : l'adresse de l'étape 11 ;
   - puis les étiquettes : voir l'étape 13.

---

## 13. Les étiquettes de confidentialité (quoi cocher)

Pour Apple, une donnée est « collectée » quand elle **quitte le téléphone** et est conservée. Ici, cela n'arrive qu'avec la **sauvegarde en ligne** et le **coach IA**. Ces deux options existent dans l'app (même facultatives), donc il faut les déclarer.

Dans **App Privacy** › **Get Started** › « Do you or your third-party partners collect data from this app? » → **Yes**.

Coche ces types de données :

| Catégorie (dans App Store Connect) | Type | Pourquoi |
|---|---|---|
| Contact Info | **Email Address** | Connexion à la sauvegarde en ligne |
| Health & Fitness | **Health** | Poids, mensurations (sauvegarde) |
| Health & Fitness | **Fitness** | Séances de musculation (sauvegarde, coach IA) |
| User Content | **Photos or Videos** | Seulement si « photos en ligne » est coché |
| User Content | **Other User Content** | Menus, journal alimentaire, questions au coach IA |

Pour **chacun** de ces types, réponds :
- **Purpose** (utilisation) : coche **uniquement App Functionality** ;
- **Linked to the user's identity?** → **Yes** (les données sont rattachées au compte) ;
- **Used for tracking?** → **No**.

**Ne coche pas** : Location, Financial Info, Contacts, Browsing History, Search History, Identifiers, Purchases, Usage Data, Diagnostics, Sensitive Info. L'app n'a ni publicité, ni statistiques, ni outil de suivi.

Clique enfin sur **Publish** en haut à droite de la page App Privacy.

---

## 14. Faire les captures d'écran

Apple exige au moins **3 captures** (10 au maximum) au format **iPhone 6,9 pouces : 1320 × 2868 pixels**. Le simulateur les produit à la bonne taille.

1. Dans Xcode, lance l'app sur le simulateur **iPhone 17 Pro Max** (ou un autre « Pro Max » de 6,9 pouces).
2. Prépare des **données de démonstration**, sans ta vraie photo ni tes infos personnelles :
   - un prénom fictif, pas de photo de profil (les initiales s'affichent) ;
   - une journée de repas remplie, un programme actif, une séance terminée.
3. Pour chaque écran, appuie sur **Cmd + S** dans le simulateur : l'image est enregistrée sur le **Bureau** du Mac.
4. Écrans conseillés :
   1. Accueil (jauge des calories + fatigue musculaire) ;
   2. Nutrition (repas du jour) ;
   3. Séance en cours (séries + minuteur de repos) ;
   4. Progrès (graphiques) ;
   5. Profil avec la ligne Apple Santé ;
   6. le widget sur l'écran d'accueil du simulateur.
5. Mets le mode **sombre** ou **clair** comme tu préfères (Profil › Apparence) ; garde le même pour toutes les captures.

---

## 15. Envoyer une version de test (TestFlight)

### 15.1 Numéro de version
Dans Xcode, cible **App** › **General** :
- **Version** : `1.0` (pour la première) ;
- **Build** : `1`. **Augmente le Build** (2, 3…) à **chaque** nouvel envoi.
Mets les **mêmes** numéros dans la cible **MonPlanWidget**.

### 15.2 Archiver et envoyer
1. En haut au centre, choisis **Any iOS Device (arm64)** à la place du simulateur.
2. Menu **Product › Archive**. Patiente quelques minutes : la fenêtre **Organizer** s'ouvre.
3. Sélectionne l'archive › **Distribute App** › **App Store Connect** › **Distribute** (ou **Upload**). Laisse les options par défaut.
4. Attends le message « Upload Successful ».

### 15.3 Tester avec TestFlight
1. Sur App Store Connect › ton app › onglet **TestFlight**. La version apparaît en « Processing » : compte 15 à 30 minutes.
2. Si une question sur le chiffrement (« Export Compliance ») apparaît, réponds **None of the algorithms mentioned above** (l'app n'utilise que le HTTPS standard). Normalement elle n'apparaît pas : c'est déjà réglé dans le projet.
3. **Internal Testing** › **+** › crée un groupe (par exemple « Moi ») et ajoute-toi.
4. Sur l'iPhone, installe l'app **TestFlight** (App Store), ouvre l'invitation reçue par e-mail › **Installer**.
5. Teste tout comme à l'étape 8 pendant quelques jours.

---

## 16. Soumettre à la validation d'Apple

1. App Store Connect › ton app › section **iOS App 1.0** (colonne de gauche) :
   - **Screenshots** : glisse les captures de l'étape 14 dans la zone « 6.9" Display » ;
   - **Promotional Text** (facultatif), par exemple : *Tes repas, ta muscu et ta progression au même endroit. Simple, hors ligne, sans pub.* ;
   - **Description** : présente l'app (nutrition, programmes de musculation, minuteur de repos, fatigue musculaire, Apple Santé, widget, notifications), puis termine par : *Les calculs sont des estimations. Ces informations ne remplacent pas l'avis d'un professionnel de santé. Données produits : Open Food Facts (licence ODbL).* ;
   - **Keywords** : `nutrition,calories,macros,musculation,séance,repas,protéines,halal,minuteur,poids` ;
   - **Support URL** : l'adresse de ton site GitHub Pages ;
   - **Version** : 1.0, **Copyright** : `2026 Ton Nom`.
2. **Build** › **Add Build** › choisis la version envoyée à l'étape 15.
3. **App Review Information** :
   - **Sign-in required** : **décoche** (l'app marche sans compte) ;
   - **Contact** : ton nom, ton téléphone et ton e-mail (seulement visibles par Apple) ;
   - **Notes**, à copier en anglais :
     > The app works fully offline without an account. Optional online backup uses a one-time e-mail code. HealthKit: in Profile (top-right round button) › Apple Health, the user can save weigh-ins and strength workouts to Health and import body weight. Local notifications: rest timer end during a workout, optional workout reminders, monthly measurement reminder. A home-screen widget shows remaining calories and today's workout. Account deletion: Profile › "Supprimer mon compte et mes données".
4. **Version Release** : « Manually release this version » si tu veux choisir le jour de sortie, sinon « Automatically ».
5. En haut à droite : **Add for Review**, puis **Submit for Review**.

⏳ La validation prend en général **24 à 48 h**. Tu reçois un e-mail.
- **Accepté** : l'app sort (ou attend ton feu vert si tu as choisi « manuellement »).
- **Refusé** : Apple explique pourquoi dans **App Review**. Envoie-moi le message : on corrige, on augmente le **Build**, on renvoie (étape 15), et on répond dans App Review.

> ⚠️ Si la sauvegarde en ligne est configurée dans `js/config.js`, installe la fonction serveur **supprimer-compte** avant de soumettre (README › Supprimer mon compte) : Apple teste souvent la suppression de compte.

---

## 17. En cas de problème

| Problème | Solution |
|---|---|
| `npm run ios:creer` : « command not found: npm » | Node n'est pas installé : refais l'étape 1, puis ferme et rouvre le Terminal. |
| Erreur pendant `pod install` | `cd ios/App && pod install --repo-update && cd ../..` |
| Xcode : « No such module 'Capacitor' » | Ouvre le projet avec `npx cap open ios` (il ouvre le bon fichier `.xcworkspace`), puis Product › Clean Build Folder (Cmd + Maj + K) et ▶. |
| Xcode : « Cannot find 'MonPlanPlugin' in scope » | Étape 5.1 oubliée : ajoute les deux fichiers `MonPlan…swift` à la cible App. |
| Le Terminal dit « Impossible de trouver où Capacitor crée son écran » | Dans Xcode, ouvre `CapacitorView.swift` (ou le fichier qui contient `CAPBridgeViewController()`) et remplace `CAPBridgeViewController()` par `MonPlanViewController()`. |
| Apple Santé : rien ne se passe | Vérifie la capacité **HealthKit** (étape 5.3), puis Réglages de l'iPhone › Santé › Accès aux données › Mon Plan Repas. |
| Le widget reste vide | Même groupe d'apps coché pour **App** et **MonPlanWidget** (étapes 5.3 et 6.5), puis ouvre l'app une fois. |
| Pas de notification de fin de repos | Réglages de l'iPhone › Notifications › Mon Plan Repas › Autoriser. |
| Le scanner ne s'ouvre pas | Réglages de l'iPhone › Mon Plan Repas › Appareil photo : autoriser. |
| « Signing for "App" requires a development team » | Étape 5.2 : choisis ton compte dans **Team** (pour App **et** MonPlanWidget). |
