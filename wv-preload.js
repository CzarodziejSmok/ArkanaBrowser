'use strict';
// Skrypt wstrzykiwany do kart (webview): wykrywa formularze logowania (zapis i wypełnianie haseł) oraz obsługuje Ctrl + kółko myszy (zoom).
// Z hostem rozmawia wyłącznie przez ipcRenderer.sendToHost; strona nie dostaje dostępu do niczego z Arkany.
const { ipcRenderer, webFrame } = require('electron');
// Logowanie Google i klucze dostępu (szczegóły w weblogin.js): skrypty dostajemy z procesu głównego i uruchamiamy w świecie strony,
// zanim wykona się jakikolwiek skrypt strony.
{ let c = null; try { c = ipcRenderer.sendSync('web-cfg'); } catch {}
  const inPage = js => { try { if (js) webFrame.executeJavaScript(js); } catch {} };
  if (c) {
    if (c.gfix) inPage(c.shim);      // API, które ma Chrome, a nie ma Electron (bez tego Google odrzuca logowanie)
    if (!c.passkeys) inPage(c.pk);   // bez systemowego okna „Zaloguj się przy użyciu klucza dostępu”
    if (c.ads) inPage(c.ads);        // blokowanie reklam w YouTube: czyszczenie odpowiedzi odtwarzacza i pomijanie reklam (adblock-page.js)
    if (c.adcss) {                   // chowanie pustych miejsc po reklamach
      const h = location.hostname, yt = /(^|\.)youtube(-nocookie)?\.com$/.test(h) && h !== 'accounts.youtube.com', css = (yt ? c.adcss.yt + '\n' : '') + c.adcss.gen;
      try { webFrame.insertCSS(css); } catch { document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = css; (document.head || document.documentElement).appendChild(s); }); }
    }
  } }
