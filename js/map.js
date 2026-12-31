/* Map & Node Controls View v2.0 — Animated Digital Twin */

let currentSectorFilter = 'all';
let vanAnimationId = null;

function initMapView() {
  const pills = document.querySelectorAll('.sector-pill');
  pills.forEach(pill => {
    pill.addEventListener('click', () => {
      pills.forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      currentSectorFilter = pill.getAttribute('data-sector');
      renderMapView();
    });
  });
}

function renderMapView() {
  if (!_data()) return;
  const canvas = document.getElementById('node-grid-canvas');
  if (!canvas) return;
  canvas.innerHTML = '';

  const { streetlights, sensors, aqiBoard, garbageVans } = _data().nodes;

  // Filter streetlights
  let filteredLights = streetlights;
  if (currentSectorFilter !== 'all') filteredLights = streetlights.filter(s => s.sector === currentSectorFilter);

  filteredLights.forEach(sl => {
    const card = document.createElement('div');
    card.id = `node-card-${sl.id}`;
    card.className = `node-item-card ${sl.fault ? 'has-fault' : ''}`;
    let dotClass = 'dot-active';
    if (sl.fault) dotClass = 'dot-fault';
    else if (sl.status === 'warning') dotClass = 'dot-warning';
    else if (sl.status === 'inactive') dotClass = 'dot-inactive';

    card.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: flex-start;">
        <div>
          <span style="font-size: var(--fs-1); color: var(--text-muted); text-transform: uppercase;">Smart Streetlight</span>
          <h4 style="font-size: var(--fs-2); font-weight: 600;">${sl.id}: ${sl.name}</h4>
        </div>
        <span class="node-status-dot ${dotClass}" title="${sl.status}"></span>
      </div>
      <div style="font-size: var(--fs-1); color: var(--text-muted);">
        Sector: ${sl.sector}<br/>
        Brightness: <strong>${sl.brightness}%</strong> | Power: <strong>${sl.powerWatts}W</strong>
      </div>
      ${sl.fault ? `<div style="font-size: var(--fs-1); color: var(--accent-rose); font-weight: 600;">⚠️ Fault: ${sl.faultReason}</div>` : `<div style="font-size: var(--fs-1); color: var(--accent-emerald);">Energy Saved: ${sl.energySavedPct}%</div>`}
      <div style="display: flex; gap: 0.5rem; margin-top: auto; padding-top: 0.5rem;">
        <button class="btn btn-secondary btn-sm" onclick="toggleLightFault('${sl.id}')">${sl.fault ? 'Clear Fault' : 'Simulate Fault'}</button>
        <button class="btn btn-secondary btn-sm" onclick="cycleBrightness('${sl.id}')">Dimmer</button>
      </div>
    `;
    canvas.appendChild(card);
  });

  // Sensors
  let filteredSensors = sensors;
  if (currentSectorFilter !== 'all') filteredSensors = sensors.filter(s => s.sector === currentSectorFilter);
  filteredSensors.forEach(sens => {
    const card = document.createElement('div');
    card.id = `node-card-${sens.id}`;
    card.className = `node-item-card ${sens.status === 'warning' ? 'has-fault' : ''}`;
    let dotClass = sens.status === 'warning' ? 'dot-warning' : 'dot-active';
    card.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: flex-start;">
        <div>
          <span style="font-size: var(--fs-1); color: var(--text-muted); text-transform: uppercase;">${sens.type === 'water-tank' ? 'Water Tank Sensor' : 'Drain Level Sensor'}</span>
          <h4 style="font-size: var(--fs-2); font-weight: 600;">${sens.id}</h4>
        </div>
        <span class="node-status-dot ${dotClass}"></span>
      </div>
      <div style="font-size: var(--fs-1); color: var(--text-muted);">${sens.name}<br/>Level: <strong style="font-size: var(--fs-2); color: var(--text-main);">${sens.value} ${sens.unit}</strong></div>
      ${sens.alert ? `<div style="font-size: var(--fs-1); color: var(--accent-amber); font-weight: 600;">⚠️ ${sens.alert}</div>` : `<div style="font-size: var(--fs-1); color: var(--accent-emerald);">Status: Normal Operation</div>`}
      <div style="display: flex; gap: 0.5rem; margin-top: auto; padding-top: 0.5rem;">
        <button class="btn btn-secondary btn-sm" onclick="simulateSensorSpike('${sens.id}')">Test Spike</button>
      </div>
    `;
    canvas.appendChild(card);
  });

  // AQI Board
  if (currentSectorFilter === 'all' || currentSectorFilter === 'Nagpur Road / Bypass') {
    const aqiCard = document.createElement('div');
    aqiCard.id = `node-card-${aqiBoard.id}`;
    aqiCard.className = 'node-item-card';
    aqiCard.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: flex-start;">
        <div>
          <span style="font-size: var(--fs-1); color: var(--text-muted); text-transform: uppercase;">Public AQI LED Board</span>
          <h4 style="font-size: var(--fs-2); font-weight: 600;">${aqiBoard.id}</h4>
        </div>
        <span class="node-status-dot dot-active"></span>
      </div>
      <div style="font-size: var(--fs-1); color: var(--text-muted);">${aqiBoard.location}<br/>AQI Index: <strong style="font-size: var(--fs-3); color: var(--accent-amber);">${aqiBoard.aqi} (${aqiBoard.category})</strong></div>
      <div style="font-size: var(--fs-1); color: var(--text-muted);">PM2.5: ${aqiBoard.pm25} µg/m³ | Temp: ${aqiBoard.temperatureC}°C</div>
    `;
    canvas.appendChild(aqiCard);
  }

  // Garbage Vans
  garbageVans.forEach(van => {
    const card = document.createElement('div');
    card.id = `node-card-${van.id}`;
    card.className = 'node-item-card';
    card.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: flex-start;">
        <div>
          <span style="font-size: var(--fs-1); color: var(--text-muted); text-transform: uppercase;">Garbage EV Van GPS</span>
          <h4 style="font-size: var(--fs-2); font-weight: 600;">${van.vehicleNumber}</h4>
        </div>
        <span class="node-status-dot dot-active"></span>
      </div>
      <div style="font-size: var(--fs-1); color: var(--text-muted);">Driver: ${van.driverName}<br/>Route: ${van.route}<br/>Bin Load: <strong>${van.binLoadPct}% Full</strong></div>
      <div style="font-size: var(--fs-1); color: var(--accent-blue);">📍 ${van.location}</div>
    `;
    canvas.appendChild(card);
  });

  renderMapSummary();
  renderSvgPins();
  renderRiskStrip();
  startVanAnimation();
}

