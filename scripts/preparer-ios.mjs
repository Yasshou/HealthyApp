// =====================================================================
//  Prépare le projet Xcode créé par Capacitor (dossier ios/) :
//   1. copie le code natif de l'app (Apple Santé + données du widget) ;
//   2. dit à Capacitor d'utiliser notre écran principal (qui active ce code) ;
//   3. ajoute les phrases d'autorisation demandées par Apple (Info.plist) ;
//   4. avec --widget : installe le code du widget d'écran d'accueil.
//
//  Lancé par : npm run ios:preparer   (et npm run ios:widget pour le widget)
//  On peut le relancer sans risque : il ne refait que ce qui manque.
// =====================================================================
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const racine = join(dirname(fileURLToPath(import.meta.url)), '..');
const config = JSON.parse(readFileSync(join(racine, 'capacitor.config.json'), 'utf8'));
const GROUPE = `group.${config.appId}`;          // « App Group » partagé entre l'app et le widget
const dossierApp = join(racine, 'ios', 'App', 'App');
const avecWidget = process.argv.includes('--widget');

const ok = (m) => console.log(`✅ ${m}`);
const attention = (m) => console.log(`⚠️  ${m}`);

if (!existsSync(dossierApp)) {
  console.error('❌ Le dossier ios/App/App n’existe pas encore. Lance d’abord : npm run ios:creer');
  process.exit(1);
}

/** Copie un fichier Swift de natif-ios/ en remplaçant le nom du groupe d'apps */
function copierSwift(source, destination) {
  const texte = readFileSync(source, 'utf8').replaceAll('__APP_GROUP__', GROUPE);
  const deja = existsSync(destination) ? readFileSync(destination, 'utf8') : null;
  if (deja !== texte) writeFileSync(destination, texte);
  return deja === null;
}

/* ---------- 1. Code natif de l'app ---------- */
const nouveaux = [];
for (const f of ['MonPlanPlugin.swift', 'MonPlanViewController.swift']) {
  if (copierSwift(join(racine, 'natif-ios', 'App', f), join(dossierApp, f))) nouveaux.push(f);
}
ok('Code natif copié dans ios/App/App (Apple Santé, widget)');
if (nouveaux.length) {
  attention(`Nouveaux fichiers à ajouter UNE FOIS dans Xcode : ${nouveaux.join(', ')}`);
  console.log('   → Xcode, colonne de gauche : clic droit sur le dossier jaune « App » → « Add Files to "App"… »');
  console.log('     → sélectionne ces fichiers dans ios/App/App → coche la cible « App » → Add.');
}

/* ---------- 2. Écran principal : MonPlanViewController ---------- */
let branche = false;
const fichiersSwift = readdirSync(dossierApp).filter((f) => f.endsWith('.swift') && !f.startsWith('MonPlan'));
for (const f of fichiersSwift) {
  const chemin = join(dossierApp, f);
  const texte = readFileSync(chemin, 'utf8');
  if (texte.includes('MonPlanViewController()')) { branche = true; continue; }
  if (texte.includes('CAPBridgeViewController()')) {
    writeFileSync(chemin, texte.replace('CAPBridgeViewController()', 'MonPlanViewController()'));
    branche = true;
  }
}
// Ancien modèle de projet (avec Main.storyboard)
const storyboard = join(dossierApp, 'Base.lproj', 'Main.storyboard');
if (!branche && existsSync(storyboard)) {
  const texte = readFileSync(storyboard, 'utf8');
  if (texte.includes('customClass="MonPlanViewController"')) branche = true;
  else if (texte.includes('customClass="CAPBridgeViewController"')) {
    writeFileSync(storyboard, texte.replace('customClass="CAPBridgeViewController" customModule="Capacitor"', 'customClass="MonPlanViewController" customModule="App" customModuleProvider="target"')
      .replace('customClass="CAPBridgeViewController"', 'customClass="MonPlanViewController" customModule="App" customModuleProvider="target"'));
    branche = true;
  }
}
if (branche) ok('Capacitor utilise MonPlanViewController (Apple Santé et widget actifs)');
else attention('Impossible de trouver où Capacitor crée son écran : voir « En cas de problème » dans docs/GUIDE-APP-STORE.md');

/* ---------- 3. Phrases d'autorisation (Info.plist) ---------- */
const plist = join(dossierApp, 'Info.plist');
const CLES = {
  NSCameraUsageDescription: 'La caméra sert à scanner le code-barres des aliments et à prendre tes photos de progression.',
  NSPhotoLibraryUsageDescription: 'L’accès à tes photos permet de choisir une photo de profil ou de progression.',
  NSPhotoLibraryAddUsageDescription: 'Permet d’enregistrer tes photos de progression dans ta galerie si tu le demandes.',
  NSHealthShareUsageDescription: 'Mon Plan Repas lit ton poids dans Apple Santé pour suivre ton évolution et calculer tes besoins.',
  NSHealthUpdateUsageDescription: 'Mon Plan Repas enregistre tes pesées et tes séances de musculation dans Apple Santé.'
};
let texte = readFileSync(plist, 'utf8');
let ajouts = 0;
const echapper = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;');
for (const [cle, valeur] of Object.entries(CLES)) {
  if (texte.includes(`<key>${cle}</key>`)) continue;
  texte = texte.replace(/<\/dict>\s*<\/plist>\s*$/, `\t<key>${cle}</key>\n\t<string>${echapper(valeur)}</string>\n</dict>\n</plist>\n`);
  ajouts++;
}
// L'app n'utilise que le chiffrement standard (HTTPS) : évite une question à chaque envoi
if (!texte.includes('<key>ITSAppUsesNonExemptEncryption</key>')) {
  texte = texte.replace(/<\/dict>\s*<\/plist>\s*$/, '\t<key>ITSAppUsesNonExemptEncryption</key>\n\t<false/>\n</dict>\n</plist>\n');
  ajouts++;
}
writeFileSync(plist, texte);
ok(ajouts ? `Info.plist : ${ajouts} réglage(s) ajouté(s)` : 'Info.plist déjà complet');

/* ---------- 4. Widget ---------- */
if (avecWidget) {
  const dossierWidget = join(racine, 'ios', 'App', 'MonPlanWidget');
  if (!existsSync(dossierWidget)) {
    console.error('❌ Le dossier ios/App/MonPlanWidget n’existe pas : crée d’abord la cible « MonPlanWidget » dans Xcode (guide, étape Widget).');
    process.exit(1);
  }
  for (const f of ['MonPlanWidget.swift', 'MonPlanWidgetBundle.swift']) {
    copierSwift(join(racine, 'natif-ios', 'Widget', f), join(dossierWidget, f));
  }
  ok('Code du widget installé dans ios/App/MonPlanWidget');
  const enTrop = readdirSync(dossierWidget).filter((f) => f.endsWith('.swift') && !['MonPlanWidget.swift', 'MonPlanWidgetBundle.swift'].includes(f));
  if (enTrop.length) attention(`Fichiers du modèle Xcode à supprimer dans Xcode (clic droit → Delete → Move to Trash) : ${enTrop.join(', ')}`);
}

console.log(`\nGroupe d'apps à cocher dans Xcode (app ET widget) : ${GROUPE}`);
