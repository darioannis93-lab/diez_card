/* =====================================================================
   PORTAFOGLIO COLLEZIONISMO — Carte · Box Sealed · Magazine · Videogiochi
   v2 — dati in localStorage, foto in IndexedDB, installabile su iPhone (PWA)
   ===================================================================== */

/* ================= COSTANTI ================= */
const WORLDS = {
  carte: { label:'Carte',       icon:'🎴', color:'#7c5cff' },
  box:   { label:'Box Sealed',  icon:'📦', color:'#4f8bff' },
  magaz: { label:'Magazine',    icon:'📚', color:'#00d4a6' },
  games: { label:'Videogiochi', icon:'🎮', color:'#ffc44d' }
};
const WK = Object.keys(WORLDS);
const LS_KEY   = 'portafoglioApp_v2';
const LS_OLD   = 'cardPortfolio_v1';   // vecchio archivio da migrare
const APP_VER  = '2.1.1';

let state = { items: [], sales: [] };

/* ================= UTILS ================= */
const el = id => document.getElementById(id);
const eur = n => (n===null||n===undefined||isNaN(n)) ? '—'
  : '€ ' + Number(n).toLocaleString('it-IT',{minimumFractionDigits:2,maximumFractionDigits:2});
const eur0 = n => (n===null||n===undefined||isNaN(n)) ? '—'
  : '€ ' + Number(n).toLocaleString('it-IT',{maximumFractionDigits:0});
