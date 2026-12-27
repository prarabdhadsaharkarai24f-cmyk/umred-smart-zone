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
  const alerts = appData.dailyAlerts || [];
  const unread = alerts.length;
  const sector = localStorage.getItem('umred_sector') || 'Balaji Town';
  const timing = (appData.serviceTimings || {})[sector] || {};
  area.innerHTML = `
    <div style="background:linear-gradient(90deg,#0ea5e9,#6366f1); color:#fff; padding:0.6rem 0.8rem; border-radius:8px; margin-bottom:0.75rem; font-size:0.85rem; display:flex; justify-content:space-between; align-items:center;">
      <span>🔔 ${unread} new alerts today</span>
      <button onclick="openNotifDrawer()" style="background:rgba(255,255,255,0.2); border:none; color:#fff; padding:0.25rem 0.6rem; border-radius:6px; cursor:pointer;">View</button>
    </div>
    <div style="display:grid; grid-template-columns:repeat(4,1fr); gap:0.5rem; margin-bottom:0.75rem;">
      <div class="card" style="padding:0.5rem; text-align:center;"><div style="font-size:0.7rem;">Water</div><strong>${timing.water||'—'}</strong></div>
      <div class="card" style="padding:0.5rem; text-align:center;"><div style="font-size:0.7rem;">Garbage</div><strong>${timing.garbage||'—'}</strong></div>
      <div class="card" style="padding:0.5rem; text-align:center;"><div style="font-size:0.7rem;">AQI</div><strong style="color:#f59e0b;">${appData.nodes.aqiBoard.aqi}</strong></div>
      <div class="card" style="padding:0.5rem; text-align:center;"><div style="font-size:0.7rem;">Office</div><strong>Open</strong></div>
    </div>
    <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.75rem;">
      <button class="citizen-card" onclick="citizenQuickAction('report')" style="padding:0.75rem;"><div class="citizen-icon">📝</div><div class="citizen-label">Report Issue</div></button>
      <button class="citizen-card" onclick="citizenQuickAction('track')" style="padding:0.75rem;"><div class="citizen-icon">🔍</div><div class="citizen-label">Track Ticket</div></button>
      <button class="citizen-card" onclick="citizenQuickAction('van')" style="padding:0.75rem;"><div class="citizen-icon">🚛</div><div class="citizen-label">Garbage Van</div></button>
      <button class="citizen-card" onclick="citizenQuickAction('aqi')" style="padding:0.75rem;"><div class="citizen-icon">🌬️</div><div class="citizen-label">Area AQI</div></button>
    </div>
    <div style="margin-top:0.75rem; display:flex; gap:0.5rem; flex-wrap:wrap;">
      <button class="btn btn-secondary btn-sm" onclick="openHelplineDrawer()">📞 Helplines</button>
      <button class="btn btn-secondary btn-sm" onclick="openServicesModal()">📄 Quick Services</button>
      <button class="btn btn-secondary btn-sm" onclick="openWhatsAppOptIn()">💬 Daily WhatsApp Alerts</button>
    </div>
    <div style="margin-top:1rem;">
      <h4 style="margin-bottom:0.5rem;">Sponsored</h4>
      ${(appData.ads||[]).filter(a=>a.active).map(a=>`
        <div class="card" style="margin-bottom:0.5rem; padding:0.75rem;">
          <strong>${a.sponsor}</strong> — ${a.title}<br/>
          <span style="font-size:0.85rem; color:var(--text-muted);">${a.offer} (${a.location})</span>
          <div style="margin-top:0.5rem; display:flex; gap:0.5rem;">
            <a class="btn btn-sm" href="tel:${a.call}">Call</a>
            <a class="btn btn-secondary btn-sm" href="https://wa.me/${a.whatsapp}">WhatsApp</a>
          </div>
        </div>`).join('')}
    </div>
  `;
  applyTranslations();
}