const top = window === window.top;
const visible = el => { if (!el || el.disabled) return false; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
const pwFields = () => [...document.querySelectorAll('input[type=password]')].filter(visible);
const userFor = pw => {
  const root = pw.form || document; let best = null;
  for (const c of root.querySelectorAll('input:not([type]),input[type=text],input[type=email],input[type=tel]')) if (visible(c) && (c.compareDocumentPosition(pw) & Node.DOCUMENT_POSITION_FOLLOWING)) best = c;
  return best;
};
const setVal = (el, v) => {
  if (!el) return; const d = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value'); d && d.set ? d.set.call(el, v) : (el.value = v);
  el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
};
let lastSent = 0;
function capture() {
  const pw = pwFields().find(p => p.value); if (!pw || !/^https?:$/.test(location.protocol)) return;
  const now = Date.now(); if (now - lastSent < 1500) return; lastSent = now;
  const u = userFor(pw);
  ipcRenderer.sendToHost('pw-submit', { origin: location.origin, user: u ? u.value : '', pass: pw.value });
}
if (top) {
  let announced = '';
  const announce = () => {
    const f = pwFields(); const sig = location.href + '|' + f.length; if (!f.length || announced === sig) return; announced = sig;
    ipcRenderer.sendToHost('pw-form', { origin: location.origin, hasUser: !!userFor(f[0]) });
  };
  let tm = 0; const sched = () => { clearTimeout(tm); tm = setTimeout(announce, 400); };
  document.addEventListener('DOMContentLoaded', () => { sched(); new MutationObserver(sched).observe(document.documentElement, { childList: true, subtree: true }); });
  window.addEventListener('load', sched);
  document.addEventListener('submit', capture, true);
  document.addEventListener('click', e => { const b = e.target && e.target.closest && e.target.closest('button,input[type=submit],[role=button]'); if (b && pwFields().some(p => p.value)) capture(); }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target && e.target.type === 'password') capture(); }, true);
  ipcRenderer.on('pw-fill', (_e, c) => { const pw = pwFields()[0]; if (!pw || !c) return; const u = userFor(pw); if (u && c.user) setVal(u, c.user); setVal(pw, c.pass || ''); });
}
// ---- kolor strony dla gradientu na paskach interfejsu (zob. 33-pagefx.js) ----
// Odczyt z DOM strony, bez zrzutów ekranu: kolor tła przy górnej, lewej i prawej krawędzi okna strony (elementsFromPoint + obliczone tło, z nakładaniem
// półprzezroczystych warstw). Działa tylko gdy host włączył gradient (kanał 'pg-on') i karta jest widoczna. Reaguje na zmiany wyglądu: modyfikacje DOM/klas/stylów,
// przewijanie, zmianę rozmiaru, koniec przejść i animacji CSS, zmianę trybu jasny/ciemny; dodatkowo lekki zegar (1,2 s) łapie to, co nie wywołało zdarzenia.
// Koszt: kilkanaście wywołań elementsFromPoint co najmniej 90 ms po zmianie (zdarzenia scalane, wynik wysyłany tylko gdy kolor się realnie zmienił).
// Gdy tło przy krawędzi to obraz, gradient, wideo, canvas lub ramka, strona zgłasza „niepewne” (u) i host dorzuca zrzut krawędzi (pagecolor.js).
// pg:begin
if (top) {
  const MEDIA = /^(IMG|VIDEO|CANVAS|IFRAME|EMBED|OBJECT|PICTURE)$/;
  const parseCol = s => {
    if (!s || s === 'transparent') return [0, 0, 0, 0];
    let m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[,/]\s*([\d.]+)(%?))?\s*\)$/.exec(s);
    if (m) return [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : (m[5] ? +m[4] / 100 : +m[4])];
    m = /^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+)(%?))?\s*\)$/.exec(s);
    if (m) return [+m[1] * 255, +m[2] * 255, +m[3] * 255, m[4] === undefined ? 1 : (m[5] ? +m[4] / 100 : +m[4])];
    return null;   // inna przestrzeń barw (oklch, lab…): nie umiemy policzyć, więc „niepewne”
  };
  const over = (b, f) => { const a = f[3], o = [0, 1, 2].map(i => Math.round(f[i] * a + b[i] * (1 - a))); return o; };
  const canvasCol = () => { try { const s = (getComputedStyle(document.documentElement).colorScheme || '').toLowerCase(); if (/dark/.test(s) && !/light/.test(s)) return [18, 18, 18]; } catch {} return [255, 255, 255]; };
  // kolor jednego punktu: warstwy od góry do pierwszej nieprzezroczystej, złożone od dołu; obraz/wideo/canvas/ramka lub nieczytelny kolor = niepewne
  function pointColor(x, y) {
    let els; try { els = document.elementsFromPoint(x, y); } catch { return { u: true }; }
    const layers = []; let opaque = false;
    for (const el of els) {
      let cs; try { cs = getComputedStyle(el); } catch { continue; }
      if (MEDIA.test(el.tagName) && parseFloat(cs.opacity) > 0.5) return { u: true };
      if (cs.backgroundImage && cs.backgroundImage !== 'none') return { u: true };
      const c = parseCol(cs.backgroundColor); if (c === null) return { u: true };
      const op = parseFloat(cs.opacity); if (c[3] > 0) { c[3] *= isNaN(op) ? 1 : op; if (c[3] > 0.01) layers.push(c); }
      if (c[3] >= 0.98) { opaque = true; break; }
    }
    let col = opaque ? layers.pop().slice(0, 3) : canvasCol();
    for (let i = layers.length - 1; i >= 0; i--) col = over(col, layers[i]);
    return { c: col };
  }
  function sampleEdges() {
    const W = innerWidth, H = innerHeight; if (!(W > 20 && H > 20)) return null;
    const pts = [], fr = [.1, .3, .5, .7, .9];
    for (const f of fr) { pts.push([W * f, 2]); pts.push([2, H * f]); pts.push([W - 3, H * f]); }
    const cnt = new Map(); let uns = 0;
    for (const [x, y] of pts) { const r = pointColor(x, y); if (r.u) { uns++; continue; } const k = r.c.map(v => v >> 2).join(','); const e = cnt.get(k) || { n: 0, c: r.c }; e.n++; cnt.set(k, e); }
    let best = null; for (const e of cnt.values()) if (!best || e.n > best.n) best = e;
    return { c: best ? best.c : null, u: uns * 2 >= pts.length || !best };
  }
  let on = false, tm = 0, tick = 0, last = '';
  const run = () => {
    tm = 0; if (!on || document.visibilityState === 'hidden' || !document.documentElement) return;
    let r = null; try { r = sampleEdges(); } catch {} if (!r) return;
    const key = (r.c ? r.c.map(v => v >> 1).join(',') : 'n') + (r.u ? 'u' : ''); if (key === last) return; last = key;
    try { ipcRenderer.sendToHost('pg-color', { c: r.c, u: r.u }); } catch {}
  };
  const sched = ms => { if (on && !tm) tm = setTimeout(run, ms); };
  ipcRenderer.on('pg-on', (_e, v) => { on = !!v; clearInterval(tick); tick = 0; if (on) { last = ''; sched(0); tick = setInterval(() => sched(0), 1200); } });
  const arm = () => {
    try { new MutationObserver(() => sched(90)).observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style', 'bgcolor', 'hidden', 'data-theme', 'data-color-mode', 'data-bs-theme', 'data-mode'], subtree: true, childList: true }); } catch {}
    document.addEventListener('scroll', () => sched(140), { capture: true, passive: true });
    for (const ev of ['transitionend', 'animationend', 'load']) document.addEventListener(ev, () => sched(40), true);
    addEventListener('resize', () => sched(120)); addEventListener('load', () => sched(60)); document.addEventListener('visibilitychange', () => sched(0));
    try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => sched(60)); } catch {}
    sched(0);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arm); else arm();
}
// pg:end
// menu kontekstowe Arkany (39-pagemenu.js) rysuje okno nad stroną, więc klik lub Esc w stronie ma je zamknąć
if (top) {
  document.addEventListener('mousedown', () => { try { ipcRenderer.sendToHost('ctx-close'); } catch {} }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') try { ipcRenderer.sendToHost('ctx-close'); } catch {} }, true);
}
window.addEventListener('wheel', e => { if (e.ctrlKey) { e.preventDefault(); ipcRenderer.sendToHost('zoom-wheel', e.deltaY < 0 ? 1 : -1); } }, { passive: false, capture: true });
// Przyciski myszy przypisane do skrótów (środkowy i boczne; lewego i prawego nigdy nie dotykamy): proces główny sprawdza, czy ta kombinacja
// z klawiszami modyfikującymi jest przypisana, i od razu wykonuje skrót. Jeśli tak, strona nie dostaje tego kliknięcia (nie przewija się, nie cofa itp.).
{ const num = b => b === 0 ? 1 : b === 1 ? 3 : b === 2 ? 2 : b + 1;   // numeracja jak w grach: 1 lewy, 2 prawy, 3 środkowy, 4 i 5 boczne, 6… kolejne
  let last = null, eat = -1, eatT = 0;
  const ask = e => {
    const now = Date.now(); if (last && last.b === e.button && now - last.t < 80) return last.hit;   // pointerdown i mousedown to ten sam klik
    let hit = false; try { hit = !!ipcRenderer.sendSync('mouse-key', { n: num(e.button), ctrl: !!e.ctrlKey, alt: !!e.altKey, shift: !!e.shiftKey }); } catch {}
    last = { b: e.button, t: now, hit }; return hit;
  };
  const down = e => { if (e.button === 0 || e.button === 2) return; if (ask(e)) { eat = e.button; eatT = Date.now(); e.preventDefault(); e.stopImmediatePropagation(); } else eat = -1; };
  const up = e => { if (eat === e.button && Date.now() - eatT < 1500) { e.preventDefault(); e.stopImmediatePropagation(); } };
  window.addEventListener('pointerdown', down, true); window.addEventListener('mousedown', down, true);
  window.addEventListener('pointerup', up, true); window.addEventListener('mouseup', up, true); window.addEventListener('auxclick', up, true);
}