const pct = n => (n===null||n===undefined||!isFinite(n)) ? '—' : (n>=0?'+':'') + n.toFixed(1) + '%';
const num = n => Number(n||0).toLocaleString('it-IT');
const qta = (n, sing, plur) => `${num(n)} ${n===1?sing:plur}`;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,7);
const esc = s => String(s ?? '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const today = () => { const d=new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };
const fmtDate = d => { if(!d) return '—'; const p=String(d).split('-'); return p.length===3 ? `${p[2]}/${p[1]}/${p[0]}` : d; };
const fmtTime = ts => { if(!ts) return 'mai'; const d=new Date(ts);
  return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0'); };
const fmtWhen = ts => { if(!ts) return 'mai'; const d=new Date(ts);
  return `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}/${d.getFullYear()} ${fmtTime(ts)}`; };

/* accetta 1.234,56 | 12,5 | 12.5 | € 12 5 */
function numParse(v){
  if(typeof v === 'number') return isFinite(v) ? v : 0;
  if(v===null || v===undefined) return 0;
  let s = String(v).replace(/[€\s]/g,'').trim();
  if(!s) return 0;
  if(s.includes(',')) s = s.replace(/\./g,'').replace(',','.');
  const n = parseFloat(s);
  return isFinite(n) ? n : 0;
}
const signed = (n, fmt=eur) => (n>=0?'+':'−') + fmt(Math.abs(n));
const plClass = n => n>0 ? 'pos' : n<0 ? 'neg' : '';

function toast(msg, isErr){
  const t = el('toast');
  t.textContent = msg; t.className = 'toast show' + (isErr ? ' err' : '');
  clearTimeout(t._t); t._t = setTimeout(()=>{ t.className = 'toast'; }, 2600);
}

/* ================= ARCHIVIO FOTO + COPIA AUTOMATICA (IndexedDB) ================= */
const DB_NAME='portafoglioFotoDB', DB_VER=2, STORE='photos', BK='bkup';
let dbp = null;
function db(){
  if(dbp) return dbp;
  dbp = new Promise((res,rej)=>{
    if(!('indexedDB' in window)) return rej(new Error('IndexedDB non disponibile'));
    const r = indexedDB.open(DB_NAME, DB_VER);
    r.onupgradeneeded = () => {
      const d = r.result;
      if(!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE);
      if(!d.objectStoreNames.contains(BK))    d.createObjectStore(BK);
    };
    r.onsuccess = () => res(r.result);
    r.onerror   = () => rej(r.error);
  });
  return dbp;
}
async function idbPut(key, val){
  const d = await db();
  return new Promise((res,rej)=>{ const t=d.transaction(STORE,'readwrite'); t.objectStore(STORE).put(val,key);
    t.oncomplete=()=>res(); t.onerror=()=>rej(t.error); t.onabort=()=>rej(t.error); });
}
async function idbGet(key){
  const d = await db();
  return new Promise((res,rej)=>{ const t=d.transaction(STORE,'readonly'); const r=t.objectStore(STORE).get(key);
    r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error); });
}
async function idbDel(key){
  const d = await db();
  return new Promise((res,rej)=>{ const t=d.transaction(STORE,'readwrite'); t.objectStore(STORE).delete(key);
    t.oncomplete=()=>res(); t.onerror=()=>rej(t.error); });
}
async function idbAllKeys(){
  const d = await db();
  return new Promise((res,rej)=>{ const t=d.transaction(STORE,'readonly'); const r=t.objectStore(STORE).getAllKeys();
    r.onsuccess=()=>res(r.result||[]); r.onerror=()=>rej(r.error); });
}
async function idbClear(){
  const d = await db();
  return new Promise((res,rej)=>{ const t=d.transaction(STORE,'readwrite'); t.objectStore(STORE).clear();
    t.oncomplete=()=>res(); t.onerror=()=>rej(t.error); });
}

/* stato in localStorage — salvataggio automatico a OGNI modifica (+ copia in IndexedDB) */
let lastSave = 0;
function saveState(){
  try{ localStorage.setItem(LS_KEY, JSON.stringify(state)); }
  catch(e){ toast('Memoria piena: esporta un backup', true); }
  lastSave = Date.now();
  try{ localStorage.setItem(LS_KEY+':save', String(lastSave)); }catch(e){}
  updateSaveBadge();
  mirror();
}
function updateSaveBadge(){
  const t = lastSave ? 'salvato ' + fmtTime(lastSave) : '';
  ['saveBadge','saveBadge2'].forEach(id=>{ const n=el(id); if(n) n.textContent = t; });
}

/* copia automatica in un archivio separato (IndexedDB): secondo salvataggio indipendente */
let _mirroring = false, _mirrorDirty = false;
async function mirror(){
  if(_mirroring){ _mirrorDirty = true; return; }
  _mirroring = true;
  try{
    do{
      _mirrorDirty = false;
      const snapshot = JSON.stringify({ at:Date.now(), items:state.items, sales:state.sales });
      const d = await db();
      await new Promise((res,rej)=>{
        const t = d.transaction(BK,'readwrite');
        t.objectStore(BK).put(JSON.parse(snapshot), 'auto');
        t.oncomplete = res; t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
      });
    } while(_mirrorDirty);
  }catch(e){}
  _mirroring = false;
}
async function readMirror(){
  try{
    const d = await db();
    return await new Promise((res,rej)=>{
      const t = d.transaction(BK,'readonly'); const q = t.objectStore(BK).get('auto');
      q.onsuccess = () => res(q.result||null); q.onerror = () => rej(q.error);
    });
  }catch(e){ return null; }
}
/* se l'archivio principale risulta vuoto ma la copia automatica no → proponi il recupero */
async function checkMirror(){
  const hasLocal = !!localStorage.getItem(LS_KEY);
  if(hasLocal && state.items.length) return;
  const m = await readMirror();
  if(!m || !Array.isArray(m.items) || !m.items.length) return;
  const ok = confirm(`Ho trovato una COPIA AUTOMATICA del ${fmtWhen(m.at)}:\n` +
    `${qta(m.items.length,'oggetto','oggetti')}, ${qta((m.sales||[]).length,'vendita','vendite')}.\n\n` +
    `L'archivio principale risulta vuoto (${hasLocal?'salvataggio corrotto':'nessun archivio locale'}).\n` +
    `Vuoi recuperarla adesso?\n\n` +
    `(Se hai svuotato tutto di proposito, premi Annulla.)`);
  if(!ok) return;
  state = { items:m.items, sales:Array.isArray(m.sales)?m.sales:[] };
  saveState(); renderAll();
  toast('Copia recuperata dalla copia automatica ✓');
}
/* verifica che il dispositivo possa davvero salvare (in navigazione anonima/no non si può) */
function storageCheck(){
  try{
    const k = '__test_' + Date.now();
    localStorage.setItem(k, '1'); localStorage.removeItem(k);
    return true;
  }catch(e){ return false; }
}
function storageGuard(){
  if(storageCheck()) return true;
  const w = el('storageWarn');
  if(w){
    w.style.display = 'block';
    w.innerHTML = '<b>⚠️ Questo browser sta bloccando i salvataggi.</b> ' +
      'Se sei in <b>navigazione anonima</b> (o con i dati dei siti web disattivati), tutto quello che scrivi ' +
      '<b>sparisce chiudendo l\'app</b>: esci dalla navigazione anonima e riapri l\'indirizzo.';
  }
  toast('Salvataggi bloccati: sei in navigazione anonima?', true);
  return false;
}
async function askPersistent(){
  try{ if(navigator.storage && navigator.storage.persist && !await navigator.storage.persisted()) await navigator.storage.persist(); }catch(e){}
}
function loadState(){
  try{
    const s = JSON.parse(localStorage.getItem(LS_KEY));
    if(s && Array.isArray(s.items) && Array.isArray(s.sales)) return s;
  }catch(e){}
  return { items: [], sales: [] };
}

/* ================= MIGRAZIONE v1 ================= */
function migrateV1(){
  let o = null;
  try{ o = JSON.parse(localStorage.getItem(LS_OLD)); }catch(e){ return false; }
  if(!o || !Array.isArray(o.cards) || !o.cards.length) return false;
  const map = {};
  (o.cards||[]).forEach(c=>{
    const soldQty = (o.moves||[]).filter(m=>m.cardId===c.id && m.type==='vendita').reduce((t,m)=>t+(+m.qty||0),0);
    const qty = Math.max(1, (+c.qty||0) + soldQty);
    const acq = (o.moves||[]).find(m=>m.cardId===c.id && m.type==='acquisto');
    const unit = (+c.qty>0) ? (+c.invested||0)/(+c.qty) : (acq ? +acq.price : +c.value||0);
    const extra = [c.set?('Serie: '+c.set):'', c.rarity?('Rarità: '+c.rarity):'', c.condition?('Condizione: '+c.condition):'']
      .filter(Boolean).join(' · ');
    const it = {
      id: c.id || uid(), world:'carte', name:c.name||'Senza nome',
      purchaseDate: c.createdAt || (acq && acq.date) || today(),
      qty, price:+unit.toFixed(2), grading:0, value:+c.value||0,
      notes: [extra, c.notes||''].filter(Boolean).join('\n'),
      photos: [], createdAt: today()
    };
    state.items.push(it); map[c.id] = it.id;
  });
  (o.moves||[]).filter(m=>m.type==='vendita' && map[m.cardId]).forEach(m=>{
    state.sales.push({ id:m.id||uid(), itemId:map[m.cardId], date:m.date||today(), qty:+m.qty||1, price:+m.price||0, notes:m.notes||'' });
  });
  saveState();
  return true;
}

/* ================= CALCOLI ================= */
/* Costo unitario = prezzo acquisto + gradazione (la gradazione è capitale) */
function statsOf(i){
  const lots   = state.sales.filter(s=>s.itemId===i.id);
  const soldQty= lots.reduce((t,s)=>t+(+s.qty||0),0);
  const qty    = +i.qty||0;
  const remain = Math.max(0, qty - soldQty);
  const unit   = (+i.price||0) + (+i.grading||0);
  const cap    = unit*qty;
  const remCap = unit*remain;
  const market = (+i.value||0)*remain;
  const openPL = market - remCap;
  const realiz = lots.reduce((t,s)=>t+(+s.qty||0)*((+s.price||0)-unit),0);
  const gross  = lots.reduce((t,s)=>t+(+s.qty||0)*(+s.price||0),0);
  return {
    lots, soldQty, remain, unit, cap, remCap, market, openPL, realiz, gross,
    totalPL: openPL + realiz,
    openPct: remCap>0 ? openPL/remCap*100 : null,
    totPct:  cap>0 ? (openPL+realiz)/cap*100 : null,
    status:  remain<=0 ? 'sold' : (soldQty>0 ? 'partial' : 'open')
  };
}
function agg(items){
  const a = { n:items.length, pieces:0, value:0, cap:0, remCap:0, openPL:0, realiz:0, gross:0, soldPieces:0 };
  items.forEach(i=>{
    const s = statsOf(i);
    a.pieces += s.remain; a.value += s.market; a.cap += s.cap; a.remCap += s.remCap;
    a.openPL += s.openPL; a.realiz += s.realiz; a.gross += s.gross; a.soldPieces += s.soldQty;
  });
  a.totalPL = a.openPL + a.realiz;
  a.openPct = a.remCap>0 ? a.openPL/a.remCap*100 : null;
  a.totPct  = a.cap>0 ? a.totalPL/a.cap*100 : null;
  return a;
}
const itemById = id => state.items.find(i=>i.id===id);
const worldLabel = w => (WORLDS[w]||{label:'—'}).label;
const worldIcon  = w => (WORLDS[w]||{icon:'📦'}).icon;

function dateOK(d, from, to){
  const v = d ? String(d) : '';
  if(from && (!v || v < from)) return false;
  if(to   && (!v || v > to))   return false;
  return true;
}

/* ================= NAVIGAZIONE ================= */
const ui = { page:'dash', world:'carte', tab:'open', sort:'date_desc' };

function go(page){
  ui.page = page;
  document.querySelectorAll('[data-page]').forEach(b=>b.classList.toggle('active', b.dataset.page===page));
  document.querySelectorAll('.page').forEach(p=>p.classList.toggle('active', p.id==='page-'+page));
  renderAll();
  window.scrollTo(0,0);
}
function openWorld(w){ ui.world = w; ui.tab='open'; go('portfolio'); }
function setTab(t){
  ui.tab = t;
  document.querySelectorAll('#statusTabs .tab').forEach(b=>b.classList.toggle('active', b.dataset.tab===t));
  el('filtersOpen').style.display = t==='open' ? 'flex' : 'none';
  el('filtersSold').style.display = t==='sold' ? 'flex' : 'none';
  renderPortfolio();
}
function setWorld(w){
  ui.world = w;
  document.querySelectorAll('.chip').forEach(b=>b.classList.toggle('active', b.dataset.world===w));
  renderPortfolio();
}

/* ================= RENDER: DASHBOARD ================= */
function renderDash(){
  const all = agg(state.items);
  const box = el('statsBox');
  if(!state.items.length){
    box.innerHTML = `<div class="stat accent" style="grid-column:1/-1"><div class="lbl">Inizia ora</div>
      <div class="val">Nessun oggetto</div><div class="sub">Registra il primo acquisto: premi <b>＋ Acquisto</b> in alto.</div></div>`;
    el('allocBox').innerHTML = '';
    el('worldRows').innerHTML = `<div class="empty"><div class="big">💼</div>Nessun macromondo popolato.</div>`;
    el('topRows').innerHTML = `<div class="empty"><div class="big">📈</div>Nessuna performance.</div>`;
    el('botRows').innerHTML = `<div class="empty"><div class="big">📉</div>Nessuna performance.</div>`;
    el('recentRows').innerHTML = `<div class="empty"><div class="big">🧾</div>Nessun movimento registrato.</div>`;
    return;
  }

  box.innerHTML = `
    <div class="stat accent"><div class="lbl">Valore di mercato</div><div class="val">${eur(all.value)}</div>
      <div class="sub">${num(all.pieces)} pezzi in portafoglio</div></div>
    <div class="stat"><div class="lbl">Capitale investito</div><div class="val">${eur(all.cap)}</div>
      <div class="sub">${eur(all.remCap)} ancora in portafoglio</div></div>
    <div class="stat ${all.openPL>=0?'win':'loss'}"><div class="lbl">P/L non realizzato</div>
      <div class="val ${plClass(all.openPL)}">${signed(all.openPL)}</div><div class="sub">${pct(all.openPct)} sul capitale residuo</div></div>
    <div class="stat ${all.realiz>=0?'win':'loss'}"><div class="lbl">P/L realizzato</div>
      <div class="val ${plClass(all.realiz)}">${signed(all.realiz)}</div>
      <div class="sub">${num(all.soldPieces)} pezzi venduti · ${eur(all.gross)} incassati</div></div>
    <div class="stat ${all.totalPL>=0?'win':'loss'}"><div class="lbl">P/L complessivo</div>
      <div class="val ${plClass(all.totalPL)}">${signed(all.totalPL)}</div><div class="sub">${pct(all.totPct)} sul capitale</div></div>`;

  /* allocazione per macromondo */
  const per = WK.map(w=>({ w, items: state.items.filter(i=>i.world===w) })).map(x=>({...x, a:agg(x.items)}));
  const tot = per.reduce((t,p)=>t+p.a.value,0) || 1;
  el('allocBox').innerHTML = `<div class="alloc">` +
    per.filter(p=>p.a.value>0).map(p=>`<i style="width:${(p.a.value/tot*100).toFixed(2)}%;background:${WORLDS[p.w].color}"></i>`).join('') +
    `</div><div class="alloc-legend">` +
    per.map(p=>`<span><i class="dot" style="background:${WORLDS[p.w].color}"></i>${WORLDS[p.w].label} <b>${eur0(p.a.value)}</b> ${(p.a.value/tot*100).toFixed(0)}%</span>`).join('') +
    `</div>`;

  /* tabella per macromondo */
  el('worldRows').innerHTML = per.map(p=>{
    const a = p.a;
    return `<div class="mini-row" style="cursor:pointer" onclick="openWorld('${p.w}')">
      <div class="mini-thumb" style="background:${WORLDS[p.w].color}22">${WORLDS[p.w].icon}</div>
      <div class="mini-info"><div class="n">${WORLDS[p.w].label}</div>
        <div class="s">${a.n} oggetti · ${num(a.pieces)} pezzi · ${eur(a.value)}</div></div>
      <div class="mini-val">${signed(a.totalPL)}<span class="d ${plClass(a.totalPL)}">${pct(a.totPct)}</span></div></div>`;
  }).join('');

  /* top / bottom in corso */
  const held = state.items.filter(i=>statsOf(i).remain>0).map(i=>({i,s:statsOf(i)}))
    .filter(x=>x.s.remCap>0 || x.s.market>0).sort((a,b)=>b.s.openPL-a.s.openPL);
  const row = x => `<div class="mini-row" onclick="openWorld('${x.i.world}')">
      <div class="mini-thumb" data-thumb="${(x.i.photos||[])[0]||''}">${(x.i.photos||[]).length?'':'📦'}</div>
      <div class="mini-info"><div class="n">${esc(x.i.name)}</div>
        <div class="s">${WORLDS[x.i.world].icon} ${WORLDS[x.i.world].label} · ${eur(x.i.value)} cad. × ${x.s.remain}</div></div>
      <div class="mini-val">${signed(x.s.openPL)}<span class="d ${plClass(x.s.openPL)}">${pct(x.s.openPct)}</span></div></div>`;
  const top = held.slice(0,5), bot = held.filter(x=>x.s.openPL<0).slice(-5).reverse();
  el('topRows').innerHTML = top.length ? top.map(row).join('') : `<div class="empty"><div class="big">📈</div>Nessun oggetto in portafoglio.</div>`;
  el('botRows').innerHTML = bot.length ? bot.map(row).join('') : `<div class="empty"><div class="big">✨</div>Nessuna perdita: tutto in utile.</div>`;

  /* ultimi movimenti */
  const rec = ledger().slice(0,6);
  el('recentRows').innerHTML = rec.length ? rec.map(m=>`<div class="mini-row">
      <div class="mini-thumb" data-thumb="${m.thumb||''}">${m.thumb?'':(m.type==='vendita'?'📤':'📥')}</div>
      <div class="mini-info"><div class="n">${esc(m.name)}</div>
        <div class="s">${fmtDate(m.date)} · ${m.type==='vendita'?'Vendita':'Acquisto'} · ${worldIcon(m.world)} ${num(m.qty)} pz</div></div>
      <div class="mini-val ${m.type==='vendita'?'pos':''}">${m.type==='vendita'?'+':'−'}${eur(m.total)}</div></div>`).join('')
    : `<div class="empty"><div class="big">🧾</div>Nessun movimento registrato.</div>`;
  hydratePhotos(el('recentRows'));
}

/* ================= LEDGER (registro movimenti) ================= */
function ledger(){
  const rows = [];
  state.items.forEach(i=>{
    const s = statsOf(i);
    if(+i.qty>0 && i.purchaseDate) rows.push({
      id:'p_'+i.id, type:'acquisto', itemId:i.id, date:i.purchaseDate, world:i.world, name:i.name,
      qty:+i.qty, price:(+i.price||0)+(+(i.grading||0)), total:+i.qty*((+i.price||0)+(+(i.grading||0))),
      notes:i.notes||'', thumb:(i.photos||[])[0]||'', pl:-((+i.qty)*((+i.price||0)+(+(i.grading||0)))), plKind:'capitale'
    });
    s.lots.forEach(sale=>rows.push({
      id:'s_'+sale.id, saleId:sale.id, type:'vendita', itemId:i.id, date:sale.date, world:i.world, name:i.name,
      qty:+sale.qty, price:+sale.price, total:(+sale.qty)*(+sale.price), notes:sale.notes||'',
      thumb:(i.photos||[])[0]||'', pl:(+sale.qty)*((+sale.price||0)-s.unit), plKind:'realizzato'
    }));
  });
  return rows.sort((a,b)=>String(b.date).localeCompare(String(a.date)) || String(b.id).localeCompare(String(a.id)));
}

/* ================= RENDER: PORTAFOGLIO ================= */
function renderChips(){
  el('chips').innerHTML = WK.map(w=>{
    const n = state.items.filter(i=>i.world===w && statsOf(i).remain>0).length;
    return `<button class="chip ${ui.world===w?'active':''}" data-world="${w}" onclick="setWorld('${w}')">
      ${WORLDS[w].icon} ${WORLDS[w].label}<span class="n">${n}</span></button>`;
  }).join('');
}
function thumbCell(i){
  const p = (i.photos||[])[0]||'';
  return `<div class="thumb" data-thumb="${p}">${p?'':worldIcon(i.world)}</div>`;
}
function renderPortfolio(){
  renderChips();
  const q = (el('pfSearch').value||'').toLowerCase().trim();
  const rowsEl = el('pfRows');

  if(ui.tab==='open'){
    const from = el('openFrom').value, to = el('openTo').value;
    let list = state.items.filter(i=>i.world===ui.world && statsOf(i).remain>0)
      .filter(i=>dateOK(i.purchaseDate, from, to))
      .filter(i=>!q || (i.name+' '+(i.notes||'')).toLowerCase().includes(q));
    list = sortList(list);
    el('pfCount').textContent = `${list.length} ${list.length===1?'oggetto':'oggetti'} in portafoglio`;
    el('pfHint').innerHTML = (from||to) ? `🔎 Totali calcolati sugli acquisti dal <b>${fmtDate(from)||'inizio'}</b> al <b>${fmtDate(to)||'oggi'}</b>.` : '';
    const a = agg(list);
    el('pfTotals').innerHTML = totalsBar([
      ['Valore attuale', eur(a.value), ''],
      ['Capitale residuo', eur(a.remCap), ''],
      ['P/L non realizzato', signed(a.openPL), plClass(a.openPL)],
      ['Rendimento', pct(a.openPct), plClass(a.openPL)]
    ]);
    rowsEl.innerHTML = `<div class="thead tr" style="--cols:${COLS.open}">
        <div class="td">Oggetto</div><div class="td">Stato</div><div class="td">Acquistato</div>
        <div class="td">Pezzi</div><div class="td num">Capitale</div><div class="td num">Valore attuale</div>
        <div class="td num">P/L non real.</div><div class="td acts">Azioni</div></div>` +
      (list.length ? list.map(rowOpen).join('') : emptyRow('Nessun oggetto in questo macromondo.<br>Premi <b>＋ Acquisto</b> per registrarlo.', 8));
  } else {
    const from = el('soldFrom').value, to = el('soldTo').value;
    let lots = [];
    state.items.filter(i=>i.world===ui.world).forEach(i=>{
      statsOf(i).lots.forEach(s=>{
        const st = statsOf(i);
        const pl = (+s.qty||0)*((+s.price||0)-st.unit);
        lots.push({ s, i, pl, unit:st.unit });
      });
    });
    lots = lots.filter(x=>dateOK(x.s.date, from, to))
      .filter(x=>!q || (x.i.name+' '+(x.s.notes||'')).toLowerCase().includes(q));
    lots.sort((a,b)=>String(b.s.date).localeCompare(String(a.s.date)));
    const nObj = new Set(lots.map(x=>x.i.id)).size;
    el('pfCount').textContent = `${lots.length} ${lots.length===1?'vendita':'vendite'} · ${nObj} ${nObj===1?'oggetto':'oggetti'}`;
    el('pfHint').innerHTML = (from||to) ? `🔎 Totali calcolati sulle vendite dal <b>${fmtDate(from)||'inizio'}</b> al <b>${fmtDate(to)||'oggi'}</b>.` : '';
    const pieces = lots.reduce((t,x)=>t+(+x.s.qty||0),0);
    const gross  = lots.reduce((t,x)=>t+(+x.s.qty||0)*(+x.s.price||0),0);
    const cost   = lots.reduce((t,x)=>t+(+x.s.qty||0)*x.unit,0);
    const pl     = gross - cost;
    el('pfTotals').innerHTML = totalsBar([
      ['Incasso', eur(gross), ''],
      ['Capitale dei lotti', eur(cost), ''],
      ['P/L realizzato', signed(pl), plClass(pl)],
      ['Rendimento', pct(cost>0?pl/cost*100:null), plClass(pl)]
    ]);
    rowsEl.innerHTML = `<div class="thead tr" style="--cols:${COLS.sold}">
        <div class="td">Oggetto</div><div class="td">Venduto il</div><div class="td">Pezzi</div>
        <div class="td num">Prezzo vendita</div><div class="td num">Incasso</div><div class="td num">Capitale</div>
        <div class="td num">P/L realizzato</div><div class="td acts">Azioni</div></div>` +
      (lots.length ? lots.map(x=>rowSold(x)).join('') : emptyRow('Nessuna vendita registrata qui.<br>Usa il pulsante <b>Vendi</b> 📤 su un oggetto in portafoglio.', 8));
  }
  hydratePhotos(rowsEl);
}
const COLS = {
  open: '2.4fr .85fr .9fr .8fr 1fr 1fr 1.05fr 116px',
  sold: '2.2fr .95fr .7fr 1fr 1fr 1fr 1.05fr 70px',
  mv:   '1fr .95fr 2.1fr 1fr .6fr 1fr 1fr 70px'
};
function totalsBar(items){
  return items.map(([l,v,c])=>`<div class="stat"><div class="lbl">${l}</div><div class="val ${c}" style="font-size:17px">${v}</div></div>`)
    .join('').replace(/^/,'<div class="stats" style="margin-bottom:14px">')+'</div>';
}
const emptyRow = (msg, n) => `<div class="tr" style="--cols:1fr"><div class="td"><div class="empty"><div class="big">${worldIcon(ui.world)}</div>${msg}</div></div></div>`;

function sortList(list){
  const k = ui.sort;
  const f = {
    date_desc:  (a,b)=>String(b.purchaseDate).localeCompare(String(a.purchaseDate)),
    date_asc:   (a,b)=>String(a.purchaseDate).localeCompare(String(b.purchaseDate)),
    value_desc: (a,b)=>statsOf(b).market-statsOf(a).market,
    value_asc:  (a,b)=>statsOf(a).market-statsOf(b).market,
    pl_desc:    (a,b)=>statsOf(b).totalPL-statsOf(a).totalPL,
    pl_asc:     (a,b)=>statsOf(a).totalPL-statsOf(b).totalPL,
    pct_desc:   (a,b)=>(statsOf(b).totPct??-1e9)-(statsOf(a).totPct??-1e9),
    name_asc:   (a,b)=>String(a.name).localeCompare(String(b.name),'it'),
    qty_desc:   (a,b)=>statsOf(b).remain-statsOf(a).remain
  };
  return [...list].sort(f[k]||f.date_desc);
}
function statusBadge(s){
  if(s.status==='sold')    return `<span class="badge b-sold">Venduto</span>`;
  if(s.status==='partial') return `<span class="badge b-partial">Parziale</span>`;
  return `<span class="badge b-open">In portafoglio</span>`;
}
function rowOpen(i){
  const s = statsOf(i);
  return `<div class="tr body" style="--cols:${COLS.open}">
    <div class="td span"><div class="item-cell">${thumbCell(i)}<div style="min-width:0">
        <div class="main-c">${esc(i.name)}</div>
        <div class="sub-c">${eur(i.value)} cad. · ${i.grading>0?('grad. '+eur(i.grading)+' · '):''}${(i.photos||[]).length?('📷 '+i.photos.length+' foto'):''}</div>
      </div></div></div>
    <div class="td"><span class="lbl-m">Stato</span>${statusBadge(s)}</div>
    <div class="td"><span class="lbl-m">Acquistato</span><span style="color:var(--muted)">${fmtDate(i.purchaseDate)}</span></div>
    <div class="td"><span class="lbl-m">Pezzi</span><b>${s.remain}</b>${s.soldQty>0?`<span style="color:var(--muted);font-size:11.5px">/${i.qty}</span>`:''}</div>
    <div class="td num"><span class="lbl-m">Capitale</span>${eur(s.remCap)}</div>
    <div class="td num"><span class="lbl-m">Valore attuale</span><b>${eur(s.market)}</b></div>
    <div class="td num pl-cell"><span class="lbl-m">P/L non realizzato</span><span class="${plClass(s.openPL)}" style="font-weight:800">${signed(s.openPL)}</span>
      <div style="font-size:11px;color:var(--muted)">${pct(s.openPct)}</div></div>
    <div class="td acts">
      <button class="icon-btn sell" title="Vendi" onclick="openSell('${i.id}')">📤</button>
      <button class="icon-btn" title="Aggiorna valore" onclick="openValue('${i.id}')">💶</button>
      <button class="icon-btn" title="Modifica" onclick="openItem('${i.id}')">✏️</button>
      <button class="icon-btn del" title="Elimina" onclick="deleteItem('${i.id}')">🗑️</button>
    </div></div>`;
}
function rowSold(x){
  const {s,i,pl,unit} = x;
  const st = statsOf(i);
  const tail = st.remain>0 ? `ancora ${st.remain} pezzi in portafoglio` : 'completamente venduto';
  return `<div class="tr body" style="--cols:${COLS.sold}">
    <div class="td span"><div class="item-cell">${thumbCell(i)}<div style="min-width:0">
        <div class="main-c">${esc(i.name)}</div>
        <div class="sub-c">${tail}${(i.photos||[]).length?(' · 📷 '+i.photos.length):''}${s.notes?(' · '+esc(s.notes)):''}</div>
      </div></div></div>
    <div class="td"><span class="lbl-m">Venduto il</span><span style="color:var(--muted)">${fmtDate(s.date)}</span></div>
    <div class="td"><span class="lbl-m">Pezzi</span><b>${s.qty}</b></div>
    <div class="td num"><span class="lbl-m">Prezzo vendita</span>${eur(s.price)}</div>
    <div class="td num"><span class="lbl-m">Incasso</span>${eur(+s.qty*+s.price)}</div>
    <div class="td num"><span class="lbl-m">Capitale</span><span style="color:var(--muted)">${eur(+s.qty*unit)}</span></div>
    <div class="td num pl-cell"><span class="lbl-m">P/L realizzato</span><span class="${plClass(pl)}" style="font-weight:800">${signed(pl)}</span>
      <div style="font-size:11px;color:var(--muted)">${pct(unit*+s.qty>0?pl/(unit*+s.qty)*100:null)}</div></div>
    <div class="td acts"><button class="icon-btn" title="Modifica vendita" onclick="openSell('${i.id}','${s.id}')">✏️</button></div>
  </div>`;
}

/* ================= RENDER: MOVIMENTI ================= */
function renderMoves(){
  const q = (el('mvSearch').value||'').toLowerCase().trim();
  const type = el('mvType').value, world = el('mvWorld').value;
  const from = el('mvFrom').value, to = el('mvTo').value;
  let list = ledger()
    .filter(m=>(!type || m.type===type) && (!world || m.world===world))
    .filter(m=>dateOK(m.date, from, to))
    .filter(m=>!q || (m.name+' '+(m.notes||'')).toLowerCase().includes(q));
  const acq = list.filter(m=>m.type==='acquisto').reduce((t,m)=>t+m.total,0);
  const ven = list.filter(m=>m.type==='vendita');
  const inc = ven.reduce((t,m)=>t+m.total,0);
  const pl  = ven.reduce((t,m)=>t+m.pl,0);
  el('mvCount').textContent = `${list.length} ${list.length===1?'movimento':'movimenti'}`;
  el('mvHint').innerHTML = (from||to) ? `🔎 Periodo <b>${fmtDate(from)||'inizio'}</b> → <b>${fmtDate(to)||'oggi'}</b>.` : '';
  el('mvTotals').innerHTML = totalsBar([
    ['Speso in acquisti', '−'+eur0(acq).replace('€ ','€ '), 'neg'],
    ['Incassato vendite', '+'+eur0(inc).replace('€ ','€ '), 'pos'],
    ['Saldo cassa', signed(inc-acq, eur0), plClass(inc-acq)],
    ['P/L vendite', signed(pl), plClass(pl)]
  ]);
  el('mvRows').innerHTML = `<div class="thead tr" style="--cols:${COLS.mv}">
      <div class="td">Data</div><div class="td">Tipo</div><div class="td">Oggetto</div><div class="td">Macromondo</div>
      <div class="td">Pezzi</div><div class="td num">Prezzo</div><div class="td num">Totale</div><div class="td acts"></div></div>` +
    (list.length ? list.map(m=>`<div class="tr body" style="--cols:${COLS.mv}">
      <div class="td"><span class="lbl-m">Data</span><span style="color:var(--muted);white-space:nowrap">${fmtDate(m.date)}</span></div>
      <div class="td"><span class="lbl-m">Tipo</span><span class="badge ${m.type==='acquisto'?'b-acq':'b-ven'}">${m.type==='acquisto'?'Acquisto':'Vendita'}</span></div>
      <div class="td span"><span class="lbl-m">Oggetto</span><div class="item-cell"><div class="thumb" style="width:32px;height:32px;font-size:15px" data-thumb="${m.thumb}">${m.thumb?'':(m.type==='vendita'?'📤':'📥')}</div>
          <div style="min-width:0"><div class="main-c" style="font-size:13px">${esc(m.name)}</div>${m.notes?`<div class="sub-c">${esc(m.notes)}</div>`:''}</div></div></div>
      <div class="td"><span class="lbl-m">Macromondo</span>${worldIcon(m.world)} ${worldLabel(m.world)}</div>
      <div class="td"><span class="lbl-m">Pezzi</span><b>${m.qty}</b></div>
      <div class="td num"><span class="lbl-m">Prezzo</span>${eur(m.price)}</div>
      <div class="td num pl-cell"><span class="lbl-m">Totale</span><b class="${m.type==='vendita'?'pos':''}">${m.type==='vendita'?'+':'−'}${eur(m.total)}</b>
        ${m.type==='vendita'?`<div style="font-size:11px" class="${plClass(m.pl)}">${signed(m.pl)}</div>`:''}</div>
      <div class="td acts">${m.type==='vendita'?`<button class="icon-btn" title="Modifica" onclick="openSell('${m.itemId}','${m.saleId}')">✏️</button>`:''}
        <button class="icon-btn del" title="Elimina" onclick="deleteLedgerRow('${m.id}')">🗑️</button></div>
    </div>`).join('') : `<div class="tr" style="--cols:1fr"><div class="td"><div class="empty"><div class="big">🧾</div>Nessun movimento con questi filtri.</div></div></div>`);
  hydratePhotos(el('mvRows'));
}

/* ================= RENDER: DATI ================= */
async function renderData(){
  const n = state.items.length, nS = state.sales.length;
  const photoIds = new Set(); state.items.forEach(i=>(i.photos||[]).forEach(p=>photoIds.add(p)));
  el('dataStats').innerHTML = totalsBar([
    ['Oggetti', num(n), ''], ['Vendite', num(nS), ''], ['Foto', num(photoIds.size), ''],
    ['Spazio usato', '…', '']
  ]);
  if(navigator.storage && navigator.storage.estimate){
    try{
      const e = await navigator.storage.estimate();
      const mb = (e.usage||0)/1048576;
      el('dataStats').lastElementChild.querySelector('.val').textContent = mb<1 ? (mb*1024).toFixed(0)+' KB' : mb.toFixed(1)+' MB';
    }catch(e){ el('dataStats').lastElementChild.querySelector('.val').textContent = 'n/d'; }
  }
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  el('iosNote').style.display = standalone ? 'none' : 'block';
  el('installBtn').style.display = (deferredPrompt && !standalone) ? 'inline-flex' : 'none';
  renderSecurity();
}

/* quadro della sicurezza: quando ha salvato, copia automatica, backup da rifare */
async function renderSecurity(){
  const box = el('securityCard'); if(!box) return;
  let saved = 0, exported = 0;
  try{ saved = +(localStorage.getItem(LS_KEY+':save')||0); exported = +(localStorage.getItem(LS_KEY+':export')||0); }catch(e){}
  const m = await readMirror();
  const days = exported ? Math.floor((Date.now()-exported)/86400000) : null;
  const fresco = days!==null && days<=14;
  box.innerHTML = `<h3>Sicurezza dei dati <small>doppio archivio, locale</small></h3>
    <div class="sec"><span>Salvataggio</span><b class="ok">automatico, a ogni modifica</b></div>
    <div class="sec"><span>Ultimo salvataggio</span><b>${saved?fmtWhen(saved):'ancora nessuno'}</b></div>
    <div class="sec"><span>Copia automatica</span><b class="${m&&m.items&&m.items.length?'ok':'warn'}">${
      m&&m.items&&m.items.length ? fmtWhen(m.at)+' · '+qta(m.items.length,'oggetto','oggetti')+', '+qta((m.sales||[]).length,'vendita','vendite') : 'non ancora creata'}</b></div>
    <div class="sec"><span>Backup esportato</span><b class="${fresco?'ok':'warn'}">${
      exported ? (days===0?'oggi':days+' giorni fa') : 'mai'}</b></div>
    <div class="tip" style="margin-top:12px">${fresco
      ? '💡 iPhone può cancellare i dati delle app web lasciate chiuse a lungo: un backup ogni due settimane ti mette al sicuro.'
      : '<b>⚠️ Backup vecchio o mai fatto.</b> Tocca ⬇ Esporta backup completo e conserva il file: è l\'unica copia che sopravvive a un iPhone perso o inizializzato.'}</div>
    <div class="sec-acts">
      <button class="btn btn-ghost" type="button" onclick="restoreMirror()">↺ Recupera copia automatica</button>
      <button class="btn btn-ghost" type="button" onclick="exportData(true)">⬇ Esporta adesso</button>
    </div>`;
}

function renderAll(){
  if(ui.page==='dash') renderDash();
  else if(ui.page==='portfolio') renderPortfolio();
  else if(ui.page==='moves') renderMoves();
  else renderData();
}

/* ================= MODALI ================= */
function openModal(id){ el(id).classList.add('open'); document.body.style.overflow='hidden'; }
function closeModal(id){ el(id).classList.remove('open'); document.body.style.overflow=''; }
document.querySelectorAll('.modal-back').forEach(m=>m.addEventListener('click', e=>{ if(e.target===m) closeModal(m.id); }));
document.addEventListener('keydown', e=>{
  if(e.key==='Escape'){
    if(el('lightbox').classList.contains('open')) return closeLightbox();
    document.querySelectorAll('.modal-back.open').forEach(m=>closeModal(m.id));
  }
});

/* ---------- scheda/oggetto ---------- */
function fillWorldSelect(sel, cur){
  sel.innerHTML = WK.map(w=>`<option value="${w}" ${w===cur?'selected':''}>${WORLDS[w].icon} ${WORLDS[w].label}</option>`).join('');
}
function openItem(id){
  const isNew = !id;
  const i = isNew ? {} : itemById(id);
  if(!isNew && !i) return;
  el('itemTitle').textContent = isNew ? 'Nuovo acquisto' : 'Modifica oggetto';
  el('itemSub').textContent   = isNew ? 'Registra un pezzo del tuo portafoglio' : (worldLabel(i.world)+' · registrato il '+fmtDate(i.purchaseDate));
  el('editItemId').value = isNew ? '' : i.id;
  fillWorldSelect(el('iWorld'), i.world || ui.world);
  el('iName').value = i.name||'';
  el('iDate').value = i.purchaseDate||today();
  el('iQty').value  = i.qty ?? 1;
  el('iPrice').value = i.price ?? '';
  el('iGrade').value = i.grading ?? '';
  el('iValue').value = i.value ?? '';
  el('iNotes').value = i.notes||'';
  el('photoWrap').style.display = isNew ? 'none' : 'block';
  el('photoHint').textContent = isNew ? '💾 Salva prima l’oggetto, poi potrai aggiungere le foto.' : '';
  if(!isNew) renderGallery(i);
  updateItemPreview();
  openModal('itemModal');
  if(isNew) setTimeout(()=>el('iName').focus(), 250);
}
function updateItemPreview(){
  const qty = numParse(el('iQty').value), price = numParse(el('iPrice').value), gr = numParse(el('iGrade').value), val = numParse(el('iValue').value);
  const unit = price+gr, cap = unit*qty, mkt = val*qty, pl = mkt-cap;
  el('itemPreview').innerHTML = `
    <div class="r"><span>Costo unitario (acquisto + gradazione)</span><b>${eur(unit)}</b></div>
    <div class="r"><span>Capitale totale</span><b>${eur(cap)}</b></div>
    <div class="r"><span>Valore attuale totale</span><b>${eur(mkt)}</b></div>
    <div class="r"><span>P/L non realizzato</span><b class="${plClass(pl)}">${signed(pl)} · ${pct(cap>0?pl/cap*100:null)}</b></div>`;
}
['iQty','iPrice','iGrade','iValue'].forEach(id=>el(id).addEventListener('input', updateItemPreview));

function saveItem(ev){
  ev.preventDefault();
  const id = el('editItemId').value;
  const d = {
    world: el('iWorld').value,
    name: el('iName').value.trim(),
    purchaseDate: el('iDate').value || today(),
    qty: Math.max(1, Math.round(numParse(el('iQty').value))),
    price: Math.max(0, numParse(el('iPrice').value)),
    grading: Math.max(0, numParse(el('iGrade').value)),
    value: Math.max(0, numParse(el('iValue').value)),
    notes: el('iNotes').value.trim()
  };
  if(!d.name) return toast('Inserisci il nome dell’oggetto', true);
  if(id){
    const i = itemById(id);
    const s = statsOf(i);
    if(d.qty < s.soldQty) return toast(`Attenzione: ne hai già venduti ${s.soldQty} pezzi. La quantità deve essere ≥ ${s.soldQty}.`, true);
    Object.assign(i, d);
    toast('Oggetto aggiornato ✓');
  } else {
    state.items.push({ id:uid(), photos:[], createdAt:today(), ...d });
    toast('Acquisto registrato ✓');
  }
  saveState(); closeModal('itemModal'); renderAll();
}
async function deleteItem(id){
  const i = itemById(id); if(!i) return;
  const s = statsOf(i);
  if(!confirm(`Eliminare "${i.name}"?` + (s.lots.length?`\nVerranno eliminate anche ${s.lots.length} vendite collegate.`:'') + `\nLe foto verranno cancellate.`)) return;
  for(const p of (i.photos||[])){ try{ await idbDel(p); }catch(e){} }
  state.sales = state.sales.filter(x=>x.itemId!==id);
  state.items = state.items.filter(x=>x.id!==id);
  saveState(); toast('Oggetto eliminato'); renderAll();
}

/* ---------- aggiorna valore ---------- */
let valTarget = null;
function openValue(id){
  const i = itemById(id); if(!i) return;
  valTarget = id;
  const s = statsOf(id);
  el('valTitle').textContent = i.name;
  el('valSub').textContent = `Acquistato a ${eur(i.price)}${i.grading>0?(' + gradazione '+eur(i.grading)):''} · ${s.remain} pezzi in portafoglio`;
  el('vValue').value = i.value ?? '';
  el('vDate').value = today();
  updateValPreview();
  openModal('valueModal');
}
function updateValPreview(){
  const i = itemById(valTarget); if(!i) return;
  const s = statsOf(i), v = numParse(el('vValue').value);
  const mkt = v*s.remain, pl = mkt - s.unit*s.remain;
  el('valPreview').innerHTML = `
    <div class="r"><span>Capitale residuo</span><b>${eur(s.unit*s.remain)}</b></div>
    <div class="r"><span>Nuovo valore (${eur(v)} × ${s.remain})</span><b>${eur(mkt)}</b></div>
    <div class="r"><span>P/L non realizzato</span><b class="${plClass(pl)}">${signed(pl)} · ${pct(s.unit*s.remain>0?pl/(s.unit*s.remain)*100:null)}</b></div>`;
}
el('vValue').addEventListener('input', updateValPreview);
function saveValue(ev){
  ev.preventDefault();
  const i = itemById(valTarget); if(!i) return;
  i.value = Math.max(0, numParse(el('vValue').value));
  saveState(); closeModal('valueModal'); toast('Valore aggiornato ✓'); renderAll();
}

/* ---------- vendita ---------- */
let sellItem = null, sellLot = null;
function openSell(itemId, lotId){
  const i = itemById(itemId); if(!i) return;
  sellItem = itemId; sellLot = lotId||null;
  const s = statsOf(i);
  const lot = lotId ? s.lots.find(x=>x.id===lotId) : null;
  el('sellTitle').textContent = lotId ? 'Modifica vendita' : 'Vendi';
  el('sellSub').textContent = `${i.name} · ${worldLabel(i.world)} · costo ${eur(s.unit)} cad.`;
  el('sellAvail').textContent = lotId ? `Disponibile: ${s.remain + (+lot.qty)} pezzi` : `Disponibili: ${s.remain} pezzi`;
  el('sDate').value = lot ? lot.date : today();
  el('sQty').value  = lot ? lot.qty : s.remain;
  el('sPrice').value = lot ? lot.price : '';
  el('sNotes').value = lot ? (lot.notes||'') : '';
  updateSellPreview();
  openModal('sellModal');
}
function updateSellPreview(){
  const i = itemById(sellItem); if(!i) return;
  const s = statsOf(i);
  const maxQty = sellLot ? s.remain + (+statsOf(i).lots.find(x=>x.id===sellLot).qty) : s.remain;
  const qty = Math.round(numParse(el('sQty').value)), price = numParse(el('sPrice').value);
  const gross = qty*price, cost = qty*s.unit, pl = gross-cost;
  el('sellPreview').innerHTML = `
    <div class="r"><span>Costo sostenuto (${eur(s.unit)} × ${qty})</span><b>${eur(cost)}</b></div>
    <div class="r"><span>Incasso</span><b>${eur(gross)}</b></div>
    <div class="r"><span>P/L realizzato</span><b class="${plClass(pl)}">${signed(pl)} · ${pct(cost>0?pl/cost*100:null)}</b></div>
    <div class="r"><span>Restano in portafoglio</span><b>${Math.max(0, maxQty-qty)} pezzi</b></div>`;
}
['sQty','sPrice'].forEach(id=>el(id).addEventListener('input', updateSellPreview));
function saveSell(ev){
  ev.preventDefault();
  const i = itemById(sellItem); if(!i) return;
  const s = statsOf(i);
  const maxQty = sellLot ? s.remain + (s.lots.find(x=>x.id===sellLot).qty||0) : s.remain;
  const qty = Math.max(1, Math.round(numParse(el('sQty').value)));
  const price = numParse(el('sPrice').value);
  const date = el('sDate').value || today();
  const notes = el('sNotes').value.trim();
  if(qty > maxQty) return toast(`Puoi vendere al massimo ${maxQty} pezzi.`, true);
  if(price <= 0) return toast('Inserisci il prezzo di vendita', true);
  if(sellLot){
    const lot = state.sales.find(x=>x.id===sellLot);
    Object.assign(lot, { date, qty, price, notes });
    toast('Vendita aggiornata ✓');
  } else {
    state.sales.push({ id:uid(), itemId:i.id, date, qty, price, notes });
    toast(qty>=s.remain ? 'Vendita registrata · oggetto in Venduti ✓' : 'Vendita parziale registrata ✓');
  }
  saveState(); closeModal('sellModal'); ui.tab='open'; setTabActive(); renderAll();
}
function setTabActive(){
  document.querySelectorAll('#statusTabs .tab').forEach(b=>b.classList.toggle('active', b.dataset.tab===ui.tab));
  el('filtersOpen').style.display = ui.tab==='open' ? 'flex' : 'none';
  el('filtersSold').style.display = ui.tab==='sold' ? 'flex' : 'none';
}
function deleteLedgerRow(rid){
  if(rid.startsWith('s_')){
    const sid = rid.slice(2);
    if(!confirm('Eliminare questa vendita? L’oggetto torna in portafoglio.')) return;
    state.sales = state.sales.filter(x=>x.id!==sid);
  } else {
    const i = itemById(rid.slice(2)); if(!i) return;
    return deleteItem(i.id);
  }
  saveState(); toast('Movimento eliminato'); renderAll();
}

/* ================= FOTO ================= */
const urlCache = new Map();
async function photoURL(id, kind='thumb'){
  if(!id) return null;
  const key = id+':'+kind;
  if(urlCache.has(key)) return urlCache.get(key);
  const rec = await idbGet(id);
  if(!rec) return null;
  const blob = kind==='full' ? rec.full : rec.thumb;
  if(!blob) return null;
  const u = URL.createObjectURL(blob);
  urlCache.set(key, u);
  return u;
}
async function hydratePhotos(root){
  if(!root) return;
  const nodes = [...root.querySelectorAll('[data-thumb]')].filter(n=>n.dataset.thumb);
  for(const n of nodes){
    const id = n.dataset.thumb;
    if(n.dataset.loaded === id) continue;
    const u = await photoURL(id,'thumb').catch(()=>null);
    if(u){ n.style.backgroundImage = `url(${u})`; n.dataset.loaded = id; n.textContent=''; }
  }
}
function renderGallery(i){
  const ids = i.photos||[];
  el('gallery').innerHTML = ids.map((p,idx)=>`<div class="ph" data-full="${p}" onclick="openLightbox('${i.id}',${idx})">
      <button class="x" onclick="event.stopPropagation();removePhoto('${i.id}','${p}')">✕</button></div>`).join('') +
    `<button class="add" type="button" onclick="el('photoFile').click()">＋<small>FOTO</small></button>`;
  el('gallery').querySelectorAll('[data-full]').forEach(async n=>{
    const u = await photoURL(n.dataset.full,'thumb').catch(()=>null);
    if(u) n.style.backgroundImage = `url(${u})`;
  });
}
async function addPhotos(itemId, files){
  const i = itemById(itemId); if(!i) return;
  let ok = 0, fail = 0;
  for(const f of files){
    if(!f.type.startsWith('image/')){ fail++; continue; }
    try{
      const { full, thumb, w, h } = await compressImage(f);
      const id = uid();
      await idbPut(id, { full, thumb, w, h, size:full.size, name:i.name, at:Date.now() });
      (i.photos = i.photos||[]).push(id);
      ok++;
    }catch(e){ console.warn('foto', e); fail++; }
  }
  saveState(); renderGallery(i); hydratePhotos(document.querySelector('.modal-back.open'));
  toast(ok ? `${ok} foto aggiunte ✓` + (fail?` · ${fail} scartate`:'') : 'Nessuna foto valida', !ok);
}
function compressImage(file){
  return new Promise((resolve,reject)=>{
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const paint = (w0,h0) => {
        const mk = max => {
          const r = Math.min(1, max/Math.max(w0,h0));
          const c = document.createElement('canvas');
          c.width = Math.max(1,Math.round(w0*r)); c.height = Math.max(1,Math.round(h0*r));
          c.getContext('2d').drawImage(img,0,0,c.width,c.height);
          return c;
        };
        const toBlob = c => new Promise(res=>c.toBlob(b=>res(b),'image/jpeg',0.72));
        Promise.all([toBlob(mk(1280)), toBlob(mk(240))]).then(([full,thumb])=>{
          if(!full) return reject(new Error('compressione fallita'));
          resolve({ full, thumb, w:w0, h:h0 });
        });
      };
      paint(img.naturalWidth, img.naturalHeight);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('immagine non leggibile')); };
    img.src = url;
  });
}
el('photoFile').addEventListener('change', e=>{
  const files = [...(e.target.files||[])];
  const id = el('editItemId').value;
  if(files.length && id) addPhotos(id, files);
  e.target.value = '';
});
async function removePhoto(itemId, pid){
  const i = itemById(itemId); if(!i) return;
  i.photos = (i.photos||[]).filter(p=>p!==pid);
  try{ await idbDel(pid); }catch(e){}
  urlCache.delete(pid+':thumb'); urlCache.delete(pid+':full');
  const node = document.querySelector(`.ph[data-full="${pid}"]`); if(node) node.remove();
  saveState(); renderGallery(i); toast('Foto eliminata');
}
let lbIds = [], lbIdx = 0, lbItem = null;
function openLightbox(itemId, idx){
  const i = itemById(itemId); if(!i || !(i.photos||[]).length) return;
  lbItem = itemId; lbIds = i.photos; lbIdx = Math.min(idx, lbIds.length-1);
  el('lightbox').classList.add('open'); document.body.style.overflow='hidden';
  showLb();
}
async function showLb(){
  el('lbCounter').textContent = `${lbIdx+1} / ${lbIds.length}`;
  el('lbImg').src = (await photoURL(lbIds[lbIdx],'full')) || '';
}
function lbStep(d){ lbIdx = (lbIdx + d + lbIds.length) % lbIds.length; showLb(); }
function closeLightbox(){ el('lightbox').classList.remove('open'); document.body.style.overflow=''; }
async function lbDelete(){
  if(!lbIds.length) return;
  const pid = lbIds[lbIdx];
  await removePhoto(lbItem, pid);
  const i = itemById(lbItem);
  lbIds = (i && i.photos) ? i.photos : [];
  if(!lbIds.length) return closeLightbox();
  lbIdx = Math.min(lbIdx, lbIds.length-1); showLb();
}
el('lightbox').addEventListener('click', e=>{ if(e.target.id==='lightbox' || e.target.id==='lbImg') closeLightbox(); });
document.addEventListener('keydown', e=>{
  if(!el('lightbox').classList.contains('open')) return;
  if(e.key==='ArrowRight') lbStep(1);
  if(e.key==='ArrowLeft')  lbStep(-1);
});

