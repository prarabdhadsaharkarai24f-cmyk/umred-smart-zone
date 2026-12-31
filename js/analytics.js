/* Executive Analytics & SLA Alerts v2.0 + What-If Simulator */

let analyticsFilterDept = 'all';
let analyticsSearchQuery = '';

function initAnalyticsView() {
  const deptSelect = document.getElementById('analytics-dept-filter');
  if (deptSelect) deptSelect.addEventListener('change', (e) => { analyticsFilterDept = e.target.value; renderAnalyticsView(); });
  const searchInput = document.getElementById('analytics-search');
  if (searchInput) searchInput.addEventListener('input', (e) => { analyticsSearchQuery = e.target.value.toLowerCase(); renderAnalyticsView(); });
  updateSimulator();
}

async function renderAnalyticsView() {
  try {
    if (window.UMRED_API && window.UMRED_API.isLive && window.UMRED_API.isLive()) {
      const s = await window.UMRED_API.api('/api/analytics/summary');
      if (s) {
        const h = document.getElementById('analytics-health-score');
        const r = document.getElementById('analytics-resolution-rate');
        const o = document.getElementById('analytics-open-tickets');
        if (h) h.textContent = `${s.zoneHealth}%`;
        if (r) r.textContent = `${s.resolvedCount && s.activeTickets + s.resolvedCount ? Math.round((s.resolvedCount / (s.activeTickets + s.resolvedCount)) * 100) : 0}%`;
        if (o) o.textContent = s.activeTickets;
      }
    }
  } catch (e) { /* fall back */ }
  if (!appData) return;
  document.getElementById('analytics-health-score').textContent = `${appData.metrics.zoneHealthScore}%`;
  document.getElementById('analytics-resolution-rate').textContent = `${appData.metrics.grievanceResolutionRatePct}%`;
  const openCount = appData.tickets.filter(t => t.status !== 'Resolved').length;
  document.getElementById('analytics-open-tickets').textContent = openCount;

  const deptListContainer = document.getElementById('analytics-dept-breakdown');
  if (deptListContainer) {
    const depts = ['Electrical', 'Water/Drainage', 'Sanitation', 'Roads & Civil'];
    deptListContainer.innerHTML = '';
    depts.forEach(dept => {
      const deptTickets = appData.tickets.filter(t => t.department === dept);
      const resolvedCount = deptTickets.filter(t => t.status === 'Resolved').length;
      const pct = deptTickets.length ? Math.round((resolvedCount / deptTickets.length) * 100) : 100;
      const div = document.createElement('div');
      div.style.marginBottom = '0.75rem';
      div.innerHTML = `
        <div style="display: flex; justify-content: space-between; font-size: var(--fs-2); margin-bottom: 0.25rem;">
          <span><strong>${dept}</strong> (${deptTickets.length})</span><span>${pct}% Resolved</span>
        </div>
        <div style="background: #0f172a; border-radius: 4px; height: 8px; overflow: hidden; border: 1px solid var(--card-border);">
          <div style="background: var(--accent-emerald); width: ${pct}%; height: 100%; transition: width 0.5s;"></div>
        </div>
      `;
      deptListContainer.appendChild(div);
    });
  }

  const tbody = document.getElementById('analytics-tickets-tbody');
  if (tbody) {
    tbody.innerHTML = '';
    let filtered = appData.tickets;
    if (analyticsFilterDept !== 'all') filtered = filtered.filter(t => t.department === analyticsFilterDept);
    if (analyticsSearchQuery) filtered = filtered.filter(t =>
      t.title.toLowerCase().includes(analyticsSearchQuery) || t.id.toLowerCase().includes(analyticsSearchQuery) ||
      t.location.toLowerCase().includes(analyticsSearchQuery) || t.citizenName.toLowerCase().includes(analyticsSearchQuery)
    );
    filtered.forEach(ticket => {
      let badgeClass = 'badge-open';
      if (ticket.status === 'In Progress') badgeClass = 'badge-progress';
      else if (ticket.status === 'Resolved') badgeClass = 'badge-resolved';
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><strong>${ticket.id}</strong></td>
        <td>${ticket.title}<br/><span style="font-size: var(--fs-1); color: var(--text-muted);">${ticket.location} — ${ticket.citizenName}</span></td>
        <td>${ticket.department}</td>
        <td><span class="badge ${badgeClass}">${ticket.status}</span></td>
        <td>${ticket.priority === 'Critical' || ticket.priority === 'High' ? '<span class="badge badge-high">' + ticket.priority + '</span>' : 'Standard'}</td>
      `;
      tbody.appendChild(tr);
    });
  }
}

// What-If Simulator
function updateSimulator() {
  const dimming = parseInt(document.getElementById('sim-dimming')?.value || 40);
  const sla = parseInt(document.getElementById('sim-sla')?.value || 24);
  const scale = parseInt(document.getElementById('sim-scale')?.value || 1);

  document.getElementById('sim-dimming-val').textContent = dimming + '%';
  document.getElementById('sim-sla-val').textContent = sla + ' hrs';

  const nodes = 100 * scale;
  const baseEnergyPerNode = 0.15; // kWh/day per node at 100%
  const savedPerNode = baseEnergyPerNode * (dimming / 100);
  const dailySaved = savedPerNode * nodes;
  const monthlySaved = dailySaved * 30;
  const annualKwh = dailySaved * 365;
  const ratePerKwh = 7.5; // ₹ per kWh
  const monthlyRs = monthlySaved * ratePerKwh;
  const co2PerKwh = 0.82; // kg CO2 per kWh (India grid)
  const co2Tonnes = (annualKwh * co2PerKwh) / 1000;

  document.getElementById('sim-savings').textContent = '₹ ' + Math.round(monthlyRs).toLocaleString('en-IN');
  document.getElementById('sim-kwh').textContent = Math.round(annualKwh).toLocaleString('en-IN') + ' kWh';
  document.getElementById('sim-co2').textContent = co2Tonnes.toFixed(1) + ' t';
}