function renderSvgPins() {
  const pinsGroup = document.getElementById('svg-pins-group');
  const lightsGroup = document.getElementById('svg-lights-group');
  if (!pinsGroup || !_data()) return;
  pinsGroup.innerHTML = '';
  if (lightsGroup) lightsGroup.innerHTML = '';

  const pinCoords = {
    "SL-01": { x: 120, y: 100 }, "SL-02": { x: 200, y: 100 }, "SL-03": { x: 270, y: 100 },
    "SL-04": { x: 300, y: 70 }, "SL-05": { x: 300, y: 130 }, "SL-06": { x: 300, y: 180 },
    "SL-07": { x: 650, y: 80 }, "SL-08": { x: 650, y: 150 },
    "SENS-TANK-01": { x: 380, y: 190 }, "SENS-TANK-02": { x: 730, y: 190 },
    "SENS-DRAIN-01": { x: 450, y: 100 }, "SENS-DRAIN-02": { x: 400, y: 140 },
    "AQI-UMR-01": { x: 520, y: 100 },
  };

  const allNodes = [];
  _data().nodes.streetlights.forEach(s => allNodes.push({ ...s, type: 'light' }));
  _data().nodes.sensors.forEach(s => allNodes.push({ ...s, type: 'sensor' }));
  allNodes.push({ ..._data().nodes.aqiBoard, type: 'aqi' });

  allNodes.forEach(node => {
    const coords = pinCoords[node.id] || { x: 450, y: 120 };
    let color = '#10b981';
    if (node.fault || node.status === 'warning') color = '#f43f5e';
    else if (node.status === 'inactive') color = '#94a3b8';

    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.style.cursor = 'pointer';
    g.setAttribute('onclick', `focusNodeCard('${node.id}')`);

    const circleGlow = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    circleGlow.setAttribute('cx', coords.x); circleGlow.setAttribute('cy', coords.y);
    circleGlow.setAttribute('r', '10'); circleGlow.setAttribute('fill', color); circleGlow.setAttribute('opacity', '0.3');

    const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    circle.setAttribute('cx', coords.x); circle.setAttribute('cy', coords.y);
    circle.setAttribute('r', '6'); circle.setAttribute('fill', color);
    circle.setAttribute('stroke', '#ffffff'); circle.setAttribute('stroke-width', '1.5');

    // Streetlight glow halo
    if (node.type === 'light' && !node.fault) {
      const halo = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      const r = 8 + (node.brightness / 100) * 14;
      halo.setAttribute('cx', coords.x); halo.setAttribute('cy', coords.y);
      halo.setAttribute('r', r);
      halo.setAttribute('fill', 'rgba(250,204,21,0.15)');
      halo.setAttribute('stroke', 'rgba(250,204,21,0.4)');
      halo.setAttribute('stroke-width', '1');
      if (lightsGroup) lightsGroup.appendChild(halo);
    }

    // Fault pulse
    if (node.fault || node.status === 'warning') {
      const pulse = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      pulse.setAttribute('cx', coords.x); pulse.setAttribute('cy', coords.y);
      pulse.setAttribute('r', '6'); pulse.setAttribute('fill', 'none');
      pulse.setAttribute('stroke', color); pulse.setAttribute('stroke-width', '2');
      pulse.setAttribute('opacity', '0.8');
      pulse.innerHTML = `<animate attributeName="r" from="6" to="18" dur="1.5s" repeatCount="indefinite"/><animate attributeName="opacity" from="0.8" to="0" dur="1.5s" repeatCount="indefinite"/>`;
      g.appendChild(pulse);
    }

    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    text.setAttribute('x', coords.x); text.setAttribute('y', coords.y - 14);
    text.setAttribute('fill', '#f8fafc'); text.setAttribute('font-size', '12');
    text.setAttribute('font-weight', '600'); text.setAttribute('text-anchor', 'middle');
    text.textContent = node.id.replace('SENS-','').replace('AQI-','');

    g.appendChild(circleGlow); g.appendChild(circle); g.appendChild(text);
    pinsGroup.appendChild(g);
  });

  // Animate vans along road path
  renderVanPins();
}

