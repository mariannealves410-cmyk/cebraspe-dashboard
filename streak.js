/* Minimal streak panel logic */
(function(){
  const overlay = document.getElementById('streakOverlay');
  const closeBtn = document.getElementById('closeStreakBtn');
  if(!overlay) return;

  closeBtn.addEventListener('click',()=>overlay.classList.remove('active'));
  overlay.addEventListener('click',e=>{ if(e.target===overlay) overlay.classList.remove('active'); });

  // Demo data
  const data = { streak:0, questions:0, days:0 };
  document.getElementById('streakCount').textContent   = data.streak;
  document.getElementById('metricStreak').textContent  = data.streak;
  document.getElementById('metricQuestions').textContent = data.questions;
  document.getElementById('metricDays').textContent    = data.days;

  // Week strip
  const week = document.getElementById('streakWeek');
  const dn = ['D','S','T','Q','Q','S','S'];
  week.innerHTML = dn.map(d=>`<div class="streak-day">${d}<strong>–</strong></div>`).join('');

  // Chart (period filter)
  const chart = document.getElementById('streakChart');
  function renderChart(period){
    chart.innerHTML = Array.from({length:period},()=>'<div class="streak-chart-bar" style="height:6px"></div>').join('');
  }
  renderChart(7);
  document.querySelectorAll('.streak-filter-btn').forEach(b=>{
    b.addEventListener('click',()=>{
      document.querySelectorAll('.streak-filter-btn').forEach(x=>x.classList.remove('active'));
      b.classList.add('active');
      renderChart(parseInt(b.dataset.period,10));
    });
  });
})();
