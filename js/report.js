/* One-Click Printable Municipal Report View */

function initReportView() {
  // Report view is purely dynamic rendering on tab activation or print trigger
}

function renderReportView() {
  if (!appData) return;

  const container = document.getElementById('printable-report-content');
  if (!container) return;

  const todayStr = new Date().toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  const activeFaultsList = [];
  appData.nodes.streetlights.forEach(sl => {
    if (sl.fault) activeFaultsList.push({ name: `${sl.id}: ${sl.name}`, type: 'Streetlight Fault', detail: sl.faultReason });
  });
  appData.nodes.sensors.forEach(sens => {
    if (sens.status === 'warning') activeFaultsList.push({ name: `${sens.id}: ${sens.name}`, type: 'Sensor Alert', detail: sens.alert });
  });

  const openTickets = appData.tickets.filter(t => t.status !== 'Resolved');

  container.innerHTML = `
    <div class="print-header">
      <div style="display: flex; justify-content: space-between; align-items: flex-start;">
        <div>
          <h2 style="font-size: var(--fs-3); font-weight: 800; color: #000000;">UMRED MUNICIPAL COUNCIL (NAGPUR DISTRICT)</h2>
          <h3 style="font-size: var(--fs-2); font-weight: 600; color: #334155; margin-top: 0.25rem;">Model Smart Zone Command Center — Executive Pitch Report</h3>
        </div>
        <div style="text-align: right; font-size: var(--fs-2); color: #475569;">
          <strong>Date:</strong> ${todayStr}<br/>
          <strong>Pilot Scope:</strong> Nagpur Road & Balaji Town (~1 km²)
        </div>
      </div>
    </div>

    <!-- Executive Summary Card -->
    <div class="card" style="margin-bottom: 1.5rem;">
      <h3 class="card-title" style="color: var(--text-main); margin-bottom: 0.75rem;">📋 Executive Summary & Key Pilot Metrics</h3>
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 1rem; margin-top: 1rem;">
        <div style="background: #162032; padding: 1rem; border-radius: 6px; border: 1px solid var(--card-border);">
          <div style="font-size: var(--fs-1); color: var(--text-muted); text-transform: uppercase;">Zone Health Score</div>
          <div style="font-size: var(--fs-3); font-weight: 700; color: var(--accent-emerald);">${appData.metrics.zoneHealthScore}%</div>
        </div>
        <div style="background: #162032; padding: 1rem; border-radius: 6px; border: 1px solid var(--card-border);">
          <div style="font-size: var(--fs-1); color: var(--text-muted); text-transform: uppercase;">Daily Energy Saved</div>
          <div style="font-size: var(--fs-3); font-weight: 700; color: var(--accent-blue);">${appData.metrics.energySavedTodayKwh} kWh</div>
        </div>
        <div style="background: #162032; padding: 1rem; border-radius: 6px; border: 1px solid var(--card-border);">
          <div style="font-size: var(--fs-1); color: var(--text-muted); text-transform: uppercase;">Grievance Resolution Rate</div>
          <div style="font-size: var(--fs-3); font-weight: 700; color: var(--accent-emerald);">${appData.metrics.grievanceResolutionRatePct}%</div>
        </div>
        <div style="background: #162032; padding: 1rem; border-radius: 6px; border: 1px solid var(--card-border);">
          <div style="font-size: var(--fs-1); color: var(--text-muted); text-transform: uppercase;">Public AQI Status</div>
          <div style="font-size: var(--fs-3); font-weight: 700; color: var(--accent-amber);">${appData.nodes.aqiBoard.aqi} (${appData.nodes.aqiBoard.category})</div>
        </div>
      </div>
    </div>

    <!-- Active Faults & Alerts Table -->
    <div class="card" style="margin-bottom: 1.5rem;">
      <h3 class="card-title" style="color: var(--text-main); margin-bottom: 0.75rem;">🚨 Active Infrastructure Faults & Sensor Warnings (${activeFaultsList.length})</h3>
      ${activeFaultsList.length === 0 ? '<p style="color: var(--accent-emerald); font-size: var(--fs-2);">All corridor nodes operating normally with zero active faults.</p>' : `
        <div class="table-container">
          <table class="data-table">
            <thead>
              <tr>
                <th>Node / Asset</th>
                <th>Alert Type</th>
                <th>Description / Detail</th>
              </tr>
            </thead>
            <tbody>
              ${activeFaultsList.map(f => `
                <tr>
                  <td><strong>${f.name}</strong></td>
                  <td><span class="badge badge-high">${f.type}</span></td>
                  <td>${f.detail}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `}
    </div>

    <!-- Open Citizen Tickets Table -->
    <div class="card">
      <h3 class="card-title" style="color: var(--text-main); margin-bottom: 0.75rem;">📝 Open Citizen Grievances & Service Requests (${openTickets.length})</h3>
      ${openTickets.length === 0 ? '<p style="color: var(--accent-emerald); font-size: var(--fs-2);">No open grievances pending. All citizen tickets resolved.</p>' : `
        <div class="table-container">
          <table class="data-table">
            <thead>
              <tr>
                <th>Ticket ID</th>
                <th>Category</th>
                <th>Description & Location</th>
                <th>Department</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${openTickets.map(t => `
                <tr>
                  <td><strong>${t.id}</strong></td>
                  <td>${t.category}</td>
                  <td>${t.title}<br/><span style="font-size: var(--fs-1); color: var(--text-muted);">📍 ${t.location}</span></td>
                  <td>${t.department}</td>
                  <td><span class="badge badge-open">${t.status}</span></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `}
    </div>

    <div style="margin-top: 2rem; text-align: center; font-size: var(--fs-1); color: var(--text-muted);">
      <p>Umred Model Smart Zone Command Center — Powered by Ultra-Low-Budget Open Civic Tech</p>
      <p style="margin-top: 0.25rem;">Municipal Council Presentation Document | Nagpur District, Maharashtra</p>
    </div>
  `;
}

function triggerPrintReport() {
  renderReportView();
  window.print();
}
