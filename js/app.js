/* Umred Smart Zone v2.0 - Main Controller & State Management */

let appData = null;
let currentMode = localStorage.getItem('umred_mode') || 'command';

// Load Data
async function loadData() {
  const local = localStorage.getItem('umred_smart_zone_data');
  if (local) {
    try {
      appData = JSON.parse(local);
      return;
    } catch (e) { console.error(e); }
  }
  try {
    const response = await fetch('data/pilot-seed.json');
    appData = await response.json();
    saveData();
  } catch (err) {
    console.error('Failed to load pilot seed data:', err);
  }
}

function saveData() {
  if (appData) localStorage.setItem('umred_smart_zone_data', JSON.stringify(appData));
}

function resetDemoData() {
  if (confirm('Reset all demo data back to seed state?')) {
    localStorage.removeItem('umred_smart_zone_data');
    location.reload();
  }
}

// Mode Toggle
function setAppMode(mode) {
  currentMode = mode;
  localStorage.setItem('umred_mode', mode);
  document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
  document.querySelector(`.mode-btn[data-mode="${mode}"]`).classList.add('active');

  const citizenEl = document.getElementById('citizen-mode');
  const commandEl = document.getElementById('command-mode');
  const tabs = document.getElementById('command-tabs');

  if (mode === 'citizen') {
    citizenEl.style.display = 'block';
    commandEl.style.display = 'none';
    tabs.style.display = 'none';
    renderCitizenMode();
  } else {
    citizenEl.style.display = 'none';
    commandEl.style.display = 'block';
    tabs.style.display = 'flex';
    const activeTab = document.querySelector('.tab-btn.active');
    if (activeTab) renderCurrentView(activeTab.getAttribute('data-view'));
  }
}

function renderCitizenMode() {
  const area = document.getElementById('citizen-action-area');
  if (!area) return;

  // Ticker bar
  const ticker = appData.notices.map(n => n.title).join(' | ');

  area.innerHTML = `
    <div style="background:var(--card-bg); padding:0.5rem; margin-bottom:1rem; border:1px solid var(--accent-blue); color:var(--text-main); font-size:0.85rem; overflow:hidden;">
      <div style="white-space:nowrap; animation:ticker 20s linear infinite;">📢 ${ticker}</div>
    </div>
    <div style="display:grid; grid-template-columns:1fr 1fr; gap:1rem;">
      <div class="card"><h3>Nagar Parishad Notices</h3>${appData.notices.map(n => `<p style="font-size:0.85rem;"><strong>${n.tag}</strong>: ${n.title}</p>`).join('')}</div>
      <div class="card"><h3>Upcoming Events</h3>${appData.events.map(e => `<p style="font-size:0.85rem;">${e.title} @ ${e.time}</p>`).join('')}</div>
      <div class="card"><h3>Umred Projects</h3>${appData.projects.map(p => `<p style="font-size:0.85rem;">${p.title} (${p.pct}%)</p>`).join('')}</div>
      <div class="card"><h3>Sponsored</h3>${appData.ads.map(a => `<p style="font-size:0.85rem;"><strong>${a.sponsor}</strong>: ${a.offer}</p>`).join('')}</div>
    </div>
  `;
  applyTranslations();
}

function citizenQuickAction(action) {
  const area = document.getElementById('citizen-action-area');
  if (!area) return;
  if (action === 'report') {
    area.innerHTML = `<p style="color:var(--text-muted); font-size:0.9rem;">Switch to <strong>Command Center → Citizen Portal</strong> tab to submit a detailed report with voice, photo, and instant auto-triage.</p>`;
  } else if (action === 'track') {
    const tickets = appData.tickets.slice(0, 5);
    area.innerHTML = `<h4 style="margin-bottom:0.75rem;">Recent Tickets</h4>` + tickets.map(t =>
      `<div style="padding:0.5rem; border-bottom:1px solid var(--card-border); font-size:0.85rem;"><strong>${t.id}</strong> — ${t.title} <span class="badge ${t.status==='Resolved'?'badge-resolved':t.status==='In Progress'?'badge-progress':'badge-open'}">${t.status}</span></div>`
    ).join('');
  } else if (action === 'van') {
    const vans = appData.nodes.garbageVans;
    area.innerHTML = `<h4 style="margin-bottom:0.75rem;">🚛 Live Garbage Van ETA</h4>` + vans.map(v =>
      `<div style="padding:0.5rem; border-bottom:1px solid var(--card-border); font-size:0.85rem;"><strong>${v.vehicleNumber}</strong> — ${v.driverName}<br/>📍 ${v.location} | Bin: ${v.binLoadPct}% | ETA: ~${Math.floor(Math.random()*12)+3} min</div>`
    ).join('');
  } else if (action === 'aqi') {
    const a = appData.nodes.aqiBoard;
    area.innerHTML = `<h4 style="margin-bottom:0.75rem;">🌬️ Area Air Quality</h4><div style="font-size:2rem; font-weight:700; color:var(--accent-amber);">${a.aqi}</div><div style="color:var(--text-muted);">${a.category} — ${a.location}</div><div style="font-size:0.85rem; margin-top:0.5rem;">PM2.5: ${a.pm25} µg/m³ | Temp: ${a.temperatureC}°C | Humidity: ${a.humidityPct}%</div>`;
  }
  applyTranslations();
}

// Tab Switching
function initTabs() {
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach(t => t.classList.remove('active'));
      btn.classList.add('active');
      document.querySelectorAll('#command-mode .view-section').forEach(sec => sec.classList.remove('active'));
      const activeSec = document.getElementById(`${btn.getAttribute('data-view')}-view`);
      if (activeSec) { activeSec.classList.add('active'); renderCurrentView(btn.getAttribute('data-view')); }
    });
  });
}

function renderCurrentView(viewName) {
  if (viewName === 'map') renderMapView();
  if (viewName === 'portal') renderPortalView();
  if (viewName === 'analytics') renderAnalyticsView();
  if (viewName === 'report') renderReportView();
}

function updateHeaderMetrics() {
  if (!appData) return;
  document.getElementById('header-health').textContent = `${appData.metrics.zoneHealthScore}%`;
  document.getElementById('header-faults').textContent = appData.metrics.activeFaults;
  document.getElementById('header-energy').textContent = `${appData.metrics.energySavedTodayKwh} kWh`;
}

// Kiosk Mode
let kioskInterval = null;
function toggleKioskMode() {
  document.body.classList.toggle('kiosk-mode');
  if (document.body.classList.contains('kiosk-mode')) {
    kioskInterval = setInterval(() => {
      const tabs = ['map','analytics'];
      const current = document.querySelector('.tab-btn.active')?.getAttribute('data-view') || 'map';
      const next = tabs[(tabs.indexOf(current)+1) % tabs.length];
      document.querySelector(`.tab-btn[data-view="${next}"]`)?.click();
    }, 8000);
  } else {
    clearInterval(kioskInterval);
  }
}

// Init
document.addEventListener('DOMContentLoaded', async () => {
  await loadData();
  initTabs();
  updateHeaderMetrics();
  initMapView();
  initPortalView();
  initAnalyticsView();
  initReportView();
  setAppMode(currentMode);
  if (currentMode === 'command') renderMapView();
  // Apply saved language
  const savedLang = localStorage.getItem('umred_lang') || 'en';
  if (typeof setLanguage === 'function') setLanguage(savedLang);
});
