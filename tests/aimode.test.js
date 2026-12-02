'use strict';
// v50.3: przełącznik „Tryb AI w wyszukiwarce Google”.
const { eq, ok } = require('./helpers'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
module.exports = async () => {
  const p = rd('src/js/08-panel.js'), i = p.indexOf('const SE='), j = p.indexOf('const searchUrl'), k = p.indexOf('\n', j);
  const ctx = { S: { settings: { search: { engine: 'googleweb', custom: '', ai: false } } }, encodeURIComponent }; vm.createContext(ctx);
  vm.runInContext(p.slice(i, k) + '\nglobalThis.u=searchUrl;', ctx);
  eq(ctx.u('kot pies'), 'https://www.google.com/search?q=kot%20pies&udm=14', 'domyślnie wyszukiwanie z paska adresu w widoku WWW (bez AI)');
  ctx.S.settings.search.ai = true; eq(ctx.u('kot'), 'https://www.google.com/search?q=kot', 'Tryb AI włączony: bez wymuszania widoku WWW');
  ctx.S.settings.search.engine = 'bing'; eq(ctx.u('kot'), 'https://www.bing.com/search?q=kot', 'inne wyszukiwarki bez zmian');
  const tabs = rd('src/js/07-tabs.js'), eng = rd('src/js/04-i18n-engine.js'), set = rd('src/js/09-settings.js');
  ok(/if\(!\(S\.settings\.search\|\|\{\}\)\.ai&&isG\(u\)&&x\.pathname==='\/search'/.test(tabs), 'przekierowanie na udm=14 działa tylko przy wyłączonym Trybie AI');
  ok(/ai:!!\(S\.settings\.search\|\|\{\}\)\.ai/.test(eng) && /window\.__cbc\.ai/.test(eng) && /data-cbai/.test(eng), 'skrypt strony Google dostaje ustawienie i przywraca ukryty przycisk „Tryb AI”');
  ok(/id="seai"/.test(set) && /S\.settings\.search\.ai=e\.target\.checked/.test(set), 'przełącznik w ustawieniach Wyszukiwarki');
  ok(/search:\{engine:'googleweb',custom:'',ai:false\}/.test(rd('src/js/01-state.js')), 'domyślnie Tryb AI wyłączony');
};
