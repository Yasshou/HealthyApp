// =====================================================================
//  Copie l'app web dans le dossier « www » que Capacitor met dans l'app iPhone.
//  Lancé par : npm run web   (et automatiquement par npm run ios)
//
//  On ne copie que ce dont l'app a besoin : pas le README, les captures,
//  les fonctions serveur Supabase ni la page de démonstration.
// =====================================================================
import { cpSync, rmSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const racine = join(dirname(fileURLToPath(import.meta.url)), '..');
const sortie = join(racine, 'www');

const A_COPIER = [
  'index.html',
  'manifest.webmanifest',
  'confidentialite.html',
  'css',
  'js',
  'fonts',
  'icons',
  'images',
  'vendor'
];

rmSync(sortie, { recursive: true, force: true });
mkdirSync(sortie);
for (const element of A_COPIER) {
  const source = join(racine, element);
  if (!existsSync(source)) { console.warn(`⚠️  ${element} introuvable, ignoré`); continue; }
  cpSync(source, join(sortie, element), { recursive: true });
}
console.log('✅ App web copiée dans www/');