function renderVanPins() {
  const vansGroup = document.getElementById('svg-vans-group');
  if (!vansGroup || !_data()) return;
  vansGroup.innerHTML = '';
  _data().nodes.garbageVans.forEach((van, idx) => {
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.style.cursor = 'pointer';
    g.setAttribute('onclick', `focusNodeCard('${van.id}')`);
    const x = idx === 0 ? 160 : 580;
    const y = 150;
    const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    rect.setAttribute('x', x-8); rect.setAttribute('y', y-6);
    rect.setAttribute('width', '16'); rect.setAttribute('height', '12'); rect.setAttribute('rx', '3');
    rect.setAttribute('fill', '#38bdf8'); rect.setAttribute('stroke', '#ffffff'); rect.setAttribute('stroke-width', '1');
    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    text.setAttribute('x', x); text.setAttribute('y', y-12);
    text.setAttribute('fill', '#38bdf8'); text.setAttribute('font-size', '12');
    text.setAttribute('font-weight', '600'); text.setAttribute('text-anchor', 'middle');
    text.textContent = van.vehicleNumber.split('-').pop();
    g.appendChild(rect); g.appendChild(text);
    vansGroup.appendChild(g);
  });
}

function startVanAnimation() {
  if (vanAnimationId) cancelAnimationFrame(vanAnimationId);
  let t = 0;
  function animate() {
    t += 0.002;
    const vansGroup = document.getElementById('svg-vans-group');
    if (vansGroup && vansGroup.children.length >= 2) {
      // Van 1 moves along Nagpur Road (x 50->850)
      const v1 = vansGroup.children[0];
      const x1 = 50 + ((Math.sin(t) + 1) / 2) * 800;
      v1.setAttribute('transform', `translate(${x1 - 160}, 0)`);
      // Van 2 moves along Balaji/Giradkar (x 300->650)
      const v2 = vansGroup.children[1];
      const x2 = 300 + ((Math.cos(t * 0.7) + 1) / 2) * 350;
      v2.setAttribute('transform', `translate(${x2 - 580}, 0)`);
    }
    vanAnimationId = requestAnimationFrame(animate);
  }
  animate();
}

