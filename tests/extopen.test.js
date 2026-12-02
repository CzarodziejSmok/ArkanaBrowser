'use strict';
// Adresy z innych programów (v50.0.2): pliki do pobrania nie otwierają pustej karty; karta otwarta tylko po to, by pobrać plik, zamyka się; pełny ekran filmu nie blokuje okna.
const { eq, ok } = require('./helpers'), fs = require('fs'), path = require('path'), vm = require('vm'), X = require('../extopen');
const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const H = o => ({ get: k => o[String(k).toLowerCase()] });
module.exports = async () => {
  // ---- rozpoznanie pliku po nagłówkach ----
  for (const [h, want, why] of [
    [{ 'content-disposition': 'attachment; filename="a.zip"', 'content-type': 'application/zip' }, true, 'Content-Disposition: attachment'],
    [{ 'content-type': 'application/octet-stream' }, true, 'octet-stream'], [{ 'content-type': 'application/zip' }, true, 'zip'], [{ 'content-type': 'application/vnd.microsoft.portable-executable' }, true, 'plik wykonywalny'],
    [{ 'content-type': 'text/csv; charset=utf-8' }, true, 'CSV'], [{ 'content-type': 'application/x-msdownload' }, true, 'exe'],
    [{ 'content-type': 'text/html; charset=utf-8' }, false, 'strona HTML'], [{ 'content-type': 'application/pdf' }, false, 'PDF otwiera przeglądarka'], [{ 'content-type': 'image/png' }, false, 'obraz'], [{ 'content-type': 'video/mp4' }, false, 'wideo'],
    [{ 'content-type': 'audio/mpeg' }, false, 'dźwięk'], [{ 'content-type': 'application/json' }, false, 'JSON'], [{ 'content-type': 'text/plain' }, false, 'tekst'],
    [{ 'content-disposition': 'inline; filename="a.pdf"', 'content-type': 'application/octet-stream' }, false, 'inline wygrywa'], [{}, false, 'brak nagłówków: nie zgadujemy']
  ]) eq(X.wantsDownload(H(h)), want, 'wantsDownload: ' + why);
  eq([X.wantsDownload(null), X.wantsDownload({})], [false, false], 'wantsDownload: brak nagłówków nie rzuca wyjątku');
  // ---- sondowanie adresu ----
  const mkFetch = script => { const calls = []; const f = async (url, o) => { calls.push({ m: o.method, range: o.headers && o.headers.Range, sig: o.signal, redir: o.redirect }); const s = script.shift(); if (s instanceof Error) throw s; if (s === 'hang') return new Promise((_, rej) => o.signal.addEventListener('abort', () => rej(new Error('abort')))); return s; }; f.calls = calls; return f; };
  const R = (status, h) => ({ ok: status >= 200 && status < 300, status, headers: H(h), body: { cancel() { R.cancelled = (R.cancelled || 0) + 1; } } });
  { const f = mkFetch([R(200, { 'content-disposition': 'attachment; filename=a.zip' })]); eq([await X.probe(f, 'https://cdn.x/a'), f.calls.length, f.calls[0].m, f.calls[0].redir], [true, 1, 'HEAD', 'follow'], 'sonda: HEAD z załącznikiem → plik (jedno zapytanie, z przekierowaniami)'); ok(R.cancelled >= 1, 'sonda: treść odpowiedzi nie jest pobierana (anulowana po nagłówkach)'); }
  { const f = mkFetch([R(200, { 'content-type': 'text/html' })]); eq(await X.probe(f, 'https://x'), false, 'sonda: strona HTML → nie plik'); }
  { const f = mkFetch([R(405, {}), R(206, { 'content-type': 'application/octet-stream' })]); eq([await X.probe(f, 'https://x'), f.calls.map(c => c.m), f.calls[1].range], [true, ['HEAD', 'GET'], 'bytes=0-0'], 'sonda: serwer odrzuca HEAD → GET z zakresem 0-0'); }
  { const f = mkFetch([new Error('ECONNRESET'), new Error('ECONNRESET')]); eq(await X.probe(f, 'https://x'), null, 'sonda: błąd sieci → null (adres otworzy się jak dotąd)'); }
  { const f = mkFetch([R(404, {}), R(404, {})]); eq(await X.probe(f, 'https://x'), null, 'sonda: 404 → null'); }
  { const f = mkFetch(['hang', 'hang']); const t0 = Date.now(); eq(await X.probe(f, 'https://x', 60), null, 'sonda: serwer milczy → null po limicie czasu'); ok(Date.now() - t0 < 1000, 'sonda: limit czasu działa (' + (Date.now() - t0) + ' ms)'); ok(f.calls.every(c => c.sig && c.sig.aborted), 'sonda: zawieszone zapytania są przerywane'); }
  eq([X.isBlankUrl(''), X.isBlankUrl(undefined), X.isBlankUrl('about:blank'), X.isBlankUrl('https://a.pl')], [true, true, true, false], 'isBlankUrl');
  // ---- okablowanie procesu głównego ----
  const main = rd('main.js'), dl = rd('downloads.js'), pre = rd('preload.js');
  ok(/async function openUrlInApp\(u\)/.test(main) && /w\.show\(\); w\.focus\(\);/.test(main) && /extopen\.probe\(\(url, o\) => net\.fetch\(url, o\), u\)/.test(main) && /w\.webContents\.session\.downloadURL\(u\); return;/.test(main), 'main: okno wraca na wierzch, plik z adresu zewnętrznego pobierany bez karty');
  ok(main.indexOf('session.downloadURL(u)') < main.indexOf("w.webContents.send('open-tab', u);", main.indexOf('async function openUrlInApp')), 'main: karta otwierana dopiero, gdy adres nie jest plikiem');
  ok(/!incWins\.has\(w\)\) \{\s*let dl = null;/.test(main), 'main: okna incognito nie sondują adresów (żadnych zapytań poza kartą)'); ok(/leaveHtmlFullscreen\(w\)/.test(main) && /document\.exitFullscreen\(\)/.test(main), 'main: przed otwarciem karty wychodzimy z pełnego ekranu strony');
  ok(/require\('\.\/extopen'\)/.test(dl) && /extopen\.isBlankUrl\(wc\.getURL\(\)\)\) wc\.hostWebContents\.send\('dl-close-blank', wc\.id\)/.test(dl), 'downloads.js: karta bez strony, która zaczęła pobierać, jest zgłaszana do zamknięcia'); ok(/onDlCloseBlank/.test(pre), 'preload: kanał dl-close-blank');
  ok(JSON.parse(rd('package.json')).build.files.includes('extopen.js'), 'extopen.js na liście pakowania');
  // ---- okno: zamykanie pustej karty ----
  { const src = rd('src/js/35-downloads.js'), fn = src.slice(src.indexOf('function dlCloseBlank'), src.indexOf('try{ window.api.onDlCloseBlank')), closed = [];
    const mkv = id => ({ getWebContentsId: () => id }), tabs = { a: { id: 'a', title: '' }, b: { id: 'b', title: 'Strona' } };
    const ctx = { views: { a: mkv(11), b: mkv(12), c: { getWebContentsId() { throw new Error('x'); } } }, findTab: k => tabs[k], closeTab: k => closed.push(k) }; vm.createContext(ctx); vm.runInContext(fn, ctx);
    ctx.dlCloseBlank(11); ctx.dlCloseBlank(12); ctx.dlCloseBlank(99); eq(closed, ['a'], 'okno zamyka tylko kartę bez tytułu (nigdy nie pokazała strony); karta ze stroną i nieznany id są ignorowane'); }
  // ---- okno: pełny ekran strony ----
  { const src = rd('src/js/07-tabs.js'), fn = src.slice(src.indexOf('let FSV=null;'), src.indexOf('function activate(id){')), calls = [];
    const mkw = n => ({ l: {}, addEventListener(ev, f) { this.l[ev] = f; }, executeJavaScript: js => { calls.push(n + ':' + /exitFullscreen/.test(js)); } });
    const ctx = { views: {} }; vm.createContext(ctx); vm.runInContext(fn + ';globalThis.F={fsHook,fsExit,get cur(){return FSV}};', ctx);
    const a = mkw('a'), b = mkw('b'); ctx.F.fsHook(a); ctx.F.fsHook(b); a.l['enter-html-full-screen'](); eq(ctx.F.cur === a, true, 'karta z filmem na pełnym ekranie jest zapamiętana'); ctx.F.fsExit(); eq([calls, ctx.F.cur], [['a:true'], null], 'przełączenie na inną kartę wychodzi z pełnego ekranu');
    a.l['enter-html-full-screen'](); a.l['leave-html-full-screen'](); ctx.F.fsExit(); eq(calls.length, 1, 'po normalnym wyjściu z pełnego ekranu nic nie trzeba robić');
    b.l['enter-html-full-screen'](); a.l['leave-html-full-screen'](); eq(ctx.F.cur === b, true, 'wyjście innej karty nie kasuje stanu aktywnej'); }
  { const s = rd('src/js/07-tabs.js'); ok(/function activate\(id\)\{\n  if\(FSV&&views\[id\]!==FSV\) fsExit\(\);/.test(s) && /ctxHook\(w\); fsHook\(w\);/.test(s), 'activate: przy zmianie karty wychodzimy z pełnego ekranu; każda karta zgłasza wejście i wyjście'); }
};
