// ---------- menu kontekstowe (prawy przycisk myszy), v50.0 ----------
// Strona: proces główny (main.js) przekazuje opis miejsca kliknięcia ('page-ctx', opis z pagectx.js), a okno rysuje menu (#cm, to samo co menu kart) i wykonuje akcje:
// na karcie przez metody <webview> (cofnij, wytnij, wklej, zaznacz wszystko, słownik), a to, czego <webview> nie umie (kopiowanie obrazu, zbadanie elementu, zapis
// strony, pobieranie, sterowanie odtwarzaczem), przez 'ctx-act' (proces główny sprawdza, że karta należy do tego okna). Zawartość zależy od tego, w co kliknięto:
// link, obraz, wideo/dźwięk, zaznaczony tekst, pole edycji (z podpowiedziami pisowni), ramka albo puste miejsce strony. „Zbadaj element” jest zawsze na końcu.
// Pola tekstowe samego interfejsu (pasek adresu, ustawienia, notatki…) też mają menu (wytnij, kopiuj, wklej, zaznacz wszystko).
const ctxHttp=u=>/^https?:\/\//i.test(String(u||''));
const ctxShort=(s,n=34)=>{ s=String(s).replace(/\s+/g,' ').trim(); return s.length>n?s.slice(0,n-1)+'…':s; };
const clipW=s=>{ try{ return window.api.clipWrite(String(s)); }catch{} };
function ctxEngine(){ const se=S.settings.search||{}; if(se.engine==='custom') return ''; const e=SE[se.engine]||SE.googleweb; return e.n.replace(/ \(.*\)$/,''); }
function ctxSearchLabel(q){ const e=ctxEngine(); return e?pfmt('Szukaj w {e}: „{q}”',{e,q:ctxShort(q)}):pfmt('Szukaj: „{q}”',{q:ctxShort(q)}); }
// nowa karta w tle: tuż za aktywną, bez przełączania (widok powstaje dopiero przy pierwszym otwarciu karty)
function bgTab(u){ const f=F(), t={id:uid(),url:u,title:''}, i=f.tabs.findIndex(x=>x.id===f.active); f.tabs.splice(i>=0?i+1:f.tabs.length,0,t); entering.add(t.id); renderTabs(); save(); return t; }
function ctxWin(u,inc){ const f=F(); if(inc) return openIncognito([{url:u}]); return newWindow(false,{id:uid(),name:f.name||'',icon:f.icon||'📁',tabs:[{id:uid(),url:u,title:''}],active:null}); }
const ctxLang=()=>IL();
function ctxItems(w,id,p){
  const it=[], A=window.api, tab=T();
  const sep=()=>{ if(it.length&&it[it.length-1]!=='sep') it.push('sep'); };
  const ACT=(act,arg)=>()=>{ try{ A.ctxAct(id,act,arg); }catch{} };
  const W=(fn)=>()=>{ try{ fn(); }catch{} };
  const here=u=>newTab(u,F().active);
  const link=p.linkURL, mail=/^mailto:/i.test(link), img=p.mediaType==='image'&&p.srcURL?p.srcURL:'', med=(p.mediaType==='video'||p.mediaType==='audio')&&p.srcURL?p.srcURL:'', sel=p.selectionText.trim(), ed=p.isEditable;
  // --- pole edycji ---
  if(ed){
    if(p.misspelledWord){
      for(const s of p.suggestions) it.push({l:s,f:W(()=>w.replaceMisspelling(s))});
      if(!p.suggestions.length) it.push({l:'Brak sugestii pisowni',off:true,f:()=>{}});
      it.push({l:'Dodaj do słownika',f:ACT('spell-add',{word:p.misspelledWord})}); sep();
    }
    const e=p.edit;
    it.push({l:'Cofnij',off:!e.undo,f:W(()=>w.undo())},{l:'Ponów',off:!e.redo,f:W(()=>w.redo())}); sep();
    it.push({l:'Wytnij',off:!e.cut,f:W(()=>w.cut())},{l:'Kopiuj',off:!e.copy,f:W(()=>w.copy())},{l:'Wklej',off:!e.paste,f:W(()=>w.paste())},
      {l:'Wklej jako zwykły tekst',off:!e.paste,f:W(()=>w.pasteAndMatchStyle())},{l:'Usuń',off:!e.delete,f:W(()=>w.delete())}); sep();
    it.push({l:'Zaznacz wszystko',off:!e.selectAll,f:W(()=>w.selectAll())}); sep();
  }
  // --- link ---
  if(link){
    if(ctxHttp(link)){
      it.push({l:'Otwórz link w nowej karcie',f:()=>here(link)},{l:'Otwórz link w tle',f:()=>bgTab(link)});
      if(!INC) it.push({l:'Otwórz link w nowym oknie',f:()=>ctxWin(link,false)});
      it.push({l:'Otwórz link w oknie incognito',f:()=>ctxWin(link,true)}); sep();
      it.push({l:'Zapisz plik z linku',f:ACT('download',{url:link})});
    }
    it.push({l:mail?'Kopiuj adres e-mail':'Kopiuj adres linku',f:()=>clipW(mail?link.replace(/^mailto:/i,'').split('?')[0]:link)});
    if(p.linkText&&!sel&&!img) it.push({l:'Kopiuj tekst linku',f:()=>clipW(p.linkText)});
    sep();
  }
  // --- obraz ---
  if(p.mediaType==='image'||p.hasImageContents&&!ed&&!med){
    if(ctxHttp(img)) it.push({l:'Otwórz obraz w nowej karcie',f:()=>here(img)},{l:'Zapisz obraz',f:ACT('download',{url:img})});
    it.push({l:'Kopiuj obraz',f:ACT('copy-image',{x:p.x,y:p.y})});
    if(ctxHttp(img)) it.push({l:'Kopiuj adres obrazu',f:()=>clipW(img)},{l:'Wyszukaj obraz w Google (Lens)',f:()=>here('https://lens.google.com/uploadbyurl?url='+encodeURIComponent(img))});
    sep();
  }
  // --- wideo / dźwięk ---
  if(p.mediaType==='video'||p.mediaType==='audio'){
    const v=p.mediaType==='video', m=p.media, M=op=>ACT('media',{op,x:p.x,y:p.y});
    it.push({l:m.paused?'Odtwórz':'Wstrzymaj',f:M('play')},{l:m.muted?'Włącz dźwięk':'Wycisz',f:M('mute')},{l:m.loop?'Wyłącz zapętlanie':'Zapętl',off:!m.canLoop,f:M('loop')},
      {l:m.controls?'Ukryj kontrolki':'Pokaż kontrolki',off:!m.canToggleControls,f:M('controls')});
    if(v) it.push({l:m.inPip?'Zamknij obraz w obrazie':'Obraz w obrazie',off:!m.pip&&!m.inPip,f:M('pip')});
    if(ctxHttp(med)){ sep(); it.push({l:v?'Otwórz wideo w nowej karcie':'Otwórz dźwięk w nowej karcie',f:()=>here(med)},{l:v?'Zapisz wideo':'Zapisz dźwięk',off:!m.canSave,f:ACT('download',{url:med})},{l:v?'Kopiuj adres wideo':'Kopiuj adres dźwięku',f:()=>clipW(med)}); }
    sep();
  }
  // --- zaznaczony tekst ---
  if(sel){
    if(!ed) it.push({l:'Kopiuj',f:W(()=>w.copy())});
    it.push({l:ctxSearchLabel(sel),f:()=>here(searchUrl(sel))});
    if(isUrl(sel)&&!/\s/.test(sel)) it.push({l:'Otwórz zaznaczony adres',f:()=>here(/^https?:\/\//i.test(sel)?sel:'https://'+sel)});
    it.push({l:'Przetłumacz zaznaczenie',f:()=>here('https://translate.google.com/?sl=auto&tl='+encodeURIComponent(ctxLang())+'&text='+encodeURIComponent(sel.slice(0,1500))+'&op=translate')});
    sep();
  }
  // --- puste miejsce strony ---
  const plain=!ed&&!link&&!sel&&p.mediaType==='none'&&!p.hasImageContents, page=p.pageURL||(tab&&tab.url)||'';
  if(plain){
    let cb=false, cf=false; try{ cb=w.canGoBack(); cf=w.canGoForward(); }catch{}
    it.push({l:'Wstecz',a:'back',off:!cb,f:W(()=>w.goBack())},{l:'Dalej',a:'forward',off:!cf,f:W(()=>w.goForward())},{l:'Odśwież',f:W(()=>w.reload())}); sep();
    it.push({l:'Zapisz stronę jako…',f:ACT('save-page',{})},{l:'Drukuj…',a:'print',f:W(()=>w.print())});
    if(ctxHttp(page)) it.push({l:'Przetłumacz stronę',f:()=>here('https://translate.google.com/translate?sl=auto&tl='+encodeURIComponent(ctxLang())+'&u='+encodeURIComponent(page))});
    sep(); it.push({l:'Kopiuj adres strony',f:()=>clipW(page)},{l:'Szukaj na stronie',a:'find',f:()=>{ if(w===curView()) act('find'); }}); sep();
    if(ctxHttp(page)) it.push({l:'Pokaż źródło strony',f:()=>here('view-source:'+page)});
  }
  // --- ramka ---
  if(p.frameURL&&p.frameURL!==p.pageURL&&ctxHttp(p.frameURL)){ sep(); it.push({l:'Otwórz ramkę w nowej karcie',f:()=>here(p.frameURL)}); }
  sep(); it.push({l:'Zbadaj element',a:'devtools',f:ACT('inspect',{x:p.x,y:p.y})});
  while(it.length&&it[it.length-1]==='sep') it.pop();
  return it;
}
function ctxView(id){ for(const w of document.querySelectorAll('webview')){ try{ if(w.getWebContentsId()===id) return w; }catch{} } return null; }
// Położenie menu: lewy górny róg tuż na prawo od kursora (na wysokości kursora). Gdy menu nie mieści się na ekranie, przesuwa się w górę o tyle, ile trzeba;
// gdy brakuje miejsca z prawej strony, otwiera się na lewo od kursora (zawsze w całości w oknie).
function ctxPlace(x,y){
  const m=$('cm'), r=m.getBoundingClientRect(), g=3, W=innerWidth, H=innerHeight;
  let left=x+g; if(left+r.width>W-6) left=x-g-r.width;
  m.style.left=Math.max(6,Math.min(left,W-r.width-6))+'px'; m.style.top=Math.max(6,Math.min(y,H-r.height-6))+'px';
}
function ctxShow(x,y,items){ showMenu(x+3,y,items); ctxPlace(x,y); }
// Uwaga: współrzędne kliknięcia ze zdarzenia 'context-menu' karty (<webview>) są względem okna aplikacji, nie karty. Menu stawiamy więc dokładnie tam, a akcje
// działające wewnątrz strony (zbadaj element, kopiuj obraz, odtwarzacz) dostają współrzędne przeliczone na układ karty.
try{ window.api.onPageCtx(m=>{ if(!m||!m.p) return; const w=ctxView(m.id); if(!w) return; const r=w.getBoundingClientRect(), p={...m.p,x:m.p.x-r.left,y:m.p.y-r.top}; ctxShow(m.p.x,m.p.y,ctxItems(w,m.id,p)); }); }
catch(e){ console.warn('Zły preload.js – podmień go na nowy',e); }
// klik lub Esc wewnątrz strony zamyka menu (zdarzenia wewnątrz <webview> nie dochodzą do dokumentu okna)
function ctxHook(w){ w.addEventListener('ipc-message',e=>{ if(e.channel==='ctx-close') closeMenu(); }); }
document.addEventListener('keydown',e=>{ if(e.key==='Escape') closeMenu(); });
// ---- pola tekstowe interfejsu Arkany ----
document.addEventListener('contextmenu',e=>{
  if(e.defaultPrevented) return; const el=e.target&&e.target.closest&&e.target.closest('input,textarea'); if(!el||el.closest('#cm')) return;
  const ty=(el.type||'text').toLowerCase(); if(el.tagName==='INPUT'&&!/^(text|search|url|email|tel|password|number)$/.test(ty)) return;
  e.preventDefault(); el.focus(); const has=el.selectionStart!==el.selectionEnd, pw=ty==='password', ro=el.readOnly||el.disabled, A=window.api;
  const pasteTxt=()=>Promise.resolve(A.clipRead()).catch(()=>'');
  const items=[{l:'Wytnij',off:!has||pw||ro,f:()=>document.execCommand('cut')},{l:'Kopiuj',off:!has||pw,f:()=>document.execCommand('copy')},
    {l:'Wklej',off:ro,f:()=>pasteTxt().then(s=>{ el.focus(); document.execCommand('insertText',false,s); })}];
  if(el.id==='url') items.push({l:'Wklej i przejdź',f:()=>pasteTxt().then(s=>{ s=String(s).trim(); if(s){ el.value=s; go(s); } })});
  items.push('sep',{l:'Zaznacz wszystko',f:()=>el.select()});
  ctxShow(e.clientX,e.clientY,items);
});