function renderRiskStrip() {
  const strip = document.getElementById('risk-strip');
  if (!strip || !_data()) return;
  const risks = [];
  // Drain overflow risk
  const drainSensors = _data().nodes.sensors.filter(s => s.type === 'drain');
  drainSensors.forEach(d => {
    if (d.value > 80) risks.push({ icon: '🌊', text: `${d.name}: High overflow risk (${d.value}% capacity)`, level: 'high' });
  });
  // AQI advisory
  const aqi = _data().nodes.aqiBoard.aqi;
  if (aqi > 150) risks.push({ icon: '🌬️', text: `AQI ${aqi} — Dust advisory for Nagpur Road corridor`, level: 'medium' });
  else risks.push({ icon: '🌬️', text: `AQI ${aqi} — Air quality acceptable`, level: 'low' });
  // Energy peak dimming
  const faultyLights = _data().nodes.streetlights.filter(s => s.fault).length;
  if (faultyLights > 0) risks.push({ icon: '⚡', text: `${faultyLights} streetlight fault(s) — energy peak dimming recommended`, level: 'medium' });
  else risks.push({ icon: '⚡', text: 'LED dimming at 40% — optimal energy savings active', level: 'low' });
  // Water tank
  const lowTank = _data().nodes.sensors.find(s => s.type === 'water-tank' && s.value < 50);
  if (lowTank) risks.push({ icon: '💧', text: `${lowTank.name}: Low level (${lowTank.value}%) — refill scheduled`, level: 'high' });

  strip.innerHTML = risks.map(r => `
    <div class="risk-card risk-${r.level}">
      <span>${r.icon}</span>
      <span style="font-size:var(--fs-1);">${r.text}</span>
    </div>
  `).join('');
}

function renderMapSummary() {
  const summaryBox = document.getElementById('map-summary-stats');
  if (!summaryBox || !_data()) return;
  const totalLights = _data().nodes.streetlights.length;
  const activeFaults = _data().nodes.streetlights.filter(s => s.fault).length + _data().nodes.sensors.filter(s => s.status === 'warning').length;
  summaryBox.innerHTML = `
    <div style="display: flex; justify-content: space-between; align-items: center; font-size: var(--fs-2);"><span>Active Pilot Nodes:</span><strong>${totalLights} Streetlights, 4 Sensors, 2 Vans, 1 AQI Board</strong></div>
    <div style="display: flex; justify-content: space-between; align-items: center; font-size: var(--fs-2); margin-top: 0.5rem;"><span>Corridor Coverage:</span><strong style="color: var(--accent-emerald);">Nagpur Road & Balaji Town (~1 km²)</strong></div>
    <div style="display: flex; justify-content: space-between; align-items: center; font-size: var(--fs-2); margin-top: 0.5rem;"><span>Current Faults / Alerts:</span><strong style="color: ${activeFaults > 0 ? 'var(--accent-rose)' : 'var(--accent-emerald)'};">${activeFaults} Active</strong></div>
  `;
}

function focusNodeCard(id) {
  if (currentSectorFilter !== 'all') {
    currentSectorFilter = 'all';
    document.querySelectorAll('.sector-pill').forEach(p => p.classList.remove('active'));
    document.querySelector('.sector-pill[data-sector="all"]').classList.add('active');
    renderMapView();
  }
  const card = document.getElementById(`node-card-${id}`);
  if (card) {
    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    card.classList.add('highlight-flash');
    setTimeout(() => card.classList.remove('highlight-flash'), 1500);
  }
}

// Node Controls
async function toggleLightFault(id) {
  const sl = _data().nodes.streetlights.find(s => s.id === id);
  if (sl) {
    const targetFault = !sl.fault;
    try {
      if (window.UMRED_API && window.UMRED_API.isLive && window.UMRED_API.isLive()) {
        const asset = await window.UMRED_API.api('/api/assets');
        const row = asset.find(a => a.code === id);
        if (row && window.UMRED_API.api) {
          await window.UMRED_API.api(`/api/assets/${row.id}`, {
            method: 'PATCH',
            body: JSON.stringify({ status: targetFault ? 'fault' : 'active', health_pct: targetFault ? 60 : 95 }),
          });
          if (typeof window.refreshAssets === 'function') window.refreshAssets();
        }
      }
    } catch (e) { console.error('toggleLightFault failed', e); }
    sl.fault = targetFault;
    sl.status = targetFault ? 'warning' : 'active';
    sl.brightness = targetFault ? 0 : 80;
    sl.powerWatts = targetFault ? 0 : 120;
    sl.faultReason = targetFault ? 'Simulated Manual Override Fault' : null;
    recalculateFaults();
    saveData();
    renderMapView();
    updateHeaderMetrics();
    if (typeof renderRiskStrip === 'function') renderRiskStrip();
  }
}

