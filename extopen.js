'use strict';
// Adresy otwierane z innych programów (np. link z Discorda, gdy Arkana jest przeglądarką domyślną). Jeśli adres wskazuje plik do pobrania, nie otwieramy dla niego karty:
// pusta biała karta po starcie pobierania jest bezużyteczna, a przy filmie na pełnym ekranie potrafiła zablokować okno. Rozpoznajemy to po nagłówkach odpowiedzi
// (HEAD, a gdy serwer go nie obsługuje – GET z zakresem bajtów, przerwany zaraz po nagłówkach). Gdy nie da się ustalić, zwracamy null i adres otwiera się jak dotąd.
const RENDERED = /^(text\/|image\/|video\/|audio\/|font\/|application\/(pdf|json|ld\+json|xml|xhtml\+xml|javascript|x-javascript|rss\+xml|atom\+xml|manifest\+json))/i;   // to wyświetla sama przeglądarka
function wantsDownload(headers) {
  const get = k => { try { return String((headers && headers.get && headers.get(k)) || ''); } catch { return ''; } };
  const cd = get('content-disposition'); if (/^\s*attachment\b/i.test(cd)) return true; if (/^\s*inline\b/i.test(cd)) return false;
  const ct = get('content-type').split(';')[0].trim().toLowerCase(); if (!ct) return false;
  if (/^text\/(csv|comma-separated-values|tab-separated-values)$/.test(ct)) return true;
  return !RENDERED.test(ct);
}
// fetchFn(url, opts) → Response (np. net.fetch); zwraca true (plik), false (strona do wyświetlenia) albo null (nie wiadomo)
async function probe(fetchFn, url, ms = 4000) {
  const run = async opts => {
    const ac = new AbortController(), tm = setTimeout(() => ac.abort(), ms);
    try { const r = await fetchFn(url, { redirect: 'follow', ...opts, signal: ac.signal }); try { if (r && r.body && r.body.cancel) r.body.cancel(); } catch {} return r; } finally { clearTimeout(tm); }
  };
  let r = null; try { r = await run({ method: 'HEAD' }); } catch {}
  if (!r || !r.ok) { try { r = await run({ method: 'GET', headers: { Range: 'bytes=0-0' } }); } catch { r = null; } }
  if (!r || !r.ok) return null;
  return wantsDownload(r.headers);
}
// karta, która nie pokazała jeszcze żadnej strony (pusty lub about:blank adres ostatniej zatwierdzonej nawigacji)
const isBlankUrl = u => !u || u === 'about:blank';
module.exports = { wantsDownload, probe, isBlankUrl, RENDERED };
