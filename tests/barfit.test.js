'use strict';
// Pasek okna i pasek kart przy zwężaniu (v50.0): elementy górnego paska znikają od najmniej ważnego (i wracają po poszerzeniu), a to, co zniknęło, jest w menu ⋮;
// karty, które się nie mieszczą, są przewijane, a aktywna jest zawsze widoczna.
const { eq, ok } = require('./helpers'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
module.exports = async () => {
  // ---- ważność elementów paska ----
  const ORDER = ['bt', 'zm', 'brand', 'dl', 'min', 'fwd', 'max', 'rel', 'back', 'url', 'menu', 'cls'];   // kolejność znikania: od najmniej do najbardziej ważnego
  const W = { '#brand>span': 66, '#brand': 46, '#zm': 40, '#dlb': 32, '#wmin': 46, '#fwd': 32, '#wmax': 46, '#reload': 32, '#back': 32, '#url': 136, '#menub': 32, '#wcls': 46 };   // szerokości wraz z odstępami; napis jest częścią logo
  const sel = { 'bt': '#brand>span', 'zm': '#zm', 'brand': '#brand', 'dl': '#dlb', 'min': '#wmin', 'fwd': '#fwd', 'max': '#wmax', 'rel': '#reload', 'back': '#back', 'url': '#url', 'menu': '#menub', 'cls': '#wcls' };
  const mk = (zoomed) => {
    const els = {}, cl = (e) => ({ add: c => e.set.add(c), remove: c => e.set.delete(c), contains: c => e.set.has(c) });
    for (const s of Object.keys(W)) { const e = { s, set: new Set(), hidden: s === '#zm' && !zoomed }; e.classList = cl(e); els[s] = e; }
    const hid = s => els[s].set.has('bfh') || (s === '#brand>span' && els['#brand'].set.has('bfh'));
    const width = () => 12 + Object.keys(W).reduce((a, s) => a + (els[s].hidden || hid(s) ? 0 : (s === '#brand' ? W[s] : s === '#brand>span' ? (els['#brand'].set.has('bfh') ? 0 : W[s]) : W[s])), 0);
    const bar = { clientWidth: 1000, get scrollWidth() { return Math.max(this.clientWidth, width()); } };
    const ro = [], raf = []; let rsz = null;
    const ctx = { $: id => id === 'bar' ? bar : ({ brand: els['#brand'], wc: {}, dlb: els['#dlb'], zm: els['#zm'], menub: els['#menub'] })[id] || null, document: { querySelector: s => els[s] || null, fonts: { ready: Promise.resolve() } },
      getComputedStyle: e => ({ display: e.hidden ? 'none' : '' }), ResizeObserver: class { constructor(f) { ro.push(f); } observe() {} }, requestAnimationFrame: f => { raf.push(f); return raf.length; }, addEventListener: (ev, f) => { if (ev === 'resize') rsz = f; }, Set, Object, Array, Math };
    vm.createContext(ctx); vm.runInContext(rd('src/js/38-barfit.js'), ctx);
    return { ctx, bar, els, raf, ro, hiddenKeys: () => [...vm.runInContext('BF.hidden', ctx)], fit: w => { bar.clientWidth = w; vm.runInContext('barFit()', ctx); return [...vm.runInContext('BF.hidden', ctx)]; }, rsz: () => rsz };
  };
  { const m = mk(false); eq(vm.runInContext('BARFIT.map(x=>x[1])', m.ctx), ORDER, 'kolejność znikania: napis, powiększenie, logo, pobrane, minimalizuj, dalej, maksymalizuj, odśwież, wstecz, adres, menu, zamknij');
    eq(vm.runInContext('BARFIT.map(x=>x[0])', m.ctx), ORDER.map(k => sel[k]), 'selektory elementów paska');
    eq(m.fit(1200), [], 'szeroko: nic nie znika'); const need = 12 + Object.values(W).reduce((a, b) => a + b, 0) - W['#zm'];
    ok(m.fit(need).length === 0 && m.fit(need - 2)[0] === 'bt', 'zaczyna od napisu „Arkana” dokładnie wtedy, gdy się nie mieści');
    let prev = []; const seen = [];
    for (let w = 900; w >= 40; w--) { const h = m.fit(w); ok(h.length >= prev.length && prev.every(k => h.includes(k)), 'zwężanie do ' + w + ' px: znikają tylko kolejne elementy, żaden nie wraca'); if (h.length !== prev.length) seen.push(h[h.length - 1]); prev = h;
      const exp = ORDER.filter(k => k !== 'zm').slice(0, h.length); if (JSON.stringify(h) !== JSON.stringify(exp)) { ok(false, 'kolejność znikania przy ' + w + ' px: ' + h + ' ≠ ' + exp); break; } }
    eq(seen, ORDER.filter(k => k !== 'zm'), 'przy zwężaniu znikają po kolei wszystkie elementy (powiększenie pomijane, bo nie jest widoczne)');
    eq(m.fit(40), ORDER.filter(k => k !== 'zm'), 'skrajnie wąsko: ukryte wszystko, co się da (ostatnie znika zamknięcie okna)');
    let h = m.fit(400); const h2 = m.fit(700), h3 = m.fit(400); ok(h2.length < h.length && JSON.stringify(h) === JSON.stringify(h3), 'poszerzenie przywraca elementy, a ta sama szerokość daje ten sam wynik (bez „zalegającego” stanu)'); eq(m.fit(2000), [], 'po poszerzeniu wracają wszystkie');
    ok(m.els['#wcls'].set.size === 0 && m.els['#menub'].set.size === 0, 'zamknięcie okna i menu zostają najdłużej'); }
  { const m = mk(true); const h = m.fit(530); ok(h[0] === 'bt' && h[1] === 'zm', 'wskaźnik powiększenia, gdy widoczny, znika zaraz po napisie (' + h + ')'); }
  { const m = mk(false); m.bar.clientWidth = 0; vm.runInContext('barFit()', m.ctx); eq(m.hiddenKeys(), [], 'ukryte okno (szerokość 0): bez zmian'); m.ctx.requestAnimationFrame = f => { m.raf.push(f); return 1; };
    vm.runInContext('barFitSoon();barFitSoon();barFitSoon()', m.ctx); eq(m.raf.length, 1, 'wiele zdarzeń zmiany rozmiaru → jedno przeliczenie w klatce'); ok(m.ro.length === 1 && typeof m.rsz() === 'function', 'przeliczanie po zmianie rozmiaru okna i elementów paska'); }
  // ---- CSS paska ----
  const css = rd('css/app.css');
  ok(/#bar>:not\(#url\)\{flex:none\}/.test(css) && /#bar \.bfh\{display:none!important\}/.test(css) && /#url\{flex:1;min-width:120px;/.test(css), 'CSS: przyciski się nie kurczą, ukryty element znika, adres ma minimalną szerokość 120 px');
  // ---- menu ⋮ zawiera to, co zniknęło ----
  { const src = rd('src/js/29-windows.js'), fn = src.slice(src.indexOf('function browserMenu'), src.indexOf('if(INC) document.title')), calls = []; let shown = null;
    const ctx = { $: id => ({ menub: { getBoundingClientRect: () => ({ right: 500, bottom: 40 }) }, cm: { getBoundingClientRect: () => ({ width: 200 }), style: {} }, wmin: { click: () => calls.push('min') }, wmax: { click: () => calls.push('max') } })[id], BF: { hidden: new Set() },
      V: () => ({ canGoBack: () => true, canGoForward: () => false, reload: () => calls.push('reload') }), T: () => ({ id: 'a', url: 'https://x.pl' }), zoomGet: () => 1.5, zoomSet: z => calls.push('zoom:' + z), goHome: () => calls.push('home'), act: a => calls.push('act:' + a), dlToggle: () => calls.push('dl'),
      isGp: () => false, INC: false, curView: () => ({}), showMenu: (x, y, items) => { shown = items; }, newTab() {}, newWindow() {}, toggleGlobal() {}, toggleHist() {}, toggleSet() {}, innerWidth: 1000, Math, Set };
    vm.createContext(ctx); vm.runInContext(fn, ctx); const L = () => shown.map(x => x === 'sep' ? '|' : x.l);
    vm.runInContext('browserMenu()', ctx); eq(L()[0], 'Nowa karta', 'szeroki pasek: menu bez dodatków');
    ctx.BF.hidden = new Set(['bt', 'zm', 'brand', 'dl', 'min', 'fwd', 'max', 'rel', 'back']); vm.runInContext('browserMenu()', ctx);
    eq(L().slice(0, 10), ['Strona startowa', 'Wstecz', 'Dalej', 'Odśwież', 'Pobrane', 'Przywróć powiększenie 100%', 'Minimalizuj', 'Maksymalizuj', '|', 'Nowa karta'], 'wąski pasek: ukryte przyciski są na górze menu ⋮');
    const it = shown; ok(it[1].off === false && it[2].off === true, 'Wstecz/Dalej w menu zależą od historii karty'); for (const k of [0, 1, 3, 4, 5, 6, 7]) it[k].f(); eq(calls.splice(0), ['home', 'act:back', 'reload', 'dl', 'zoom:1', 'min', 'max'], 'pozycje z menu wykonują akcje ukrytych przycisków');
    ctx.zoomGet = () => 1; ctx.BF.hidden = new Set(['zm']); vm.runInContext('browserMenu()', ctx); eq(L()[0], 'Nowa karta', 'ukryty wskaźnik bez powiększenia nie dodaje pozycji'); }
  ok(/const dlAnchor=\(\)=>\{ const r=\$\('dlb'\)\.getBoundingClientRect\(\); return r\.width\?r:\$\('menub'\)/.test(rd('src/js/35-downloads.js')), 'panel pobranych kotwiczy się przy menu, gdy przycisk jest ukryty');
  // ---- pasek kart ----
  { const src = rd('src/js/07-tabs.js'), fn = src.slice(src.indexOf('function tabsEdges'), src.indexOf('{ const ro=new ResizeObserver(fitTabs)'));
    const mkTabs = (n, rowW, active) => { const cls = new Set(), tabs = { style: { p: {}, setProperty(k, v) { this.p[k] = v; } }, scrollLeft: 0, clientWidth: 0, scrollWidth: 0, classList: { toggle: (c, v) => v ? cls.add(c) : cls.delete(c) }, getBoundingClientRect: () => ({ left: 50, right: 50 + tabs.clientWidth }), querySelector: () => active ? { getBoundingClientRect: () => active(tabs) } : null };
      const ctx = { $: id => id === 'tabs' ? tabs : id === 'tabrow' ? { clientWidth: rowW } : { offsetWidth: 30 }, F: () => ({ tabs: Array.from({ length: n }, () => ({})) }), getComputedStyle: () => ({ paddingLeft: '10px', paddingRight: '10px' }), parseFloat, Math };
      vm.createContext(ctx); vm.runInContext(fn, ctx); tabs.clientWidth = rowW - 20 - 34; return { ctx, tabs, cls, tn: () => tabs.style.p['--tn'], fit: () => vm.runInContext('fitTabs()', ctx) }; };
    { const m = mkTabs(10, 1000); m.tabs.scrollWidth = m.tabs.clientWidth; m.fit(); eq([m.cls.has('sm'), m.cls.has('xs')], [true, false], '10 kart w 1000 px: tryb „sm” (bez przycisków zamykania)'); }
    { const m = mkTabs(10, 300); m.tabs.scrollWidth = 400; m.fit(); eq([m.cls.has('sm'), m.cls.has('xs')], [true, true], 'wąskie okno: tryb „xs” (same ikony)'); }
    { const m = mkTabs(3, 2000); m.tabs.scrollWidth = m.tabs.clientWidth; m.fit(); eq([m.cls.has('sm'), m.cls.has('xs')], [false, false], 'szeroko: pełne karty'); eq(m.tn(), 3, 'liczba kart trafia do --tn (podstawa szerokości paska)'); }
    { const m = mkTabs(27, 1371); m.tabs.scrollWidth = m.tabs.clientWidth; m.fit(); eq([m.cls.has('xs'), m.tn()], [true, 27], '27 kart w szerokim oknie: tryb „xs”, ale pasek dostaje podstawę 27 × 202 px (zajmie całą szerokość, nie „zapadnie się” do treści)'); }
    { const m = mkTabs(0, 500, null); m.tabs.scrollWidth = 10; m.fit(); eq(m.tn(), 0, 'brak kart: --tn = 0 (przycisk „+” przy lewej krawędzi)'); }
    ok(/#tabs\{flex:0 1 calc\(var\(--tn,1\)\*202px\);min-width:0;/.test(css), 'CSS: podstawa szerokości paska kart = liczba kart × 202 px (a nie szerokość treści kart, która w trybie „xs” kurczyła pasek do ~30 px na kartę)');
    ok(/#tabs\.xs \.tab:not\(\.on\) \.mu\{position:absolute/.test(css), 'CSS: znaczek wyciszenia nie poszerza karty w trybie „xs”');
    { const m = mkTabs(30, 300, t => ({ left: 50 + t.clientWidth + 120, right: 50 + t.clientWidth + 216 })); m.tabs.scrollWidth = 1000; m.fit(); ok(m.tabs.scrollLeft > 0, 'aktywna karta poza prawą krawędzią: pasek przewija się do niej (' + m.tabs.scrollLeft + ')'); eq([m.cls.has('ovl'), m.cls.has('ovr')], [true, true], 'krawędzie z ukrytymi kartami są oznaczone po obu stronach'); }
    { const m = mkTabs(30, 300, () => ({ left: -200, right: -104 })); m.tabs.scrollLeft = 400; m.tabs.scrollWidth = 1000; m.fit(); ok(m.tabs.scrollLeft < 400, 'aktywna karta poza lewą krawędzią: przewinięcie w lewo'); }
    { const m = mkTabs(30, 300, t => ({ left: 60, right: 156 })); m.tabs.scrollLeft = 0; m.tabs.scrollWidth = 1000; m.fit(); eq([m.tabs.scrollLeft, m.cls.has('ovl'), m.cls.has('ovr')], [0, false, true], 'aktywna karta widoczna: bez przewijania; wygaszona tylko prawa krawędź'); }
    { const m = mkTabs(0, 500, null); m.tabs.scrollWidth = 10; ok((m.fit(), true), 'brak kart (nowy folder) nie rzuca wyjątku'); }
    ok(/\{ const ro=new ResizeObserver\(fitTabs\); ro\.observe\(\$\('tabs'\)\); ro\.observe\(\$\('tabrow'\)\); \}/.test(src) && /\$\('tabs'\)\.addEventListener\('wheel'/.test(src), 'pasek kart przelicza się po zmianie rozmiaru okna i przewija kółkiem myszy');
    { const s = rd('src/js/07-tabs.js'); ok(/addEventListener\('error',e=>\{ const im=e\.target;[^\n]*replaceWith\(i\)/.test(s), 'ikona karty, której nie da się wczytać, zostaje zastąpiona gwiazdką (brak niewidocznych kart w trybie xs)'); }
    ok(/#tabs\{[^}]*overflow-x:auto;overflow-y:hidden;scrollbar-width:none\}/.test(css) && /#tabs\.ovl\.ovr\{/.test(css), 'CSS: poziome przewijanie bez paska i wygaszone krawędzie'); }
};
