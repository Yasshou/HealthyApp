/* =====================================================================
   SERVICE WORKER — permet d'utiliser l'app sans connexion
   - Les fichiers de l'app sont mis en cache à l'installation.
   - Stratégie « cache d'abord, puis mise à jour en arrière-plan ».
   - Les appels à Open Food Facts ne passent PAS par ce cache
     (l'app garde elle-même ses produits en mémoire locale).
   ⚠️ Après avoir modifié un fichier de l'app, augmentez VERSION
      pour que les téléphones récupèrent la nouvelle version.
   ===================================================================== */

const VERSION = 'mpr-v3.7.0';   // = 'mpr-v' + VERSION_APP (js/application.js)
const FICHIERS = [
  './',
  './index.html',
  './vendor/framework7/framework7-bundle.min.css',
  './vendor/framework7/framework7-bundle.min.js',
  './css/themes.css',
  './css/styles.css',
  './css/ios.css',
  './fonts/inter.woff2',
  './js/dates.js',
  './js/aliments.js',
  './js/exercices-data.js',
  './js/db.js',
  './js/natif.js',
  './js/off.js',
  './js/scanner.js',
  './js/graphique.js',
  './js/corps.js',
  './js/muscu-outils.js',
  './js/fatigue-reglages.js',
  './js/fatigue.js',
  './js/mascotte.js',
  './js/recompenses.js',
  './js/coach.js',
  './js/profil.js',
  './js/muscu.js',
  './js/carte-muscles.js',
  './js/mensurations.js',
  './js/progres.js',
  './js/accueil.js',
  './js/config.js',
  './js/sync.js',
  './js/coach-ia.js',
  './js/ios.js',
  './js/nutrition.js',
  './js/app.js',
  './js/application.js',
  './manifest.webmanifest',
  './confidentialite.html',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png'
];
// Images des exercices (liste lue directement dans la bibliothèque)
importScripts('./js/exercices-data.js');
EXERCICES_BASE.forEach((e) => e.images.forEach((img) => FICHIERS.push('./' + img)));

// Bibliothèque de scan (iPhone) : mise en cache la première fois qu'elle est utilisée
const CDN_AUTORISES = ['https://cdnjs.cloudflare.com/'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FICHIERS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  // Supprime les anciens caches
  e.waitUntil(
    caches.keys()
      .then((cles) => Promise.all(cles.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const memeSite = url.origin === self.location.origin;
  const cdn = CDN_AUTORISES.some((p) => req.url.startsWith(p));
  if (!memeSite && !cdn) return; // Open Food Facts, images… : réseau normal

  e.respondWith(
    caches.open(VERSION).then(async (cache) => {
      const enCache = await cache.match(req, { ignoreSearch: memeSite });
      const reseau = fetch(req).then((rep) => {
        if (rep && rep.ok) cache.put(req, rep.clone());
        return rep;
      }).catch(() => null);
      if (enCache) return enCache; // la mise à jour réseau continue en arrière-plan
      const rep = await reseau;
      if (rep) return rep;
      // Hors ligne et page inconnue : on renvoie l'accueil
      if (req.mode === 'navigate') return cache.match('./index.html');
      return new Response('', { status: 504, statusText: 'Hors ligne' });
    })
  );
});

// Toucher la notification « Repos terminé » : on revient dans l'app
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((liste) => {
    const fenetre = liste[0];
    return fenetre ? fenetre.focus() : self.clients.openWindow('./');
  }));
});
