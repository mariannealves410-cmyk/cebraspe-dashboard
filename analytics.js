/* ============================================================
   CebraspePremium — Analytics module
   - Persiste cada resposta em localStorage
   - Calcula KPIs e séries temporais (diária e mensal)
   - Renderiza gráficos SVG nativos (sem dependências)
   ============================================================ */
(function(){
  'use strict';

  const STORAGE_KEY = 'cebraspe.analytics.events.v1';

  // ---------- Persistência ----------
  function load(){
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
    catch(e){ return []; }
  }
  function save(events){
    localStorage.setItem(STORAGE_KEY, JSON.stringify(events));
  }
  // Enriquecimento: garante que o evento carrega o "assunto" se possível
  function enrich(evt){
    if(evt.assunto) return evt;
    const QS = window.QUESTOES || [];
    const q = QS.find(x => x.subject===evt.subject && x.numero===evt.numero);
    if(q && q.assunto) evt.assunto = q.assunto;
    return evt;
  }

  function record(evt){
    enrich(evt);
    const events = load();
    events.push(evt);
    save(events);
    // Re-render se o painel estiver aberto
    const overlay = document.getElementById('analyticsOverlay');
    if(overlay && overlay.classList.contains('active')) render();
  }
  function reset(){
    if(!confirm('Limpar todo o histórico de respostas?')) return;
    save([]); render();
  }

  // ---------- Métricas ----------
  function pad(n){ return n<10?'0'+n:''+n; }
  function dayKey(ts){ const d=new Date(ts); return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`; }
  function monthKey(ts){ const d=new Date(ts); return `${d.getFullYear()}-${pad(d.getMonth()+1)}`; }

  function compute(events){
    const total = events.length;
    const hits  = events.filter(e=>e.isOk).length;
    const miss  = total - hits;
    const hitRate  = total ? (hits/total*100) : 0;
    const missRate = total ? (miss/total*100) : 0;

    // Daily series — últimos 14 dias (chave -> {hits, miss})
    const daily = new Map();
    const today = new Date(); today.setHours(0,0,0,0);
    for(let i=13;i>=0;i--){
      const d = new Date(today); d.setDate(d.getDate()-i);
      daily.set(dayKey(d.getTime()), { hits:0, miss:0 });
    }
    events.forEach(e=>{
      const k = dayKey(e.ts);
      if(daily.has(k)){
        if(e.isOk) daily.get(k).hits++; else daily.get(k).miss++;
      }
    });

    // Monthly — últimos 6 meses
    const monthly = new Map();
    const m0 = new Date(today.getFullYear(), today.getMonth(), 1);
    for(let i=5;i>=0;i--){
      const d = new Date(m0); d.setMonth(d.getMonth()-i);
      monthly.set(monthKey(d.getTime()), { hits:0, miss:0 });
    }
    events.forEach(e=>{
      const k = monthKey(e.ts);
      if(monthly.has(k)){
        if(e.isOk) monthly.get(k).hits++; else monthly.get(k).miss++;
      }
    });

    // Trend: comparar últimas 7 respostas vs 7 anteriores
    const recent = events.slice(-7);
    const prev   = events.slice(-14,-7);
    const trendTotal = recent.length - prev.length;
    const trendHits  = recent.filter(e=>e.isOk).length - prev.filter(e=>e.isOk).length;
    const trendMiss  = (recent.length-recent.filter(e=>e.isOk).length) - (prev.length-prev.filter(e=>e.isOk).length);

    return { total,hits,miss,hitRate,missRate,daily,monthly,trendTotal,trendHits,trendMiss };
  }

  // ---------- Render: KPIs ----------
  function setText(id,v){ const el=document.getElementById(id); if(el) el.textContent=v; }
  function fmtTrend(n){
    if(n>0) return `<span class="trend up">▲ +${n}</span>`;
    if(n<0) return `<span class="trend down">▼ ${n}</span>`;
    return `<span class="trend flat">— estável</span>`;
  }
  function setHTML(id,v){ const el=document.getElementById(id); if(el) el.innerHTML=v; }

  function renderKPIs(m){
    setText('kpiTotal', m.total);
    setText('kpiHits',  m.hits);
    setText('kpiMiss',  m.miss);
    setText('kpiHitRate',  m.hitRate.toFixed(1)+'%');
    setText('kpiMissRate', m.missRate.toFixed(1)+'%');
    setHTML('kpiTotalTrend', fmtTrend(m.trendTotal)+' nos últimos 7');
    setHTML('kpiHitsTrend',  fmtTrend(m.trendHits)+' nos últimos 7');
    setHTML('kpiMissTrend',  fmtTrend(m.trendMiss)+' nos últimos 7');
    document.getElementById('kpiHitBar').style.width  = m.hitRate.toFixed(1)+'%';
    document.getElementById('kpiMissBar').style.width = m.missRate.toFixed(1)+'%';
  }

  // ---------- Render: Charts (SVG nativo) ----------
  function renderBarChart(containerId, dataMap, labelFmt){
    const el = document.getElementById(containerId);
    if(!el) return;
    const entries = Array.from(dataMap.entries());
    const maxVal = Math.max(1, ...entries.map(([_,v])=>v.hits+v.miss));
    const W = el.clientWidth || 600;
    const H = 220;
    const padL=36, padR=12, padT=14, padB=34;
    const innerW = W-padL-padR, innerH = H-padT-padB;
    const n = entries.length;
    const groupW = innerW/n;
    const barW = Math.max(6, groupW*0.55);

    // Y-axis ticks
    const ticks = 4;
    let axis = '';
    for(let i=0;i<=ticks;i++){
      const y = padT + innerH*(i/ticks);
      const v = Math.round(maxVal*(1 - i/ticks));
      axis += `<line x1="${padL}" y1="${y}" x2="${W-padR}" y2="${y}" stroke="#e7e1d6" stroke-dasharray="2 3"/>`;
      axis += `<text x="${padL-6}" y="${y+4}" text-anchor="end" font-size="10" fill="#78716c">${v}</text>`;
    }

    let bars = '';
    let labels = '';
    entries.forEach(([key,val],i)=>{
      const totalDay = val.hits + val.miss;
      const x = padL + groupW*i + (groupW-barW)/2;
      const hH = innerH * (val.hits/maxVal);
      const mH = innerH * (val.miss/maxVal);
      const yH = padT + innerH - hH;
      const yM = yH - mH;
      // stacked
      if(val.hits>0) bars += `<rect class="bar-anim" x="${x}" y="${yH}" width="${barW}" height="${hH}" rx="3" fill="#16a34a"><title>${labelFmt(key)}: ${val.hits} acertos</title></rect>`;
      if(val.miss>0) bars += `<rect class="bar-anim" x="${x}" y="${yM}" width="${barW}" height="${mH}" rx="3" fill="#dc2626"><title>${labelFmt(key)}: ${val.miss} erros</title></rect>`;
      // x label
      labels += `<text x="${x+barW/2}" y="${H-padB+16}" text-anchor="middle" font-size="10" fill="#78716c">${labelFmt(key,true)}</text>`;
    });

    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" preserveAspectRatio="xMidYMid meet">
      ${axis}${bars}${labels}
    </svg>`;
  }

  function dayLabel(key,short){
    const [y,m,d] = key.split('-');
    return short ? `${d}/${m}` : `${d}/${m}/${y}`;
  }
  function monthLabel(key){
    const [y,m] = key.split('-');
    const names=['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
    return `${names[parseInt(m,10)-1]}/${y.slice(2)}`;
  }

  // ---------- Render principal ----------
  function render(){
    const events = load();
    const m = compute(events);
    renderKPIs(m);
    renderBarChart('chartDaily',   m.daily,   dayLabel);
    renderBarChart('chartMonthly', m.monthly, (k)=>monthLabel(k));
  }

  // ---------- Wire-up ----------
  document.addEventListener('DOMContentLoaded',()=>{
    const overlay = document.getElementById('analyticsOverlay');
    const closeBtn = document.getElementById('closeAnalyticsBtn');
    const resetBtn = document.getElementById('resetAnalyticsBtn');
    if(closeBtn) closeBtn.addEventListener('click',()=>overlay.classList.remove('active'));
    if(overlay) overlay.addEventListener('click',e=>{ if(e.target===overlay) overlay.classList.remove('active'); });
    if(resetBtn) resetBtn.addEventListener('click',reset);
    window.addEventListener('resize',()=>{
      if(overlay && overlay.classList.contains('active')) render();
    });
  });

  window.Analytics = { record, render, reset, load };
})();