function openNotifDrawer() {
  const alerts = appData.dailyAlerts || [];
  const html = alerts.map(a => `<div style="padding:0.6rem; border-bottom:1px solid var(--card-border);"><strong>${a.title}</strong> <span style="font-size:0.7rem; color:var(--text-muted);">${a.priority}</span><br/><span style="font-size:0.85rem;">${a.message}</span><br/><a style="font-size:0.75rem;" href="https://wa.me/?text=${encodeURIComponent(a.message)}" target="_blank">Share on WhatsApp</a></div>`).join('');
  const div = document.createElement('div');
  div.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:9999;display:flex;align-items:flex-start;justify-content:center;padding-top:4rem;';
  div.innerHTML = `<div style="background:var(--card-bg);border:1px solid var(--card-border);border-radius:12px;max-width:420px;width:90%;max-height:70vh;overflow:auto;"><div style="padding:0.75rem;border-bottom:1px solid var(--card-border);display:flex;justify-content:space-between;"><strong>Notifications</strong><button onclick="this.closest('div').parentElement.remove()" style="background:none;border:none;color:var(--text-muted);cursor:pointer;">✕</button></div>${html}<div style="padding:0.75rem;"><button class="btn btn-secondary btn-sm" onclick="this.closest('div').parentElement.remove()">Mark all read</button></div></div>`;
  document.body.appendChild(div);
}

function openHelplineDrawer() {
  const list = (appData.helplines||[]).map(h => `<a href="tel:${h.phone}" style="display:block;padding:0.6rem;border-bottom:1px solid var(--card-border);text-decoration:none;color:var(--text-main);"><strong>${h.name}</strong><br/><span style="color:var(--accent-blue);">${h.phone}</span></a>`).join('');
  const div = document.createElement('div');
  div.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:9999;display:flex;align-items:center;justify-content:center;';
  div.innerHTML = `<div style="background:var(--card-bg);border:1px solid var(--card-border);border-radius:12px;max-width:420px;width:90%;"><div style="padding:0.75rem;border-bottom:1px solid var(--card-border);display:flex;justify-content:space-between;"><strong>Emergency & Civic Helplines</strong><button onclick="this.closest('div').parentElement.remove()" style="background:none;border:none;color:var(--text-muted);cursor:pointer;">✕</button></div>${list}</div>`;
  document.body.appendChild(div);
}

function openServicesModal() {
  const list = (appData.documentGuides||[]).map(g => `<div style="padding:0.6rem;border-bottom:1px solid var(--card-border);"><strong>${g.title}</strong><br/><span style="font-size:0.8rem;">Docs: ${g.docs.join(', ')}</span><br/><span style="font-size:0.8rem;">Fee: ${g.fee} | ${g.counter}</span></div>`).join('');
  const div = document.createElement('div');
  div.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:9999;display:flex;align-items:center;justify-content:center;';
  div.innerHTML = `<div style="background:var(--card-bg);border:1px solid var(--card-border);border-radius:12px;max-width:420px;width:90%;"><div style="padding:0.75rem;border-bottom:1px solid var(--card-border);display:flex;justify-content:space-between;"><strong>Quick Services & Document Checklist</strong><button onclick="this.closest('div').parentElement.remove()" style="background:none;border:none;color:var(--text-muted);cursor:pointer;">✕</button></div>${list}</div>`;
  document.body.appendChild(div);
}

function openWhatsAppOptIn() {
  const div = document.createElement('div');
  div.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:9999;display:flex;align-items:center;justify-content:center;';
  div.innerHTML = `<div style="background:var(--card-bg);border:1px solid var(--card-border);border-radius:12px;max-width:420px;width:90%;padding:1rem;"><h3>Get Daily Alerts on WhatsApp</h3><input id="wa-phone" class="form-input" placeholder="10-digit mobile" style="margin:0.5rem 0;"><div style="display:flex;gap:0.5rem;flex-wrap:wrap;margin-bottom:0.75rem;"><label><input type="checkbox" checked> Power Cuts</label><label><input type="checkbox" checked> Water Timings</label><label><input type="checkbox"> Office Hours</label><label><input type="checkbox"> Events</label></div><button class="btn" onclick="saveWaOptIn()" style="width:100%;">Subscribe</button><div id="wa-confirm" style="display:none;margin-top:0.5rem;color:var(--accent-emerald);">Subscribed for Daily Alerts ✅</div></div>`;
  document.body.appendChild(div);
}
function saveWaOptIn() {
  const phone = document.getElementById('wa-phone').value.trim();
  localStorage.setItem('umred_wa_optin', phone);
  const c = document.getElementById('wa-confirm');
  if (c) c.style.display = 'block';
  setTimeout(() => { const link = `https://wa.me/91${phone}?text=${encodeURIComponent('Subscribe me to Umred Daily Alerts')}`; window.open(link, '_blank'); }, 800);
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
