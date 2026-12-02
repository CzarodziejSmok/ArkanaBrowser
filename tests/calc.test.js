'use strict';
// Kalkulator (v50.1): wyświetlacz 7-segmentowy (czcionka css/seg7.woff), trzy wyglądy cyfr, ustawienia kalkulatora, czcionka klawiszy.
const { eq, ok } = require('./helpers'), fs = require('fs'), path = require('path'), vm = require('vm'), zlib = require('zlib');
const root = path.join(__dirname, '..'), rd = f => fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n');
module.exports = async () => {
  // ---- plik czcionki: poprawny WOFF z kompletem tabel i znakami liczb ----
  const buf = fs.readFileSync(path.join(root, 'css', 'seg7.woff')); eq(buf.toString('latin1', 0, 4), 'wOFF', 'seg7.woff: nagłówek WOFF'); ok(buf.length > 600 && buf.length < 20000, 'seg7.woff: mały plik (' + buf.length + ' B)');
  const n = buf.readUInt16BE(12), tabs = {}; for (let i = 0; i < n; i++) { const o = 44 + i * 20, tag = buf.toString('latin1', o, o + 4), off = buf.readUInt32BE(o + 4), cl = buf.readUInt32BE(o + 8), ol = buf.readUInt32BE(o + 12); const raw = buf.subarray(off, off + cl); tabs[tag] = cl < ol ? zlib.inflateSync(raw) : raw; }
  for (const t of ['cmap', 'glyf', 'head', 'hhea', 'hmtx', 'loca', 'maxp', 'name', 'post', 'OS/2']) ok(tabs[t], 'seg7.woff: tabela ' + t);
  { const cm = tabs.cmap, nt = cm.readUInt16BE(2); let off = 0; for (let i = 0; i < nt; i++) { const p = cm.readUInt16BE(4 + i * 8), e = cm.readUInt16BE(6 + i * 8); if (p === 3 && e === 1) off = cm.readUInt32BE(8 + i * 8); } ok(off, 'cmap: tabela Unicode (3,1)');
    const fm = cm.readUInt16BE(off), segX2 = cm.readUInt16BE(off + 6), segs = segX2 / 2; eq(fm, 4, 'cmap: format 4'); const endO = off + 14, startO = endO + segX2 + 2, deltaO = startO + segX2, rangeO = deltaO + segX2;
    const has = cp => { for (let s = 0; s < segs; s++) { const end = cm.readUInt16BE(endO + s * 2), st = cm.readUInt16BE(startO + s * 2); if (cp >= st && cp <= end) { const ro = cm.readUInt16BE(rangeO + s * 2), d = cm.readInt16BE(deltaO + s * 2); let g; if (ro === 0) g = (cp + d) & 0xffff; else { const a = rangeO + s * 2 + ro + (cp - st) * 2; g = cm.readUInt16BE(a); if (g) g = (g + d) & 0xffff; } return g > 0; } } return false; };
    for (const ch of '0123456789.,-Ee r o') ok(has(ch.charCodeAt(0)), 'czcionka ma znak „' + ch + '”'); ok(has(0x2212) && has(0xA0), 'czcionka ma minus (−) i twardą spację'); ok(!has('A'.charCodeAt(0)) && !has('+'.charCodeAt(0)), 'czcionka nie udaje liter i operatorów (zostają w zwykłej czcionce)'); }
  ok(rd('index.html').includes("font-src 'self'"), 'CSP: czcionki tylko z plików aplikacji'); ok(fs.existsSync(path.join(root, 'tools', 'make-seg7.py')), 'jest generator czcionki (tools/make-seg7.py)');
  // ---- funkcje pomocnicze (wycinek 12-app-calc.js) ----
  const src = rd('src/js/12-app-calc.js'), blk = src.slice(src.indexOf('const CALC_DG='), src.indexOf('function mountCalc'));
  const props = {}, ctx = { S: { settings: { accs: ['#e8825a', '#5a9ee8'], accAdj: {} } }, hex: a => '#' + a.map(x => x.toString(16).padStart(2, '0')).join(''), effAcc: h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)], tmAccList: null, encodeURIComponent, Math, String, Array };
  vm.createContext(ctx); vm.runInContext(blk + ';globalThis.K={CALC_DG,calcGhost,calcFont,calcTile,calcTiles,calcColors,calcPaint};', ctx); const K = ctx.K;
  eq(K.CALC_DG, ['w', 'a', 'fx'], 'trzy wyglądy cyfr: biały, akcent, akcent z efektami');
  eq([K.calcGhost('4081.55'), K.calcGhost('−12.5e21'), K.calcGhost('Err'), K.calcGhost('0')], ['8888.88', '888.8888', '888', '8'], 'nieaktywne segmenty: ósemki pod każdą cyfrą (kropka zostaje kropką)');
  eq([K.calcFont(1, 0, 250), K.calcFont(9, 0, 250), K.calcFont(12, 1, 250), K.calcFont(20, 1, 250), K.calcFont(40, 0, 250)], [46, 46, 36, 21, 16], 'rozmiar cyfr: duży dla krótkich liczb, zmniejszany dla długich, nie mniej niż 16 px');
  ok(K.calcFont(12, 1, 250) * (11 * .6 + .22) <= 250, 'rozmiar cyfr: 12-znakowy wynik mieści się w wyświetlaczu');
  { const a = K.calcTile(96, 640, 48, 7, .55, 1), b = K.calcTile(96, 640, 48, 7, .55, 1), c2 = K.calcTile(96, 640, 48, 8, .55, 1); eq([a === b, a === c2], [true, false], 'kafelek drobinek: ten sam wzór dla tego samego ziarna');
    ok(/^url\("data:image\/svg\+xml,/.test(a) && a.endsWith('")'), 'kafelek: SVG jako adres danych'); const svg = decodeURIComponent(a.slice(a.indexOf(',') + 1, -2)); ok(svg.includes("width='96' height='640'"), 'kafelek: rozmiar 96×640 (zgodny z .sg-fx)');
    const cs = [...svg.matchAll(/cx='([\d.]+)' cy='([\d.]+)' r='([\d.]+)' fill='#fff' fill-opacity='([\d.]+)'/g)].map(m => m.slice(1).map(Number)); eq(cs.length, 48, 'kafelek: 48 drobinek');
    ok(cs.every(([x, y, r, o]) => x - r >= 0.9 && x + r <= 95.1 && y - r >= 0.9 && y + r <= 639.1 && r >= .55 && r <= 1.01 && o >= .45 && o <= .95), 'drobinki: małe (≤ 1 px), białe, półprzezroczyste i żadna nie dotyka krawędzi (kafelek bez szwów)');
    ok(new Set(cs.map(c => Math.round(c[0] / 12))).size > 5, 'drobinki rozrzucone na całej szerokości'); eq(K.calcTiles()[0], K.calcTiles()[0], 'kafelki liczone raz'); }
  { const c1 = K.calcColors([[232, 130, 90]]); eq([c1.first, c1.rgb, c1.base], ['#e8825a', '232,130,90', 'linear-gradient(90deg,#e8825a,#e8825a)'], 'jeden akcent: płaski gradient (brak przechodzenia)');
    const c2 = K.calcColors([[232, 130, 90], [90, 158, 232], [90, 232, 130]]); eq([c2.first, c2.base], ['#e8825a', 'linear-gradient(90deg,#e8825a,#5a9ee8,#5ae882,#e8825a)'], 'kilka akcentów: pętla przez wszystkie i z powrotem do pierwszego; tryb płaski bierze pierwszy');
    ctx.S.settings.accs = ['#102030', '#a0b0c0']; const st = {}; K.calcPaint({ style: { setProperty: (k, v) => { st[k] = v; } } }); eq([st['--sg1'], st['--sg-rgb'], st['--sg-base']], ['#102030', '16,32,48', 'linear-gradient(90deg,#102030,#a0b0c0,#102030)'], 'kolory z listy akcentów ustawień (bez tmAccList)'); ok(st['--sg-ta'].startsWith('url(') && st['--sg-tb'].startsWith('url('), 'kafelki drobinek trafiają do zmiennych CSS');
    ctx.tmAccList = () => [[1, 2, 3], [4, 5, 6]]; K.calcPaint({ style: { setProperty: (k, v) => { st[k] = v; } } }); eq(st['--sg1'], '#010203', 'kolory z tmAccList (z korektami motywu), gdy jest dostępna'); }
  // ---- okablowanie okna ----
  ok(/<button class="c-sb" title="Ustawienia kalkulatora">⚙<\/button><button class="c-hb"/.test(src), 'przycisk ustawień kalkulatora obok historii');
  ok(/<div class="c-rw"><div class="c-gh">8<\/div><div class="c-res">0<\/div><\/div>/.test(src), 'wyświetlacz: warstwa nieaktywnych segmentów pod wynikiem');
  ok(/\[\['w','Biały'/.test(src) && /\['a','Kolor akcentu'/.test(src) && /\['fx','Kolor akcentu z efektami'/.test(src), 'ustawienia: Biały, Kolor akcentu, Kolor akcentu z efektami');
  ok(/rs\.className='c-res sg-'\+D\.digits\+\(err\?' er':''\)/.test(src) && /if\(!CALC_DG\.includes\(D\.digits\)\) D\.digits='w';/.test(src), 'wynik dostaje klasę wyglądu z zapisanych ustawień (domyślnie biały)');
  ok(/else if\(b\.dataset\.d\) setDigits\(b\.dataset\.d\)/.test(src) && /if\(!quiet\) saveSoon\(\)/.test(src), 'wybór wyglądu jest zapamiętywany (bez zapisu przy samym otwarciu)');
  ok(/if\(err\) r='Err'/.test(src), 'błąd pokazuje „Err” (jak na kalkulatorach 7-segmentowych)');
  ok(/document\.addEventListener\('arkana-theme',onTheme\)/.test(src) && /dispatchEvent\(new Event\('arkana-theme'\)\)/.test(rd('src/js/09-settings.js')), 'zmiana motywu odświeża kolory cyfr otwartych kalkulatorów');
  // ---- CSS ----
  const css = rd('css/app.css');
  ok(/@font-face\{font-family:'Arkana Seg7';src:url\('seg7\.woff'\) format\('woff'\);unicode-range:/.test(css) && /@font-face\{font-family:'Arkana Seg7 Full';src:url\('seg7\.woff'\)/.test(css), 'CSS: dwie rodziny z tego samego pliku (cyfry / z literami E, r, o)');
  ok(/\.c-ex\{[^}]*font-family:var\(--sgf\)/.test(css) && /\.c-res\{font:400 34px\/1\.2 var\(--sgfa\)/.test(css) && /\.c-hl \.he small\{font-family:var\(--sgf\)/.test(css) && /\.c-hl \.he b\{font-family:var\(--sgfa\)/.test(css), 'czcionka 7-segmentowa: wyświetlacz, wiersz działania i historia');
  ok(/\.c-main button\{[^}]*font-family:"Helvetica Neue",Helvetica,Arial,"Liberation Sans","Segoe UI",sans-serif;font-weight:500/.test(css), 'klawisze: czcionka typu Helvetica/Arial, jak na typowych kalkulatorach');
  ok(/\.sg-w\{color:#f5f6f8\}/.test(css) && /\.sg-a\{color:var\(--sg1,var\(--acc\)\)\}/.test(css), 'CSS: tryb biały i płaski akcent');
  { const fx = css.slice(css.indexOf('.sg-fx{'), css.indexOf('@keyframes sg-a'));
    ok(/-webkit-background-clip:text;background-clip:text/.test(fx) && /color:transparent/.test(fx), 'efekty przycięte do kształtu cyfr (background-clip:text)');
    ok(/background-image:var\(--sg-ta\),var\(--sg-tb\),linear-gradient\(104deg[^;]*rgba\(255,255,255,[^;]*var\(--sg-base\)/.test(fx), 'warstwy: drobinki A i B, biała poświata, kolory akcentu');
    ok(/background-size:96px 640px,128px 720px,260% 100%,400px 100%/.test(fx) && /background-repeat:repeat,repeat,no-repeat,repeat-x/.test(fx), 'rozmiary kafelków zgodne z generatorem (96×640, 128×720) i gradientem kolorów (400 px, powtarzany)');
    ok(/drop-shadow\(0 0 var\(--sg-gr\) rgba\(var\(--sg-rgb,232,130,90\),var\(--sg-ga\)\)\)/.test(fx) && /brightness\(var\(--sg-br\)\)/.test(fx), 'pulsowanie jasności i poświaty');
    ok(/animation:sg-a 26s linear infinite,sg-b 36s linear infinite,sg-g 7s[^,]*infinite,sg-c 30s linear infinite,sg-p 3\.6s[^;]*alternate/.test(fx), 'osobne, wolne animacje: drobinki, poświata, kolory, pulsowanie');
    // zapętlenie bez szwu: przesunięcie o całą wysokość kafelka, a poziomo o całą szerokość
    const k = name => +new RegExp('@keyframes ' + name + '\\{to\\{--sg-p[ab]:(-?\\d+)px\\}\\}').exec(css)[1]; eq([k('sg-a'), k('sg-b')], [-640, -720], 'drobinki zapętlone bez szwu: przesunięcie o dokładnie wysokość kafelka');
    eq([+(640 * .15).toFixed(2), +(720 * .17778).toFixed(1)], [96, 128], 'poziomy znos drobinek to dokładnie szerokość kafelka (nachylenie: A ≈ 8,5° w prawo, B ≈ 10° w lewo)');
    ok(/@keyframes sg-c\{to\{--sg-cs:-400px\}\}/.test(css), 'kolory przesuwają się o całą szerokość gradientu (pętla)'); }
  for (const p of ['--sg-pa', '--sg-pb', '--sg-cs', '--sg-gl', '--sg-br', '--sg-gr', '--sg-ga']) ok(new RegExp('@property ' + p + '\\{syntax:').test(css), 'zarejestrowana zmienna ' + p + ' (animowalna)');
  ok(/body\.na-apps \.sg-fx\{animation:none\}/.test(css) && /prefers-reduced-motion:reduce\)\{\.sg-fx\{animation:none\}\}/.test(css), 'efekty wyłączają się z opcją „Animacje aplikacji” i przy ograniczonym ruchu');
  ok(/\.c-res\.er\{color:#ff6b5e;background:none;animation:none;filter:none/.test(css), 'błąd: czerwone cyfry bez efektów');
  ok(/\.calc:not\(\.s\) \.c-pv\.sg-fx\{animation:none\}/.test(css), 'podglądy w ustawieniach animują się tylko przy otwartych ustawieniach');
  ok(/\.c-hist,\.c-set\{position:absolute;/.test(css) && /\.calc\.h \.c-hist,\.calc\.s \.c-set\{opacity:1/.test(css), 'panel ustawień kalkulatora jak panel historii');
};
