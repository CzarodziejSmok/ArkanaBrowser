// ---------- pasek okna: przy zwężaniu elementy znikają od najmniej ważnego (v50.0) ----------
// Kolejność ważności (1 = zostaje najdłużej): 1 Zamknij okno, 2 Menu ⋮, 3 pasek adresu, 4 Wstecz, 5 Odśwież, 6 Maksymalizuj, 7 Dalej, 8 Minimalizuj,
// 9 Pobrane, 10 logo, 11 wskaźnik powiększenia, 12 napis „Arkana”. Znikają w odwrotnej kolejności, dokładnie tyle, ile trzeba, żeby pasek się mieścił;
// po poszerzeniu wracają. Każdy ukryty element jest dostępny w menu ⋮ (browserMenu w 29-windows.js), więc nic nie przepada bez śladu.
const BARFIT=[['#brand>span','bt'],['#zm','zm'],['#brand','brand'],['#dlb','dl'],['#wmin','min'],['#fwd','fwd'],['#wmax','max'],['#reload','rel'],['#back','back'],['#url','url'],['#menub','menu'],['#wcls','cls']];
const BF={hidden:new Set(),busy:false,raf:0};
function barFit(){
  const bar=$('bar'); if(!bar||BF.busy||!bar.clientWidth) return; BF.busy=true;
  try{
    const els=BARFIT.map(([s,k])=>[document.querySelector(s),k]).filter(x=>x[0]), hid=new Set(), over=()=>bar.scrollWidth>bar.clientWidth+1;
    for(const [el] of els) el.classList.remove('bfh');   // od zera: wynik zależy tylko od szerokości, bez „zalegającego” stanu po zwężaniu i poszerzaniu
    for(const [el,k] of els){ if(!over()) break; if(getComputedStyle(el).display==='none') continue; el.classList.add('bfh'); hid.add(k); }
    BF.hidden=hid;
  }finally{ BF.busy=false; }
}
const barFitSoon=()=>{ if(!BF.raf) BF.raf=requestAnimationFrame(()=>{ BF.raf=0; barFit(); }); };
try{ const ro=new ResizeObserver(barFitSoon); for(const id of ['bar','brand','wc','dlb','zm','menub']){ const e=$(id); if(e) ro.observe(e); } }catch{}
addEventListener('resize',barFitSoon); try{ document.fonts&&document.fonts.ready.then(barFitSoon); }catch{}
barFit();
