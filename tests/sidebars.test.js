'use strict';
// v50.2: przycisk maksymalizacji w oknach aplikacji, blokada zwiniętych pasków, zaznaczenie ikony ustawień i zaokrąglone zaznaczenia na paskach.
const { eq, ok } = require('./helpers'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
module.exports = async () => {
  const win = rd('src/js/11-app-windows.js'), css = rd('css/app.css'), set = rd('src/js/09-settings.js');
  // ---- logika maksymalizacji (wycinek z 11-app-windows.js na atrapach) ----
  const cut = (a, b) => { const i = win.indexOf(a), j = win.indexOf(b, i); return win.slice(i, j); };
  const code = cut('function awArea()', '// --- styki i scalanie okien') ;
  ok(win.includes('class="awm"') && win.includes('toggleMax'), 'okno ma przycisk .awm i funkcję toggleMax');
  const mk = (round) => {
    const rects = { aws: { left: 0, top: 46, right: 1000, bottom: 700 }, main: { left: 0, top: 130, right: 1000, bottom: 700 }, sidewrap: { right: 52 }, rwrap: { left: 948 } };
    const mkEl = (r) => ({ getBoundingClientRect: () => r, classList: { contains: () => false }, style: {} });
    const els = { aws: mkEl(rects.aws), main: mkEl(rects.main), sidewrap: mkEl(rects.sidewrap), rwrap: mkEl(rects.rwrap) };
    const cls = new Set(), mkW = (x, y, w, h) => { const st = { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' }; return { style: st, dataset: { app: 'calc' }, isConnected: true, __mxT: null, classList: { toggle: (c, v) => v ? cls.add(c) : cls.delete(c), contains: c => cls.has(c), add: c => cls.add(c), remove: c => cls.delete(c) }, querySelector: () => ({}) }; };
    const ctx = { $: id => els[id], getComputedStyle: () => ({ display: '' }), isRound: () => round, RMIN: 330, innerWidth: 1000, S: { aw: { prev: {} } }, APP: { calc: { w: 320, h: 480 } }, an: () => false, roundSync() {}, updateContacts() {}, savePos() {}, setTimeout, clearTimeout };
    ctx.rectOf = w => ({ x: parseFloat(w.style.left), y: parseFloat(w.style.top), w: parseFloat(w.style.width), h: parseFloat(w.style.height) });
    ctx.place = (w, p) => { w.style.left = p.x + 'px'; w.style.top = p.y + 'px'; w.style.width = p.w + 'px'; w.style.height = p.h + 'px'; if (w.__mxT && !vm.runInContext('sameR', ctx)(p, w.__mxT)) { w.__mxT = null; vm.runInContext('mxSet', ctx)(w, false); } };
    vm.createContext(ctx); vm.runInContext(code, ctx);
    return { ctx, mkW, cls };
  };
  { const m = mk(false), w = m.mkW(100, 150, 320, 480), R = x => m.ctx.rectOf(x);
    eq(vm.runInContext('awArea()', m.ctx), { x: 52, y: 84, w: 896, h: 570 }, 'obszar: między paskami bocznymi, pod paskiem kart (współrzędne względem #aws)');
    m.ctx.toggleMax(w); eq(R(w), { x: 52, y: 84, w: 896, h: 570 }, 'klik: okno zajmuje cały obszar (także gdy stało gdzie indziej)');
    ok(m.cls.has('mx') && m.ctx.S.aw.prev.calc.x === 100, 'klasa .mx ustawiona, poprzednie miejsce zapamiętane');
    m.ctx.place(w, { x: 60, y: 84, w: 896, h: 570 }); ok(!m.cls.has('mx') && w.__mxT === null, 'przesunięcie okna zdejmuje maksymalizację (przycisk wraca do ikony maksymalizacji)');
    m.ctx.toggleMax(w); m.ctx.toggleMax(w); eq(R(w), { x: 60, y: 84, w: 896, h: 570 }, 'drugi klik przywraca miejsce i rozmiar sprzed maksymalizacji');
    ok(!m.cls.has('mx') && m.ctx.S.aw.prev.calc === undefined, 'po przywróceniu przycisk znów maksymalizuje, zapis poprzedniego miejsca usunięty');
    const w2 = m.mkW(52, 84, 896, 570); m.ctx.mxCheck(w2); ok(m.cls.has('mx'), 'okno już leżące na całym obszarze od razu pokazuje przycisk przywracania');
    m.ctx.toggleMax(w2); eq(R(w2), { x: Math.max(80, 500 - 160), y: 90, w: 320, h: 480 }, 'bez zapisanego miejsca przywraca domyślny rozmiar aplikacji'); }
  { const m = mk(true), w = m.mkW(100, 150, 400, 400); m.ctx.toggleMax(w); eq(m.ctx.rectOf(w), { x: 52 + (896 - 570) / 2, y: 84, w: 570, h: 570 }, 'okno okrągłe: największy kwadrat na środku obszaru'); }
  // ---- zakończenia klas, zamknięcie ustawień ----
  ok(/\$\('gear'\)\.classList\.toggle\('on',o\)/.test(set), 'ikona ustawień dostaje klasę .on razem z otwarciem ustawień (jak ChangeLog)');
  ok(/c\.toggle\('sblock',!!u\.sblock\)/.test(set) && /id="sblock"/.test(set), 'opcja blokady pasków: klasa body.sblock i przełącznik w Interfejsie');
  ok(/sblock:false/.test(rd('src/js/01-state.js')), 'domyślnie paski rozwijają się (sblock:false)');
  // ---- CSS: blokada rozwijania ----
  const hov = css.match(/[^{}\n]*:hover[^{}\n]*\{[^}]*(width:(184|204)px|opacity:1)[^}]*\}/g) || [];
  const bad = hov.filter(r => /#(sidewrap|rwrap):hover/.test(r) && !/hist-open/.test(r) && !/body:not\(\.sblock\)[^,]*#(sidewrap|rwrap):hover/.test(r.split(',')[0]));
  eq(bad, [], 'każda reguła rozwijania po najechaniu jest wyłączana przez body.sblock');
  // ---- CSS: zaznaczenia ----
  ok(/#side \.fd::before\{left:0;width:var\(--lhw\)\}/.test(css) && /#rside \.fd::before\{right:0;width:var\(--rhw\)\}/.test(css), 'zaznaczenie liczone od szerokości paska (--lhw, --rhw)');
  ok(/@property --lhw/.test(css) && /@property --rhw/.test(css), 'zmienne szerokości są rejestrowane (przejście razem z paskiem)');
  ok(/#side\{--lhw:35px;transition:width \.28s cubic-bezier\(\.4,0,\.2,1\) \.2s,box-shadow \.28s \.2s,--lhw \.28s cubic-bezier\(\.4,0,\.2,1\) \.2s\}/.test(css), 'lewy pasek: --lhw ma ten sam czas, krzywą i opóźnienie co width');
  ok(/#rside\{--rhw:35px;transition:width \.28s cubic-bezier\(\.4,0,\.2,1\) \.2s,box-shadow \.28s \.2s,--rbw[^;]*,--rhw \.28s cubic-bezier\(\.4,0,\.2,1\) \.2s\}/.test(css), 'prawy pasek: --rhw ma ten sam czas co width');
  ok(/#side \.fd\.on::before\{[^}]*inset 2px 0 0 var\(--acc\)/.test(css), 'lewy pasek: mocne zaznaczenie po zewnętrznej stronie jak dotąd');
  ok(/\.aw\.mx \.awm \.m2\{display:block\}/.test(css) && /\.awm \.m2,\.aw\.mx \.awm \.m1\{display:none\}/.test(css), 'ikona maksymalizacji/przywracania przełączana klasą .mx');
};