/* ================= EXPORT / IMPORT ================= */
const fileSave = (blob, name) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href), 4000);
};
const dataURLfromBlob = b => new Promise((res,rej)=>{ const r=new FileReader(); r.onload=()=>res(r.result); r.onerror=rej; r.readAsDataURL(b); });

async function exportData(withPhotos=true){
  const photoMap = {};
  if(withPhotos){
    for(const i of state.items){
      for(const p of (i.photos||[])){
        const rec = await idbGet(p).catch(()=>null);
        if(rec && rec.full) photoMap[p] = await dataURLfromBlob(rec.full);
      }
    }
  }
  const payload = { app:'portafoglio-collezionismo', version:APP_VER, exportedAt:new Date().toISOString(),
                    worlds:Object.keys(WORLDS), items:state.items, sales:state.sales, photos:withPhotos?photoMap:undefined };
  fileSave(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}),
    `portafoglio-${today()}${withPhotos?'':'-senza-foto'}.json`);
  try{ localStorage.setItem(LS_KEY+':export', String(Date.now())); }catch(e){}
  toast('Backup esportato ✓');
  renderSecurity();
}
async function exportCSV(){
  const sep = ';';
  const head = ['Macromondo','Nome','Data acquisto','Quantità','Prezzo acquisto cad.','Gradazione cad.','Costo unitario',
    'Valore attuale cad.','Capitale totale','Pezzi venduti','Pezzi in portafoglio','Valore in portafoglio','P/L non realizzato','P/L realizzato','P/L totale','P/L %','Stato','Note'];
  const rows = [head];
  WK.forEach(w=>state.items.filter(i=>i.world===w).forEach(i=>{
    const s = statsOf(i);
    rows.push([WORLDS[w].label, i.name, fmtDate(i.purchaseDate), i.qty, i.price.toFixed(2), (+i.grading||0).toFixed(2),
      s.unit.toFixed(2), (+i.value||0).toFixed(2), s.cap.toFixed(2), s.soldQty, s.remain, s.market.toFixed(2),
      s.openPL.toFixed(2), s.realiz.toFixed(2), s.totalPL.toFixed(2), (s.totPct??0).toFixed(1)+'%',
      s.status==='sold'?'Venduto':s.status==='partial'?'Vendita parziale':'In portafoglio', i.notes||'']);
  }));
  const L = rows.map(r=>r.map(c=>{const s=String(c??'');return /[;"\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;}).join(sep)).join('\r\n');
  fileSave(new Blob(['\ufeff'+L],{type:'text/csv;charset=utf-8'}), `portafoglio-oggetti-${today()}.csv`);
  toast('CSV esportato ✓');
}
function importData(ev){
  const f = ev.target.files[0]; if(!f) return;
  const r = new FileReader();
  r.onload = async () => {
    try{
      const s = JSON.parse(r.result);
      const items = Array.isArray(s.items) ? s.items : Array.isArray(s.cards) ? null : null;
      if(!items && !Array.isArray(s.cards)) throw new Error('formato');
      if(!Array.isArray(s.items)){   // vecchio backup v1
        localStorage.setItem(LS_OLD, JSON.stringify({cards:s.cards, moves:s.moves||[]}));
        state = { items:[], sales:[] };
        if(!migrateV1()) throw new Error('vuoto');
        toast('Backup vecchio formato importato e convertito ✓');
      } else {
        state.items = items.map(i=>({ ...i, world:WORLDS[i.world]?i.world:'carte', photos:Array.isArray(i.photos)?i.photos:[] }));
        state.sales = (s.sales||[]).filter(x=>state.items.some(i=>i.id===x.itemId));
        const pm = s.photos || {};
        const ids = Object.keys(pm);
        if(ids.length){
          let n = 0;
          for(const id of ids){
            try{
              const b = await (await fetch(pm[id])).blob();
              const { full, thumb } = await compressImage(new File([b],'f.jpg',{type:b.type||'image/jpeg'}));
              await idbPut(id, { full, thumb, w:0, h:0, size:full.size, at:Date.now() });
              n++;
            }catch(e){}
          }
          toast(`Importati ${state.items.length} oggetti e ${n} foto ✓`);
        } else toast(`Importati ${state.items.length} oggetti ✓`);
      }
      saveState(); renderAll();
    }catch(e){ toast('File di backup non valido ✗', true); }
    ev.target.value = '';
  };
  r.readAsText(f);
}
function resetAll(){
  if(!confirm('CANCELLARE TUTTO?\nOggetti, vendite e foto verranno eliminati definitivamente.\nPrima fai un backup con ⬇ Esporta.')) return;
  if(!confirm('Confermi davvero? Questa azione è irreversibile.')) return;
  state = { items:[], sales:[] };
  localStorage.removeItem(LS_KEY);
  localStorage.removeItem(LS_KEY+':save');
  lastSave = 0; updateSaveBadge();
  idbClear().then(()=>{ urlCache.clear(); }).catch(()=>{});
  mirror();   // azzera anche la copia automatica: non verrà più proposta
  toast('Archivio svuotato'); go('dash');
}
async function restoreMirror(){
  const m = await readMirror();
  if(!m || !Array.isArray(m.items) || !m.items.length) return toast('Nessuna copia automatica disponibile', true);
  const ok = confirm(`Recuperare la copia automatica del ${fmtWhen(m.at)}?\n` +
    `${qta(m.items.length,'oggetto','oggetti')}, ${qta((m.sales||[]).length,'vendita','vendite')}.\n` +
    `Sostituisce ciò che c'è adesso (${qta(state.items.length,'oggetto','oggetti')}, ${qta(state.sales.length,'vendita','vendite')}).`);
  if(!ok) return;
  state = { items:m.items, sales:Array.isArray(m.sales)?m.sales:[] };
  saveState(); renderAll();
  toast('Copia automatica ripristinata ✓');
}

/* ================= INSTALLAZIONE ================= */
let deferredPrompt = null;
window.addEventListener('beforeinstallprompt', e=>{
  e.preventDefault(); deferredPrompt = e;
  if(el('installBtn')) el('installBtn').style.display = 'inline-flex';
});
async function installApp(){
  if(!deferredPrompt) return toast('Usa Condividi → Aggiungi alla schermata Home');
  deferredPrompt.prompt();
  const { outcome } = await deferredPrompt.userChoice;
  if(outcome==='accepted'){ toast('Installazione avviata ✓'); deferredPrompt=null; }
}

/* ================= AVVIO ================= */
function init(){
  // aggiorna il flag di versione: da qui in poi l'auto-ricarica della pagina serve solo per
  // una versione più nuova (vedi script in cima a index.html)
  try{ sessionStorage.setItem('pg_ver', APP_VER); }catch(e){}
  state = loadState();
  try{ lastSave = +(localStorage.getItem(LS_KEY+':save')||0); }catch(e){}
  if(!state.items.length){
    if(migrateV1()) setTimeout(()=>toast('Dati precedenti importati: verifica i prezzi ✓'), 900);
  }
  storageGuard();
  askPersistent();
  el('mvWorld').innerHTML = '<option value="">Tutti i macromondi</option>' + WK.map(w=>`<option value="${w}">${WORLDS[w].icon} ${WORLDS[w].label}</option>`).join('');
  ['pfSearch','openFrom','openTo','soldFrom','soldTo'].forEach(id=>el(id).addEventListener('input', renderPortfolio));
  ['mvSearch','mvType','mvWorld','mvFrom','mvTo'].forEach(id=>el(id).addEventListener('input', renderMoves));
  el('sortSel').addEventListener('change', e=>{ ui.sort = e.target.value; renderPortfolio(); });
  document.querySelectorAll('[data-page]').forEach(b=>b.addEventListener('click', ()=>go(b.dataset.page)));
  document.querySelectorAll('#statusTabs .tab').forEach(b=>b.addEventListener('click', ()=>setTab(b.dataset.tab)));
  el('openItemBtn').addEventListener('click', ()=>openItem());
  document.addEventListener('keydown', e=>{ if((e.metaKey||e.ctrlKey) && e.key==='Enter'){ const m=document.querySelector('.modal-back.open'); if(m) m.querySelector('form')?.requestSubmit(); }});
  go('dash');
  const h = (location.hash||'').toLowerCase();
  if(h==='#venduti'){ go('portfolio'); setTab('sold'); }
  else if(h==='#movimenti'){ go('moves'); }
  else if(h==='#acquisto'){ go('portfolio'); openItem(); }
  else if(h==='#portafoglio'){ go('portfolio'); }
  if('serviceWorker' in navigator && location.protocol.startsWith('http')){
    navigator.serviceWorker.register('sw.js').catch(()=>{});
  }
  window.addEventListener('focus', ()=>{ if(ui.page==='dash') renderAll(); });
  // se i salvataggi sono bloccati, avvisa prima che chiuda tutto
  window.addEventListener('beforeunload', e => {
    if(!storageCheck()){ e.preventDefault(); e.returnValue = ''; }
  });
  updateSaveBadge();
  setTimeout(()=>checkMirror(), 800);   // recupero copia automatica (solo se serve)
  document.addEventListener('visibilitychange', ()=>{ if(!document.hidden) updateSaveBadge(); });
}
init();
