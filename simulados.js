/* ============================================================
   CebraspePremium — Módulo de Simulados
   - Agrupa questões por instituição/ano
   - Runner com cronômetro (modo prova: feedback só no final)
   - Relatório consolidado de desempenho
   ============================================================ */
(function(){
  'use strict';

  // ---------- 1. Definição dos simulados ----------
  // O banco atual contém 2 provas CEBRASPE 2025. Detectamos a fronteira
  // pelo reset do "numero" (Q1, Q2, ... Qn, Q1, Q2, ...).
  function buildSimulados(){
    const QS = window.QUESTOES || [];
    const groups = [];
    let cur = null;
    QS.forEach((q,i) => {
      if(!cur || q.numero === 1){
        cur = { questions:[] };
        groups.push(cur);
      }
      cur.questions.push(q);
    });
    // Metadados manuais para cada grupo (na ordem em que aparecem nos docs).
    const META = [
      { instituicao:'CEBRASPE', banca:'CEBRASPE', prova:'UERR',   ano:2025 },
      { instituicao:'CEBRASPE', banca:'CEBRASPE', prova:'UNIFAL', ano:2025 }
    ];
    return groups.map((g,i)=>({
      id:`sim-${i}`,
      ...(META[i] || { instituicao:'CEBRASPE', prova:`Prova ${i+1}`, ano:2025 }),
      questions:g.questions
    }));
  }

  let SIMULADOS = [];
  function refresh(){ SIMULADOS = buildSimulados(); }

  // ---------- 2. Lista (overlay) ----------
  const listOverlay = document.getElementById('simListOverlay');
  const listEl      = document.getElementById('simList');

  function openList(){
    refresh();
    // Agrupa por instituição
    const byInst = new Map();
    SIMULADOS.forEach(s=>{
      if(!byInst.has(s.instituicao)) byInst.set(s.instituicao,[]);
      byInst.get(s.instituicao).push(s);
    });
    let html = '';
    byInst.forEach((arr,inst) => {
      html += `<div class="sim-inst-block">
        <div class="sim-inst-header">
          <h3 class="sim-inst-name">${inst}</h3>
          <span class="sim-inst-count">${arr.length} ${arr.length===1?'simulado':'simulados'}</span>
        </div>
        <div class="sim-cards">
          ${arr.map(s=>`
            <article class="sim-card">
              <header>
                <div class="sim-card-tag">${s.instituicao} · ${s.ano}</div>
                <h4 class="sim-card-title">${s.prova}</h4>
              </header>
              <div class="sim-card-meta">
                <span>📋 ${s.questions.length} questões</span>
                <span>⏱ Tempo livre</span>
              </div>
              <button class="sim-card-btn" data-sim="${s.id}">Iniciar Simulado
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="m9 18 6-6-6-6"/></svg>
              </button>
            </article>
          `).join('')}
        </div>
      </div>`;
    });
    listEl.innerHTML = html;
    listEl.querySelectorAll('.sim-card-btn').forEach(b=>{
      b.addEventListener('click',()=>startRun(b.dataset.sim));
    });
    listOverlay.classList.add('active');
  }
  function closeList(){ listOverlay.classList.remove('active'); }

  // ---------- 3. Runner ----------
  const runOverlay = document.getElementById('simRunOverlay');
  const runWrapper = document.getElementById('simRunWrapper');
  const runTitle   = document.getElementById('simRunTitle');
  const runSubtitle= document.getElementById('simRunSubtitle');
  const counterEl  = document.getElementById('simCounter');
  const progressFill=document.getElementById('simProgressFill');
  const prevBtn    = document.getElementById('simPrevBtn');
  const nextBtn    = document.getElementById('simNextBtn');
  const finishBtn  = document.getElementById('simFinishBtn');
  const pauseBtn   = document.getElementById('simPauseBtn');
  const abortBtn   = document.getElementById('simAbortBtn');
  const timerEl    = document.getElementById('simTimer');

  const run = { sim:null, idx:0, answers:{}, startedAt:0, elapsed:0, timerId:null, paused:false };

  function fmtTime(ms){
    const s = Math.floor(ms/1000);
    const h = Math.floor(s/3600), m = Math.floor((s%3600)/60), sec = s%60;
    return [h,m,sec].map(n=>n<10?'0'+n:''+n).join(':');
  }

  function tick(){
    if(run.paused) return;
    const total = run.elapsed + (Date.now() - run.startedAt);
    timerEl.textContent = fmtTime(total);
  }
  function startTimer(){
    run.startedAt = Date.now();
    run.timerId = setInterval(tick, 250);
  }
  function pauseTimer(){
    if(run.paused) return;
    run.elapsed += Date.now() - run.startedAt;
    run.paused = true;
    pauseBtn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20"/></svg>';
  }
  function resumeTimer(){
    if(!run.paused) return;
    run.startedAt = Date.now();
    run.paused = false;
    pauseBtn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>';
  }
  function stopTimer(){
    clearInterval(run.timerId);
    if(!run.paused) run.elapsed += Date.now() - run.startedAt;
  }

  function startRun(simId){
    const sim = SIMULADOS.find(s=>s.id===simId);
    if(!sim) return;
    run.sim = sim; run.idx = 0; run.answers = {};
    run.elapsed = 0; run.paused = false;
    runTitle.textContent = `${sim.instituicao} — ${sim.prova} ${sim.ano}`;
    runSubtitle.textContent = `${sim.questions.length} questões · Modo prova`;
    closeList();
    runOverlay.classList.add('active');
    document.body.style.overflow='hidden';
    renderRunQuestion();
    startTimer();
  }

  function escapeHtml(str){
    return String(str).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }

  function renderRunQuestion(){
    const q = run.sim.questions[run.idx];
    const picked = run.answers[run.idx];
    const altsHtml = q.alternativas.map(a=>`
      <button class="q-alt sim-mode ${picked===a.letra?'selected':''}" data-letter="${a.letra}">
        <span class="letter">${a.letra}</span>
        <span class="text">${escapeHtml(a.texto)}</span>
      </button>`).join('');
    runWrapper.innerHTML = `
      <div class="question-card">
        <section class="q-body">
          <h2 class="q-statement">${escapeHtml(q.enunciado)}</h2>
          <div class="q-alts">${altsHtml}</div>
        </section>
      </div>`;
    runWrapper.querySelectorAll('.q-alt').forEach(el=>{
      el.addEventListener('click',()=>{
        run.answers[run.idx] = el.dataset.letter;
        runWrapper.querySelectorAll('.q-alt').forEach(x=>x.classList.remove('selected'));
        el.classList.add('selected');
      });
    });
    counterEl.innerHTML = `Questão <strong>${run.idx+1}</strong> de <strong>${run.sim.questions.length}</strong>`;
    progressFill.style.width = ((run.idx+1)/run.sim.questions.length*100)+'%';
    prevBtn.disabled = run.idx===0;
    const last = run.idx === run.sim.questions.length - 1;
    nextBtn.style.display   = last ? 'none' : '';
    finishBtn.style.display = last ? 'flex' : 'none';
  }

  prevBtn.addEventListener('click',()=>{ if(run.idx>0){ run.idx--; renderRunQuestion(); }});
  nextBtn.addEventListener('click',()=>{ if(run.idx<run.sim.questions.length-1){ run.idx++; renderRunQuestion(); }});
  pauseBtn.addEventListener('click',()=>{ run.paused ? resumeTimer() : pauseTimer(); });
  abortBtn.addEventListener('click',()=>{
    if(!confirm('Sair do simulado? Seu progresso será perdido.')) return;
    stopTimer();
    runOverlay.classList.remove('active');
    document.body.style.overflow='';
  });
  finishBtn.addEventListener('click',()=>finishRun());

  // ---------- 4. Relatório ----------
  const reportOverlay = document.getElementById('simReportOverlay');
  const reportSub     = document.getElementById('simReportSubtitle');
  const reportGrid    = document.getElementById('simReportGrid');
  document.getElementById('closeSimReportBtn').addEventListener('click',()=>reportOverlay.classList.remove('active'));

  function finishRun(){
    stopTimer();
    const sim = run.sim;
    const total = sim.questions.length;
    let hits=0, miss=0, blank=0;
    const detail = sim.questions.map((q,i)=>{
      const picked = run.answers[i];
      if(!picked){ blank++; return { q, picked:null, isOk:false, blank:true }; }
      const isOk = picked === q.gabarito;
      if(isOk) hits++; else miss++;
      // Persistir no Analytics
      if(window.Analytics) window.Analytics.record({
        subject:q.subject, numero:q.numero, letter:picked, isOk, ts:Date.now()
      });
      return { q, picked, isOk, blank:false };
    });
    const elapsed = run.elapsed;
    const hitRate = total ? (hits/total*100) : 0;
    const avgPerQ = total ? Math.round(elapsed/total) : 0;

    runOverlay.classList.remove('active');
    document.body.style.overflow='';

    reportSub.textContent = `${sim.instituicao} — ${sim.prova} ${sim.ano}`;
    reportGrid.innerHTML = `
      <div class="rep-kpis">
        <div class="rep-kpi"><div class="rep-kpi-label">Total</div><div class="rep-kpi-value">${total}</div></div>
        <div class="rep-kpi ok"><div class="rep-kpi-label">Acertos</div><div class="rep-kpi-value">${hits}</div></div>
        <div class="rep-kpi err"><div class="rep-kpi-label">Erros</div><div class="rep-kpi-value">${miss}</div></div>
        <div class="rep-kpi"><div class="rep-kpi-label">Em branco</div><div class="rep-kpi-value">${blank}</div></div>
        <div class="rep-kpi"><div class="rep-kpi-label">Taxa de acerto</div><div class="rep-kpi-value">${hitRate.toFixed(1)}%</div></div>
        <div class="rep-kpi"><div class="rep-kpi-label">Tempo total</div><div class="rep-kpi-value">${fmtTime(elapsed)}</div></div>
        <div class="rep-kpi"><div class="rep-kpi-label">Tempo médio/questão</div><div class="rep-kpi-value">${fmtTime(avgPerQ)}</div></div>
      </div>
      <div class="rep-bar"><div class="rep-bar-fill" style="width:${hitRate.toFixed(1)}%"></div></div>
      <div class="rep-list">
        ${detail.map((d,i)=>`
          <div class="rep-item ${d.blank?'blank':d.isOk?'ok':'err'}">
            <span class="rep-num">${i+1}</span>
            <span class="rep-q">${escapeHtml(d.q.subject)} · Q${d.q.numero}</span>
            <span class="rep-pick">${d.blank?'—':d.picked}</span>
            <span class="rep-correct">${d.q.gabarito}</span>
            <span class="rep-status">${d.blank?'Em branco':d.isOk?'✓':'✕'}</span>
          </div>`).join('')}
      </div>
    `;
    reportOverlay.classList.add('active');
  }

  // ---------- 5. Wire-up ----------
  document.getElementById('closeSimListBtn').addEventListener('click',closeList);
  listOverlay.addEventListener('click',e=>{ if(e.target===listOverlay) closeList(); });

  window.Simulados = { openList };
})();
