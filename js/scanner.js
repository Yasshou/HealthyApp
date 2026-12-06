/* =====================================================================
   SCANNER DE CODE-BARRES
   ---------------------------------------------------------------------
   1. Si le navigateur propose l'API BarcodeDetector (Chrome Android…),
      on l'utilise directement sur le flux de la caméra arrière.
   2. Sinon (iPhone/Safari, Firefox…), on charge à la demande la
      bibliothèque html5-qrcode (ZXing) depuis un CDN.
   Usage : Scanner.demarrer(conteneur) -> Promise<code> ; Scanner.arreter()
   ===================================================================== */

const Scanner = (() => {
  const URL_LIB = 'https://cdnjs.cloudflare.com/ajax/libs/html5-qrcode/2.3.8/html5-qrcode.min.js';
  const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'];
  let flux = null;          // MediaStream (mode BarcodeDetector)
  let html5 = null;         // instance html5-qrcode (mode secours)
  let actif = false;

  class ErreurScan extends Error {
    constructor(type, message) { super(message); this.type = type; }
  }

  // Traduit les erreurs de caméra en messages clairs
  function erreurCamera(e) {
    const nom = (e && (e.name || String(e))) || '';
    if (/NotAllowed|Permission/i.test(nom)) return new ErreurScan('refus', 'Accès à la caméra refusé. Autorisez la caméra dans les réglages du navigateur, ou tapez le code-barres à la main.');
    if (/NotFound|Overconstrained|DevicesNotFound/i.test(nom)) return new ErreurScan('absente', 'Aucune caméra trouvée sur cet appareil. Tapez le code-barres à la main.');
    if (/NotReadable|TrackStart/i.test(nom)) return new ErreurScan('occupee', 'La caméra est déjà utilisée par une autre application.');
    if (!window.isSecureContext) return new ErreurScan('https', 'La caméra ne fonctionne qu\'en HTTPS. Mettez l\'app en ligne (voir le guide) ou tapez le code à la main.');
    return new ErreurScan('inconnue', 'Impossible de démarrer la caméra. Tapez le code-barres à la main.');
  }

  async function detecteurNatifDispo() {
    if (!('BarcodeDetector' in window)) return false;
    try {
      const formats = await BarcodeDetector.getSupportedFormats();
      return formats.includes('ean_13');
    } catch { return false; }
  }

  function chargerLib() {
    if (window.Html5Qrcode) return Promise.resolve();
    return new Promise((ok, ko) => {
      const s = document.createElement('script');
      s.src = URL_LIB;
      s.onload = ok;
      s.onerror = () => ko(new ErreurScan('lib', 'Impossible de charger le lecteur de code-barres (connexion ?). Tapez le code à la main.'));
      document.head.appendChild(s);
    });
  }

  /** Démarre la caméra dans `conteneur` et résout avec le code lu. */
  async function demarrer(conteneur) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw window.isSecureContext
        ? new ErreurScan('absente', 'Ce navigateur ne donne pas accès à la caméra. Tapez le code-barres à la main.')
        : new ErreurScan('https', 'La caméra ne fonctionne qu\'en HTTPS. Mettez l\'app en ligne (voir le guide) ou tapez le code à la main.');
    }
    actif = true;
    conteneur.innerHTML = '';

    // ----- Mode 1 : BarcodeDetector natif -----
    if (await detecteurNatifDispo()) {
      try {
        flux = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      } catch (e) { actif = false; throw erreurCamera(e); }
      // Fenêtre fermée pendant l'autorisation : on éteint la caméra tout de suite
      if (!actif) { arreter(); return new Promise(() => {}); }
      const video = document.createElement('video');
      video.setAttribute('playsinline', '');
      video.muted = true;
      video.srcObject = flux;
      conteneur.appendChild(video);
      await video.play();
      const detecteur = new BarcodeDetector({ formats: FORMATS });
      return new Promise((resoudre) => {
        const boucle = async () => {
          if (!actif) return;
          try {
            const codes = await detecteur.detect(video);
            if (codes.length) { arreter(); resoudre(codes[0].rawValue); return; }
          } catch { /* image pas prête, on continue */ }
          setTimeout(boucle, 200);
        };
        boucle();
      });
    }

    // ----- Mode 2 : bibliothèque html5-qrcode -----
    await chargerLib();
    const zone = document.createElement('div');
    zone.id = 'zone-html5qr';
    conteneur.appendChild(zone);
    const F = window.Html5QrcodeSupportedFormats;
    html5 = new window.Html5Qrcode('zone-html5qr', {
      formatsToSupport: [F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E, F.CODE_128], verbose: false
    });
    const instance = html5;
    return new Promise((resoudre, rejeter) => {
      instance.start({ facingMode: 'environment' }, { fps: 10, qrbox: { width: 260, height: 140 } },
        (texte) => { arreter(); resoudre(texte); },
        () => { /* pas de code sur cette image : normal */ }
      ).then(() => {
        // Fenêtre fermée pendant le démarrage de la caméra : on l'éteint aussitôt
        if (!actif) eteindreHtml5(instance);
      }).catch((e) => { actif = false; rejeter(erreurCamera(e)); });
    });
  }

  /** Éteint html5-qrcode sans erreur, qu'il soit démarré ou non */
  function eteindreHtml5(h) {
    try {
      Promise.resolve(h.stop()).catch(() => {}).finally(() => { try { h.clear(); } catch { /* rien */ } });
    } catch { /* pas encore démarré : rien à arrêter */ }
  }

  /** Coupe la caméra proprement. */
  function arreter() {
    actif = false;
    if (flux) { flux.getTracks().forEach((t) => t.stop()); flux = null; }
    if (html5) { eteindreHtml5(html5); html5 = null; }
  }

  return { demarrer, arreter, ErreurScan };
})();
