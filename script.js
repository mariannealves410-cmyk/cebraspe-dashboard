/* ============================================================
   CebraspePremium — Dashboard + Question Viewer logic
   ============================================================ */
(function(){
  'use strict';

  // ---------- 1. Build subjects list from QUESTOES ----------
  const QS = window.QUESTOES || [];
  const SUBJECT_ICONS = {
    'Língua Portuguesa':'📚','Língua Inglesa':'🇬🇧','Língua Espanhola':'🇪🇸',
    'Matemática':'📐','Química':'⚗️','Física':'⚛️','Biologia':'🧬',
    'História':'🏛️','Geografia':'🌍','Filosofia':'💭','Sociologia':'👥',
    'Artes':'🎨','Educação Física':'🏃'
  };

  function groupBySubject(){
    const m = new Map();
    QS.forEach(q => {
      if(!m.has(q.subject)) m.set(q.subject,[]);
      m.get(q.subject).push(q);
    });
    return m;
  }

  // ---------- 2. Render dashboard cards ----------
  // Valida integridade do banco e devolve um relatório.
  function validateBank(groups){
    const total = QS.length;
    const sumGrouped = Array.from(groups.values()).reduce((s,arr)=>s+arr.length,0);
    const ids = QS.map((q,i)=>`${q.subject}#${q.numero}#${i}`);
    const dupes = ids.length !== new Set(ids).size;
    const orphans = QS.filter(q=>!q.subject).length;
    const ok = total===sumGrouped && !dupes && !orphans;
    const report = { total, sumGrouped, dupes, orphans, ok };
    if(!ok) console.warn('[CebraspePremium] Banco com inconsistências:', report);
    else console.info(`[CebraspePremium] Banco íntegro: ${total} questões em ${groups.size} matérias.`);
    return report;
  }

  function makeCard({icon,title,meta,cta,featured,onClick}){
    const btn = document.createElement('button');
    btn.className = 'card' + (featured ? ' card-featured' : '');
    btn.innerHTML = `
      <div class="card-icon">${icon}</div>
      <h3 class="card-title">${title}</h3>
      <p class="card-meta">${meta}</p>
      <div class="card-cta">${cta}
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="m9 18 6-6-6-6"/></svg>
      </div>`;
    btn.addEventListener('click',onClick);
    return btn;
  }

  function renderDashboard(){
    const grid = document.getElementById('dashboardGrid');
    if(!grid) return;
    grid.innerHTML = '';
    const groups = groupBySubject();
    validateBank(groups);

    const frag = document.createDocumentFragment();

    // 1) Card destacado: Simulado Completo (todas as questões do banco)
    frag.appendChild(makeCard({
      icon:'🎯',
      title:'Simulado Completo',
      meta:`${QS.length} questões · todas as matérias`,
      cta:'Iniciar Simulado',
      featured:true,
      onClick:()=>openQuiz('Simulado Completo', QS.slice())
    }));

    // 2) Cards por matéria (ordem alfabética). Cada card abre um drill-down
    //    de assuntos (subtemas). O usuário pode iniciar a matéria inteira
    //    ou um assunto específico.
    const tax = window.Taxonomy ? window.Taxonomy.groupBySubjectAssunto() : null;
    const ordered = Array.from(groups.entries())
      .sort((a,b)=>a[0].localeCompare(b[0],'pt-BR'));
    ordered.forEach(([subject,items]) => {
      const assuntos = tax ? tax.get(subject) : null;
      const nAssuntos = assuntos ? assuntos.size : 0;
      const card = makeCard({
        icon: SUBJECT_ICONS[subject] || '📖',
        title: subject,
        meta: `${items.length} ${items.length===1?'questão':'questões'} · ${nAssuntos} ${nAssuntos===1?'assunto':'assuntos'}`,
        cta:'Explorar assuntos',
        onClick:()=>openSubjectDrawer(subject,items,assuntos)
      });
      frag.appendChild(card);
    });

    grid.appendChild(frag);
  }

  // ---------- Drill-down por assunto ----------
  function openSubjectDrawer(subject,items,assuntos){
    let drawer = document.getElementById('subjectDrawer');
    if(!drawer){
      drawer = document.createElement('div');
      drawer.id = 'subjectDrawer';
      drawer.className = 'streak-overlay';
      drawer.innerHTML = `
        <div class="streak-panel subject-drawer-panel">
          <div class="streak-panel-header">
            <div>
              <h2 class="streak-panel-title" id="drawerTitle"></h2>
              <p class="streak-panel-subtitle" id="drawerSubtitle"></p>
            </div>
            <button class="header-action-btn close-btn" id="drawerCloseBtn" aria-label="Fechar">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
          </div>
          <button class="drawer-all-btn" id="drawerAllBtn">▶ Iniciar matéria completa</button>
          <div class="drawer-list" id="drawerList"></div>
        </div>`;
      document.body.appendChild(drawer);
      drawer.addEventListener('click',e=>{ if(e.target===drawer) drawer.classList.remove('active'); });
      drawer.querySelector('#drawerCloseBtn').addEventListener('click',()=>drawer.classList.remove('active'));
    }
    document.getElementById('drawerTitle').textContent = subject;
    document.getElementById('drawerSubtitle').textContent = `${items.length} questões em ${assuntos?assuntos.size:0} assuntos`;
    document.getElementById('drawerAllBtn').onclick = ()=>{
      drawer.classList.remove('active');
      openQuiz(subject,items);
    };
    const list = document.getElementById('drawerList');
    if(assuntos){
      const arr = Array.from(assuntos.entries()).sort((a,b)=>a[0].localeCompare(b[0],'pt-BR'));
      list.innerHTML = arr.map(([assunto,qs])=>`
        <button class="drawer-item" data-assunto="${escapeAttr(assunto)}">
          <div class="drawer-item-text">
            <span class="drawer-item-name">${escapeAttr(assunto)}</span>
            <span class="drawer-item-count">${qs.length} ${qs.length===1?'questão':'questões'}</span>
          </div>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="m9 18 6-6-6-6"/></svg>
        </button>`).join('');
      list.querySelectorAll('.drawer-item').forEach(b => {
        b.addEventListener('click',()=>{
          const assunto = b.dataset.assunto;
          const qs = assuntos.get(assunto);
          drawer.classList.remove('active');
          openQuiz(`${subject} · ${assunto}`, qs);
        });
      });
    }
    drawer.classList.add('active');
  }
  function escapeAttr(s){ return String(s).replace(/"/g,'&quot;'); }

  // ---------- 3. Question viewer state ----------
  const overlay     = document.getElementById('questionOverlay');
  const wrapper     = document.getElementById('questionContentWrapper');
  const headerTitle = document.getElementById('questionHeaderTitle');
  const headerSub   = document.getElementById('questionHeaderSubtitle');
  const counter     = document.getElementById('questionCounter');
  const progressFill= document.getElementById('progressFill');
  const prevBtn     = document.getElementById('prevBtn');
  const nextBtn     = document.getElementById('nextBtn');
  const minimizeBtn = document.getElementById('minimizeQuizBtn');
  const closeBtn    = document.getElementById('closeQuizBtn');
  const minimized   = document.getElementById('minimizedIndicator');

  const state = { items:[], index:0, answers:{} };

  // ---------- 4. Open / close ----------
  function openQuiz(subject,items){
    state.items = items;
    state.index = 0;
    state.answers = {};
    headerTitle.textContent = subject;
    headerSub.textContent   = `${items.length} questões`;
    overlay.classList.add('active');
    minimized.classList.remove('visible');
    document.body.style.overflow = 'hidden';
    renderQuestion();
  }
  function closeQuiz(){
    overlay.classList.remove('active');
    minimized.classList.remove('visible');
    document.body.style.overflow = '';
  }
  function minimizeQuiz(){
    overlay.classList.remove('active');
    minimized.classList.add('visible');
    document.body.style.overflow = '';
  }
  function restoreQuiz(){
    overlay.classList.add('active');
    minimized.classList.remove('visible');
    document.body.style.overflow = 'hidden';
  }

  closeBtn.addEventListener('click',closeQuiz);
  minimizeBtn.addEventListener('click',minimizeQuiz);
  minimized.addEventListener('click',restoreQuiz);

  // ---------- 5. Render single question ----------
  function escapeHtml(str){
    return String(str).replace(/[&<>"']/g,c=>({
      '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
    }[c]));
  }

  // Heuristic: detect if a question has a long base text (block before
  // the actual statement). We split enunciado: if the first line begins with
  // "Texto", "Poema", or content is long, treat as base; otherwise no base.
  function splitBaseAndStatement(enunciado){
    const lines = enunciado.split(/\n+/).map(l=>l.trim()).filter(Boolean);
    if(lines.length < 2) return { base:null, statement:enunciado };
    // First line tags like "Texto 1A1", "Poema 1 — ..." → has base
    const isBaseStart = /^(Texto|Poema|Text\s+\d|Trecho)/i.test(lines[0]);
    // Or enunciado very long
    const total = enunciado.length;
    if(isBaseStart || total > 350){
      // statement = last line (usually starts with capital and ends with directive)
      const statement = lines[lines.length-1];
      const base = lines.slice(0,-1).join('\n\n');
      return { base, statement };
    }
    return { base:null, statement:enunciado };
  }

  function renderQuestion(){
    const q = state.items[state.index];
    if(!q){ wrapper.innerHTML=''; return; }
    const { base, statement } = splitBaseAndStatement(q.enunciado);
    const hasBase = !!base;

    const altsHtml = q.alternativas.map(a => `
      <button class="q-alt" data-letter="${a.letra}">
        <span class="letter">${a.letra}</span>
        <span class="text">${escapeHtml(a.texto)}</span>
      </button>
    `).join('');

    wrapper.innerHTML = `
      <div class="question-card ${hasBase?'with-base':''}">
        ${hasBase ? `
          <aside class="q-base">
            <span class="q-base-label">Texto base</span>
            <div>${escapeHtml(base).replace(/\n/g,'<br><br>')}</div>
          </aside>` : ''}
        <section class="q-body">
          <h2 class="q-statement">${escapeHtml(statement)}</h2>
          <div class="q-alts">${altsHtml}</div>
          <div class="q-feedback-slot"></div>
        </section>
      </div>
    `;

    // Bind alternative clicks
    const altEls = wrapper.querySelectorAll('.q-alt');
    altEls.forEach(el => el.addEventListener('click',()=>handleAnswer(el,q)));

    // Restore previous answer (if revisiting)
    const prev = state.answers[state.index];
    if(prev) restoreAnswerUI(q,prev);

    // Update header / nav
    counter.innerHTML = `Questão <strong>${state.index+1}</strong> de <strong>${state.items.length}</strong>`;
    progressFill.style.width = ((state.index+1)/state.items.length*100)+'%';
    prevBtn.disabled = state.index === 0;
    nextBtn.disabled = state.index === state.items.length-1;
  }

  function handleAnswer(el,q){
    if(state.answers[state.index]) return; // already answered
    const letter = el.dataset.letter;
    const correct = q.gabarito;
    const isOk = letter === correct;
    state.answers[state.index] = { letter, isOk };
    // Persist event for Analytics module
    if(window.Analytics && typeof window.Analytics.record==='function'){
      window.Analytics.record({ subject:q.subject, numero:q.numero, letter, isOk, ts:Date.now() });
    }

    const altEls = wrapper.querySelectorAll('.q-alt');
    altEls.forEach(a => {
      a.classList.add('disabled');
      const l = a.dataset.letter;
      if(l === letter){
        a.classList.add(isOk ? 'correct' : 'wrong');
      } else if(l === correct){
        a.classList.add('correct');
      } else {
        a.classList.add('dimmed');
      }
    });

    showFeedback(q,letter,isOk);
  }

  function restoreAnswerUI(q,prev){
    const altEls = wrapper.querySelectorAll('.q-alt');
    altEls.forEach(a => {
      a.classList.add('disabled');
      const l = a.dataset.letter;
      if(l === prev.letter){
        a.classList.add(prev.isOk ? 'correct' : 'wrong');
      } else if(l === q.gabarito){
        a.classList.add('correct');
      } else {
        a.classList.add('dimmed');
      }
    });
    showFeedback(q,prev.letter,prev.isOk);
  }

  // Preserva quebras de linha do comentário, sem truncar nada.
  function formatComment(text){
    if(!text) return '<em class="q-empty-comment">Sem comentário registrado para esta alternativa.</em>';
    return escapeHtml(text).replace(/\n/g,'<br>');
  }

  function showFeedback(q,letter,isOk){
    const slot = wrapper.querySelector('.q-feedback-slot');
    if(!slot) return;
    const correct = q.gabarito;
    const correctAlt = q.alternativas.find(a => a.letra === correct);
    const correctText = correctAlt ? correctAlt.texto : '';

    // 1) Banner de status
    const banner = `
      <div class="q-feedback ${isOk?'ok':'err'}">
        <div class="q-feedback-icon">${isOk?'✓':'✕'}</div>
        <div class="q-feedback-body">
          <strong>${isOk ? 'Você acertou!' : 'Resposta incorreta'}</strong>
          Resposta correta: <em>${correct}) ${escapeHtml(correctText)}</em>
        </div>
      </div>`;

    // 2) Resoluções completas — TODAS as alternativas, sem corte
    const resolutions = q.alternativas.map(a => {
      const isCorrectAlt = a.letra === correct;
      const isUserPick   = a.letra === letter;
      const tags = [];
      if(isCorrectAlt) tags.push('<span class="res-tag ok">Correta</span>');
      else             tags.push('<span class="res-tag err">Incorreta</span>');
      if(isUserPick)   tags.push('<span class="res-tag user">Sua resposta</span>');
      return `
        <article class="res-item ${isCorrectAlt?'is-correct':'is-wrong'} ${isUserPick?'is-user':''}">
          <header class="res-head">
            <span class="res-letter">${a.letra}</span>
            <div class="res-head-text">
              <div class="res-alt-text">${escapeHtml(a.texto)}</div>
              <div class="res-tags">${tags.join('')}</div>
            </div>
          </header>
          <div class="res-comment">${formatComment(a.comentario)}</div>
        </article>`;
    }).join('');

    slot.innerHTML = `
      ${banner}
      <section class="q-resolutions" aria-label="Resoluções completas">
        <h3 class="q-resolutions-title">Resoluções comentadas</h3>
        <div class="q-resolutions-list">${resolutions}</div>
      </section>
    `;
  }

  // ---------- 6. Navigation ----------
  prevBtn.addEventListener('click',()=>{
    if(state.index>0){ state.index--; renderQuestion(); }
  });
  nextBtn.addEventListener('click',()=>{
    if(state.index<state.items.length-1){ state.index++; renderQuestion(); }
  });
  document.addEventListener('keydown',e => {
    if(!overlay.classList.contains('active')) return;
    if(e.key==='ArrowRight' && !nextBtn.disabled) nextBtn.click();
    if(e.key==='ArrowLeft'  && !prevBtn.disabled) prevBtn.click();
    if(e.key==='Escape') closeQuiz();
  });

  // ---------- 7. Sidebar nav (basic) ----------
  document.querySelectorAll('.nav-pill').forEach(b => {
    b.addEventListener('click',()=>{
      const target = b.dataset.target;
      document.querySelectorAll('.nav-pill').forEach(x=>x.classList.remove('active'));
      document.querySelectorAll(`.nav-pill[data-target="${target}"]`).forEach(x=>x.classList.add('active'));
      if(target==='ofensiva'){
        document.getElementById('streakOverlay').classList.add('active');
      }
      if(target==='analises'){
        document.getElementById('analyticsOverlay').classList.add('active');
        if(window.Analytics) window.Analytics.render();
      }
      if(target==='simulados'){
        if(window.Simulados) window.Simulados.openList();
      }
    });
  });

  // ---------- 8. Init ----------
  document.addEventListener('DOMContentLoaded',renderDashboard);
  if(document.readyState!=='loading') renderDashboard();
})();
