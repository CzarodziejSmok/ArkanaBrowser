'use strict';
// v50.3: zmiana rozmiaru okna scalonego z innymi. Partnerzy podążają za przesuwaną krawędzią, styk się nie skraca, nic nie wychodzi poza obszar.
const { eq, ok } = require('./helpers'), fs = require('fs'), path = require('path'), vm = require('vm');
const src = fs.readFileSync(path.join(__dirname, '..', 'src/js/11-app-windows.js'), 'utf8').replace(/\r\n/g, '\n');
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error('brak fragmentu: ' + a); return src.slice(i, j); };
const CODE = cut('function place(w,p){', 'function savePos') + cut('// --- styki i scalanie okien ---', "addEventListener('resize'");
module.exports = async () => {
  const mk = (wins, links, round = false) => {
    const L = {}, DL = {}, bodyCls = new Set(round ? ['round'] : []);
    const mkWin = (id, [x, y, w, h]) => { const cls = new Set(); return { dataset: { app: id }, style: { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' }, isConnected: true, classList: { contains: c => cls.has(c), toggle: (c, v) => v === undefined ? (cls.has(c) ? cls.delete(c) : cls.add(c)) : (v ? cls.add(c) : cls.delete(c)), add: c => cls.add(c), remove: c => cls.delete(c) } }; };
    const W = Object.fromEntries(Object.entries(wins).map(([id, r]) => [id, mkWin(id, r)]));
    const stubEl = () => ({ addEventListener() {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, querySelector: () => ({ innerHTML: '', classList: { toggle() {}, add() {}, remove() {}, contains: () => false } }), querySelectorAll: () => [], appendChild() {}, getBoundingClientRect: () => ({ width: 1000, height: 700 }), style: {} });
    const ctx = { S: { aw: { links, pos: {} } }, clamp: (v, a, b) => Math.min(b, Math.max(a, v)), RMIN: 330, roundSync() {}, mxSet() {}, save() {}, toast() {}, t: x => x, zTop: 1, arcTouch: () => null, console, Math, Map, Set, parseFloat,
      document: { body: { classList: { contains: c => bodyCls.has(c), add() {}, remove() {}, toggle() {} } }, querySelectorAll: s => Object.values(W).filter(w => s !== '.aw:not(.out)' || !w.classList.contains('out')), querySelector: s => W[(/data-app="([^"]+)"/.exec(s) || [])[1]] || null, createElement: () => stubEl(), addEventListener: (t, f) => { (DL[t] = DL[t] || []).push(f); }, removeEventListener() {} },
      addEventListener: (t, f) => { (L[t] = L[t] || []).push(f); }, removeEventListener: (t, f) => { L[t] = (L[t] || []).filter(x => x !== f); }, $: () => stubEl() };
    ctx.winOf = id => W[id]; ctx.liveWins = () => Object.values(W).filter(w => !w.classList.contains('out')); ctx.rectOf = w => ({ x: parseFloat(w.style.left), y: parseFloat(w.style.top), w: parseFloat(w.style.width), h: parseFloat(w.style.height) });
    ctx.savePos = () => {}; ctx.mxCheck = () => {};
    ctx.isRound = () => bodyCls.has('round');
    ctx.sameR = (a, b) => ['x', 'y', 'w', 'h'].every(k => Math.abs(a[k] - b[k]) <= 1);
    vm.createContext(ctx); vm.runInContext(CODE, ctx);
    const R = id => ({ x: parseFloat(W[id].style.left), y: parseFloat(W[id].style.top), w: parseFloat(W[id].style.width), h: parseFloat(W[id].style.height) });
    // przeciągnięcie uchwytu d okna id o (dx,dy); kolejne kroki to ostatnie pozycje myszy
    const drag = (id, d, steps) => { vm.runInContext('startHold', ctx)(W[id], d, { clientX: 0, clientY: 0, shiftKey: false }); steps.forEach(([x, y]) => (L.mousemove || []).forEach(f => f({ clientX: x, clientY: y, shiftKey: false }))); (L.mouseup || []).forEach(f => f({})); };
    const esc = () => (DL.keydown || []).forEach(f => f({ key: 'Escape', stopPropagation() {}, preventDefault() {} }));
    return { W, R, drag, esc, L, DL, ctx };
  };
  const links = [['a', 'b']];
  // a nad b: a (100,100,300x200) → dolna krawędź y=300, b (100,300,300x200)
  { const m = mk({ a: [100, 100, 300, 200], b: [100, 300, 300, 200] }, [['a', 'b']]);
    m.drag('a', 's', [[0, 40]]); eq([m.R('a'), m.R('b')], [{ x: 100, y: 100, w: 300, h: 240 }, { x: 100, y: 340, w: 300, h: 200 }], 'powiększenie górnego okna od dołu: dolne jedzie z jego krawędzią, zostają złączone');
    m.drag('a', 's', [[0, -60]]); eq([m.R('a').h, m.R('b').y], [180, 280], 'zmniejszenie od dołu: dolne wraca razem z krawędzią (bez rozłączenia)'); }
  { const m = mk({ a: [100, 100, 300, 200], b: [100, 300, 300, 200] }, [['a', 'b']]);
    m.drag('a', 'n', [[0, -30]]); eq([m.R('a'), m.R('b')], [{ x: 100, y: 70, w: 300, h: 230 }, { x: 100, y: 300, w: 300, h: 200 }], 'zmiana górnej krawędzi górnego okna nie rusza dolnego (styk zostaje)'); }
  // b nad a: przesuwanie górnej krawędzi dolnego okna ciągnie górne
  { const m = mk({ a: [100, 100, 300, 200], b: [100, 300, 300, 200] }, [['a', 'b']]);
    m.drag('b', 'n', [[0, 50]]); eq([m.R('b'), m.R('a')], [{ x: 100, y: 350, w: 300, h: 150 }, { x: 100, y: 150, w: 300, h: 200 }], 'górna krawędź dolnego okna ciągnie górne okno'); }
  // pion → szerokość: styk (cała szerokość b, 300) zostaje, okno nie może być węższe od styku
  { const m = mk({ a: [100, 100, 400, 200], b: [150, 300, 300, 200] }, [['a', 'b']]);
    m.drag('a', 'e', [[-100, 0]]); eq(m.R('a').w, 350, 'okno nad innym nie zwęzi się poniżej styku (do prawej krawędzi styku 450)');
    m.drag('a', 'w', [[100, 0]]); eq([m.R('a').x, m.R('a').w], [150, 300], 'zwężenie od lewej zatrzymuje się na lewej krawędzi styku'); }
  { const m = mk({ a: [100, 100, 400, 200], b: [150, 300, 300, 200] }, [['a', 'b']]);
    m.drag('a', 'e', [[100, 0]]); eq(m.R('a').w, 500, 'poszerzenie okna nad innym jest dozwolone, dolne zostaje'); eq(m.R('b'), { x: 150, y: 300, w: 300, h: 200 }, 'dolne okno stoi w miejscu'); }
  // poziomo: a z lewej, b z prawej; szerokość a od prawej ciągnie b; wysokość: styk zostaje
  { const m = mk({ a: [100, 100, 300, 300], b: [400, 150, 300, 200] }, [['a', 'b']]);
    m.drag('a', 'e', [[40, 0]]); eq([m.R('a').w, m.R('b').x], [340, 440], 'prawa krawędź lewego okna ciągnie prawe');
    m.drag('a', 's', [[0, -200]]); eq(m.R('a').h, 250, 'wysokość lewego okna nie spadnie poniżej dolnego końca styku (350)');
    m.drag('a', 'n', [[0, 100]]); eq([m.R('a').y, m.R('a').h], [150, 200], 'zmiana od góry zatrzymana na górnym końcu styku'); }
  // łańcuch a-b-c: ciągnięcie krawędzi a przesuwa b i c
  { const m = mk({ a: [100, 50, 300, 150], b: [100, 200, 300, 150], c: [100, 350, 300, 150] }, [['a', 'b'], ['b', 'c']]);
    m.drag('a', 's', [[0, 60]]); eq([m.R('b').y, m.R('c').y], [260, 410], 'cała reszta grupy jedzie razem (b i c)'); }
  // granice: okno nie wypadnie poza obszar (700 px wysokości), blokada w najdalszej pozycji
  { const m = mk({ a: [100, 100, 300, 200], b: [100, 300, 300, 200] }, [['a', 'b']]);
    m.drag('a', 's', [[0, 900]]); eq(m.R('b').y + m.R('b').h, 700, 'dolne okno zatrzymane przy dolnej krawędzi obszaru'); eq(m.R('a').h, 400, 'górne okno zablokowane w najdalszej pozycji (nie dalej niż pozwala dolne)'); }
  { const m = mk({ a: [100, 100, 300, 200], b: [400, 100, 300, 200] }, [['a', 'b']]);
    m.drag('a', 'e', [[900, 0]]); eq(m.R('b').x + m.R('b').w, 1000, 'prawe okno zatrzymane przy prawej krawędzi obszaru'); }
  // ruch po przekątnej: blokada jednej osi nie blokuje drugiej
  { const m = mk({ a: [100, 100, 300, 200], b: [100, 300, 300, 200] }, [['a', 'b']]);
    m.drag('a', 'se', [[900, 900]]); eq([m.R('b').y + m.R('b').h, m.R('a').x + m.R('a').w], [700, 1000], 'róg: pion zablokowany przez dolne okno, poziom rośnie do krawędzi'); }
  // Esc cofa także partnerów
  { const m = mk({ a: [100, 100, 300, 200], b: [100, 300, 300, 200] }, [['a', 'b']]);
    vm.runInContext('startHold', m.ctx)(m.W.a, 's', { clientX: 0, clientY: 0, shiftKey: false }); m.L.mousemove.forEach(f => f({ clientX: 0, clientY: 50, shiftKey: false }));
    eq(m.R('b').y, 350, 'w trakcie ciągnięcia partner jedzie'); m.esc(); eq([m.R('a').h, m.R('b').y], [200, 300], 'Esc przywraca oba okna'); }
  // okno bez scalenia: stare zachowanie (nic dodatkowego się nie dzieje)
  { const m = mk({ a: [100, 100, 300, 200], b: [100, 300, 300, 200] }, []);
    m.drag('a', 's', [[0, 40]]); eq([m.R('a').h, m.R('b').y], [240, 300], 'bez scalenia drugie okno stoi w miejscu'); }
  // okno z nieaktualnym łączem (rozsunięte): bez podążania, bez blokad
  { const m = mk({ a: [100, 100, 300, 200], b: [100, 400, 300, 200] }, [['a', 'b']]);
    m.drag('a', 's', [[0, 40]]); eq([m.R('a').h, m.R('b').y], [240, 400], 'łącze bez styku (rozsunięte okna) nie powoduje podążania'); }
  // tryb okrągły: partner podąża za krawędzią koła
  { const m = mk({ a: [100, 100, 400, 400], b: [500, 100, 400, 400] }, [['a', 'b']], true);
    m.drag('a', 'e', [[40, 0]]); ok(m.R('b').x === m.R('a').x + m.R('a').w, 'okna okrągłe: prawe okno dalej styka się z lewym po zmianie rozmiaru'); }
  const sc = src;
  ok(/lk\.fol\.forEach\(f=>orig\.set\(f\.g,f\.r\)\)/.test(sc), 'okna ciągnięte za zmienianym są w zapisie do cofnięcia (Esc) i do zapisu pozycji');
};
