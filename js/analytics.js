/* Executive Analytics & SLA Alerts View */

let analyticsFilterDept = 'all';
let analyticsSearchQuery = '';

function initAnalyticsView() {
  const deptSelect = document.getElementById('analytics-dept-filter');
  if (deptSelect) {
    deptSelect.addEventListener('change', (e) => {
      analyticsFilterDept = e.target.value;
      renderAnalyticsView();
    });
  }

  const searchInput = document.getElementById('analytics-search');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      analyticsSearchQuery = e.target.value.toLowerCase();
      renderAnalyticsView();
    });
  }
}

function renderAnalyticsView() {
  if (!appData) return;

  // Update KPI cards
  document.getElementById('analytics-health-score').textContent = `${appData.metrics.zoneHealthScore}%`;
  document.getElementById('analytics-resolution-rate').textContent = `${appData.metrics.grievanceResolutionRatePct}%`;

  const openCount = appData.tickets.filter(t => t.status !== 'Resolved').length;
  document.getElementById('analytics-open-tickets').textContent = openCount;

  // Department breakdown list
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
        <div style="display: flex; justify-content: space-between; font-size: 0.85rem; margin-bottom: 0.25rem;">
          <span><strong>${dept}</strong> (${deptTickets.length} tickets)</span>
          <span>${pct}% Resolved</span>
        </div>
        <div style="background: #0f172a; border-radius: 4px; height: 8px; overflow: hidden; border: 1px solid var(--card-border);">
          <div style="background: var(--accent-emerald); width: ${pct}%; height: 100%;"></div>
        </div>
      `;
      deptListContainer.appendChild(div);
    });
  }

  // Filtered tickets table
  const tbody = document.getElementById('analytics-tickets-tbody');
  if (!tbody) return;

  tbody.innerHTML = '';

  let filtered = appData.tickets;
  if (analyticsFilterDept !== 'all') {
    filtered = filtered.filter(t => t.department === analyticsFilterDept);
  }
  if (analyticsSearchQuery) {
    filtered = filtered.filter(t =>
      t.title.toLowerCase().includes(analyticsSearchQuery) ||
      t.id.toLowerCase().includes(analyticsSearchQuery) ||
      t.location.toLowerCase().includes(analyticsSearchQuery) ||
      t.citizenName.toLowerCase().includes(analyticsSearchQuery)
    );
  }

  filtered.forEach(ticket => {
    let badgeClass = 'badge-open';
    if (ticket.status === 'In Progress') badgeClass = 'badge-progress';
    else if (ticket.status === 'Resolved') badgeClass = 'badge-resolved';

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${ticket.id}</strong></td>
      <td>${ticket.title}<br/><span style="font-size: 0.75rem; color: var(--text-muted);">${ticket.location} — ${ticket.citizenName}</span></td>
      <td>${ticket.department}</td>
      <td><span class="badge ${badgeClass}">${ticket.status}</span></td>
      <td>${ticket.priority === 'High' ? '<span class="badge badge-high">High SLA</span>' : 'Standard'}</td>
    `;
    tbody.appendChild(tr);
  });
}
