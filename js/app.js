/* Umred Smart Zone - Main Controller & State Management */

let appData = null;

// Load Data (LocalStorage override or pilot-seed.json)
async function loadData() {
  const local = localStorage.getItem('umred_smart_zone_data');
  if (local) {
    try {
      appData = JSON.parse(local);
      console.log('Loaded state from LocalStorage.');
      return;
    } catch (e) {
      console.error('Failed to parse localStorage data', e);
    }
  }

  try {
    const response = await fetch('data/pilot-seed.json');
    appData = await response.json();
    saveData();
    console.log('Loaded initial pilot seed data.');
  } catch (err) {
    console.error('Failed to load pilot seed data:', err);
    alert('Error loading pilot data. Please run via a local static server (e.g. python -m http.server).');
  }
}

function saveData() {
  if (appData) {
    localStorage.setItem('umred_smart_zone_data', JSON.stringify(appData));
  }
}

function resetDemoData() {
  if (confirm('Reset all demo data and tickets back to the original Umred Pilot seed state?')) {
    localStorage.removeItem('umred_smart_zone_data');
    location.reload();
  }
}

// Tab Switching
function initTabs() {
  const tabs = document.querySelectorAll('.tab-btn');
  tabs.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetView = btn.getAttribute('data-view');

      tabs.forEach(t => t.classList.remove('active'));
      btn.classList.add('active');

      document.querySelectorAll('.view-section').forEach(sec => {
        sec.classList.remove('active');
      });

      const activeSec = document.getElementById(`${targetView}-view`);
      if (activeSec) {
        activeSec.classList.add('active');
        renderCurrentView(targetView);
      }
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

// Initialization on DOM load
document.addEventListener('DOMContentLoaded', async () => {
  await loadData();
  initTabs();
  updateHeaderMetrics();

  // Initialize all view submodules
  initMapView();
  initPortalView();
  initAnalyticsView();
  initReportView();

  // Initial render for default active tab (Map)
  renderMapView();
});