async function cycleBrightness(id) {
  const sl = _data().nodes.streetlights.find(s => s.id === id);
  if (sl && !sl.fault) {
    let newBright;
    if (sl.brightness === 100) newBright = 50;
    else if (sl.brightness === 50) newBright = 20;
    else newBright = 100;
    const watts = Math.round(150 * (newBright / 100));
    try {
      if (window.UMRED_API && window.UMRED_API.isLive && window.UMRED_API.isLive()) {
        const asset = await window.UMRED_API.api('/api/assets');
        const row = asset.find(a => a.code === id);
        if (row && window.UMRED_API.api) {
          await window.UMRED_API.api(`/api/assets/${row.id}`, { method: 'PATCH', body: JSON.stringify({ power_kw: watts / 1000, status: 'active' }) });
          if (typeof window.refreshAssets === 'function') window.refreshAssets();
        }
      }
    } catch (e) { console.error('cycleBrightness failed', e); }
    sl.brightness = newBright;
    sl.powerWatts = watts;
    saveData();
    renderMapView();
  }
}

async function simulateSensorSpike(id) {
  const sens = _data().nodes.sensors.find(s => s.id === id);
  if (sens) {
    const spike = sens.value > 90;
    try {
      if (window.UMRED_API && window.UMRED_API.isLive && window.UMRED_API.isLive()) {
        const asset = await window.UMRED_API.api('/api/assets');
        const row = asset.find(a => a.code === id);
        if (row && window.UMRED_API.api) {
          await window.UMRED_API.api(`/api/assets/${row.id}`, { method: 'PATCH', body: JSON.stringify({ status: spike ? 'normal' : 'warning', health_pct: spike ? 95 : 70 }) });
          if (typeof window.refreshAssets === 'function') window.refreshAssets();
        }
      }
    } catch (e) { console.error('simulateSensorSpike failed', e); }
    if (spike) { sens.value = 45; sens.status = 'normal'; sens.alert = null; }
    else { sens.value = 95.5; sens.status = 'warning'; sens.alert = 'Simulated Over-Capacity Alert Triggered!'; }
    recalculateFaults();
    saveData();
    renderMapView();
    updateHeaderMetrics();
    if (typeof renderRiskStrip === 'function') renderRiskStrip();
  }
}

function recalculateFaults() {
  const slFaults = _data().nodes.streetlights.filter(s => s.fault).length;
  const sensFaults = _data().nodes.sensors.filter(s => s.status === 'warning').length;
  _data().metrics.activeFaults = slFaults + sensFaults;
}

// ---------- Shared data accessor ----------
// _data() lives in js/app.js (loaded after map.js), so map.js must look it up lazily.
function getUMRED_DATA() {
  try {
    if (typeof appData !== 'undefined' && appData) return appData;
  } catch (e) {}
  // Fallback to store data if available
  try {
    const s = window.Store;
    if (s && s.state && s.state.tickets) return { tickets: s.state.tickets, metrics: s.state.energyStats, nodes: { aqiBoard: s.state.aqiZones && s.state.aqiZones[0], garbageVans: s.state.vans, sensors: s.state.sensors, streetlights: [] } };
  } catch (e) {}
  return null;
}
const _data = () => getUMRED_DATA();

// LED Board Modal
function openLedBoardModal() {
  const modal = document.getElementById('led-modal');
  if (modal) {
    modal.style.display = 'flex';
    updateLedBoard();
  }
}
function closeLedModal(e) {
  if (e) {
    // Ignore clicks inside the modal card; only close on backdrop tap
    if (e.target && e.target.id !== 'led-modal') return;
  }
  const modal = document.getElementById('led-modal');
  if (modal) modal.style.display = 'none';
}
function updateLedBoard() {
  const data = getUMRED_DATA();
  if (!data || !data.nodes || !data.nodes.aqiBoard) return;
  const a = data.nodes.aqiBoard;
  const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  set('led-aqi-val', a.aqi);
  set('led-aqi-cat', String(a.category || '').toUpperCase());
  set('led-temp', a.temperatureC + '°C');
  set('led-humidity', a.humidityPct + '%');
  set('led-van-eta', 'Van 101 — ' + (Math.floor(Math.random()*12)+3) + ' min');
  const now = new Date();
  set('led-time', now.toLocaleTimeString('en-IN', {hour:'2-digit', minute:'2-digit'}));
}
setInterval(updateLedBoard, 30000);
