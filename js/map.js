/* Map & Node Controls View */

let currentSectorFilter = 'all';

function initMapView() {
  // Sector filter buttons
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
  if (!appData) return;

  const canvas = document.getElementById('node-grid-canvas');
  if (!canvas) return;

  canvas.innerHTML = '';

  const { streetlights, sensors, aqiBoard, garbageVans } = appData.nodes;

  // Filter streetlights
  let filteredLights = streetlights;
  if (currentSectorFilter !== 'all') {
    filteredLights = streetlights.filter(s => s.sector === currentSectorFilter);
  }

  // Render Streetlights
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
          <span style="font-size: 0.7rem; color: var(--text-muted); text-transform: uppercase;">Smart Streetlight</span>
          <h4 style="font-size: 0.95rem; font-weight: 600;">${sl.id}: ${sl.name}</h4>
        </div>
        <span class="node-status-dot ${dotClass}" title="${sl.status}"></span>
      </div>
      <div style="font-size: 0.8rem; color: var(--text-muted);">
        Sector: ${sl.sector}<br/>
        Brightness: <strong>${sl.brightness}%</strong> | Power: <strong>${sl.powerWatts}W</strong>
      </div>
      ${sl.fault ? `<div style="font-size: 0.75rem; color: var(--accent-rose); font-weight: 600;">⚠️ Fault: ${sl.faultReason}</div>` : `<div style="font-size: 0.75rem; color: var(--accent-emerald);">Energy Saved: ${sl.energySavedPct}%</div>`}
      <div style="display: flex; gap: 0.5rem; margin-top: auto; padding-top: 0.5rem;">
        <button class="btn btn-secondary btn-sm" onclick="toggleLightFault('${sl.id}')">
          ${sl.fault ? 'Clear Fault' : 'Simulate Fault'}
        </button>
        <button class="btn btn-secondary btn-sm" onclick="cycleBrightness('${sl.id}')">
          Dimmer
        </button>
      </div>
    `;
    canvas.appendChild(card);
  });

  // Render Sensors (Water tanks & Drains)
  let filteredSensors = sensors;
  if (currentSectorFilter !== 'all') {
    filteredSensors = sensors.filter(s => s.sector === currentSectorFilter);
  }

  filteredSensors.forEach(sens => {
    const card = document.createElement('div');
    card.id = `node-card-${sens.id}`;
    card.className = `node-item-card ${sens.status === 'warning' ? 'has-fault' : ''}`;
    let dotClass = sens.status === 'warning' ? 'dot-warning' : 'dot-active';

    card.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: flex-start;">
        <div>
          <span style="font-size: 0.7rem; color: var(--text-muted); text-transform: uppercase;">${sens.type === 'water-tank' ? 'Water Tank Sensor' : 'Drain Level Sensor'}</span>
          <h4 style="font-size: 0.95rem; font-weight: 600;">${sens.id}</h4>
        </div>
        <span class="node-status-dot ${dotClass}"></span>
      </div>
      <div style="font-size: 0.8rem; color: var(--text-muted);">
        ${sens.name}<br/>
        Level: <strong style="font-size: 1rem; color: var(--text-main);">${sens.value} ${sens.unit}</strong>
      </div>
      ${sens.alert ? `<div style="font-size: 0.75rem; color: var(--accent-amber); font-weight: 600;">⚠️ ${sens.alert}</div>` : `<div style="font-size: 0.75rem; color: var(--accent-emerald);">Status: Normal Operation</div>`}
      <div style="display: flex; gap: 0.5rem; margin-top: auto; padding-top: 0.5rem;">
        <button class="btn btn-secondary btn-sm" onclick="simulateSensorSpike('${sens.id}')">
          Test Spike
        </button>
      </div>
    `;
    canvas.appendChild(card);
  });

  // Render AQI Board
  if (currentSectorFilter === 'all' || currentSectorFilter === 'Nagpur Road / Bypass') {
    const aqiCard = document.createElement('div');
    aqiCard.id = `node-card-${aqiBoard.id}`;
    aqiCard.className = 'node-item-card';
    aqiCard.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: flex-start;">
        <div>
          <span style="font-size: 0.7rem; color: var(--text-muted); text-transform: uppercase;">Public AQI LED Board</span>
          <h4 style="font-size: 0.95rem; font-weight: 600;">${aqiBoard.id}</h4>
        </div>
        <span class="node-status-dot dot-active"></span>
      </div>
      <div style="font-size: 0.8rem; color: var(--text-muted);">
        ${aqiBoard.location}<br/>
        AQI Index: <strong style="font-size: 1.25rem; color: var(--accent-amber);">${aqiBoard.aqi} (${aqiBoard.category})</strong>
      </div>
      <div style="font-size: 0.75rem; color: var(--text-muted);">
        PM2.5: ${aqiBoard.pm25} µg/m³ | Temp: ${aqiBoard.temperatureC}°C
      </div>
    `;
    canvas.appendChild(aqiCard);
  }

  // Render Garbage Vans
  garbageVans.forEach(van => {
    const card = document.createElement('div');
    card.id = `node-card-${van.id}`;
    card.className = 'node-item-card';
    card.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: flex-start;">
        <div>
          <span style="font-size: 0.7rem; color: var(--text-muted); text-transform: uppercase;">Garbage EV Van GPS</span>
          <h4 style="font-size: 0.95rem; font-weight: 600;">${van.vehicleNumber}</h4>
        </div>
        <span class="node-status-dot dot-active"></span>
      </div>
      <div style="font-size: 0.8rem; color: var(--text-muted);">
        Driver: ${van.driverName}<br/>
        Route: ${van.route}<br/>
        Bin Load: <strong>${van.binLoadPct}% Full</strong>
      </div>
      <div style="font-size: 0.75rem; color: var(--accent-blue);">
        📍 ${van.location}
      </div>
    `;
    canvas.appendChild(card);
  });

  renderMapSummary();
  renderSvgPins();
}

function renderSvgPins() {
  const pinsGroup = document.getElementById('svg-pins-group');
  if (!pinsGroup || !appData) return;

  pinsGroup.innerHTML = '';

  // Coordinates mapping for SVG corridor schematic (width 900, height 240)
  // Streetlights along Nagpur Road (Y=120) and Balaji Town (X=300), Giradkar Layout (X=650)
  const pinCoords = {
    "SL-01": { x: 120, y: 100, label: "SL-01" },
    "SL-02": { x: 200, y: 100, label: "SL-02" },
    "SL-03": { x: 270, y: 100, label: "SL-03" },
    "SL-04": { x: 300, y: 70, label: "SL-04" },
    "SL-05": { x: 300, y: 130, label: "SL-05" },
    "SL-06": { x: 300, y: 180, label: "SL-06" },
    "SL-07": { x: 650, y: 80, label: "SL-07" },
    "SL-08": { x: 650, y: 150, label: "SL-08" },
    "SENS-TANK-01": { x: 380, y: 190, label: "Tank-01" },
    "SENS-TANK-02": { x: 730, y: 190, label: "Tank-02" },
    "SENS-DRAIN-01": { x: 450, y: 100, label: "Drain-01" },
    "SENS-DRAIN-02": { x: 400, y: 140, label: "Silt-02" },
    "AQI-UMR-01": { x: 520, y: 100, label: "AQI-01" },
    "VAN-101": { x: 160, y: 150, label: "Van-101" },
    "VAN-102": { x: 580, y: 150, label: "Van-102" }
  };

  // Combine all nodes
  const allNodes = [];
  appData.nodes.streetlights.forEach(s => allNodes.push({ ...s, type: 'light' }));
  appData.nodes.sensors.forEach(s => allNodes.push({ ...s, type: 'sensor' }));
  allNodes.push({ ...appData.nodes.aqiBoard, type: 'aqi' });
  appData.nodes.garbageVans.forEach(v => allNodes.push({ ...v, type: 'van' }));

  allNodes.forEach(node => {
    const coords = pinCoords[node.id] || { x: 450, y: 120, label: node.id };

    let color = '#10b981'; // Green
    if (node.fault || node.status === 'warning') {
      color = '#f43f5e'; // Red
    } else if (node.status === 'inactive') {
      color = '#94a3b8'; // Muted
    }

    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.style.cursor = 'pointer';
    g.setAttribute('onclick', `focusNodeCard('${node.id}')`);

    // Outer glow ring
    const circleGlow = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    circleGlow.setAttribute('cx', coords.x);
    circleGlow.setAttribute('cy', coords.y);
    circleGlow.setAttribute('r', '10');
    circleGlow.setAttribute('fill', color);
    circleGlow.setAttribute('opacity', '0.3');

    // Inner solid pin circle
    const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    circle.setAttribute('cx', coords.x);
    circle.setAttribute('cy', coords.y);
    circle.setAttribute('r', '6');
    circle.setAttribute('fill', color);
    circle.setAttribute('stroke', '#ffffff');
    circle.setAttribute('stroke-width', '1.5');

    // Label tag
    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    text.setAttribute('x', coords.x);
    text.setAttribute('y', coords.y - 14);
    text.setAttribute('fill', '#f8fafc');
    text.setAttribute('font-size', '9');
    text.setAttribute('font-weight', '600');
    text.setAttribute('text-anchor', 'middle');
    text.textContent = coords.label;

    g.appendChild(circleGlow);
    g.appendChild(circle);
    g.appendChild(text);
    pinsGroup.appendChild(g);
  });
}

function focusNodeCard(id) {
  // If sector filter is active, reset it to 'all' so the node card is guaranteed visible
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
    setTimeout(() => {
      card.classList.remove('highlight-flash');
    }, 1500);
  }
}

function renderMapSummary() {
  const summaryBox = document.getElementById('map-summary-stats');
  if (!summaryBox || !appData) return;

  const totalLights = appData.nodes.streetlights.length;
  const activeFaults = appData.nodes.streetlights.filter(s => s.fault).length +
                       appData.nodes.sensors.filter(s => s.status === 'warning').length;

  summaryBox.innerHTML = `
    <div style="display: flex; justify-content: space-between; align-items: center; font-size: 0.875rem;">
      <span>Active Pilot Nodes:</span>
      <strong>${totalLights} Streetlights, 4 Sensors, 2 Vans, 1 AQI Board</strong>
    </div>
    <div style="display: flex; justify-content: space-between; align-items: center; font-size: 0.875rem; margin-top: 0.5rem;">
      <span>Corridor Coverage:</span>
      <strong style="color: var(--accent-emerald);">Nagpur Road & Balaji Town (~1 km²)</strong>
    </div>
    <div style="display: flex; justify-content: space-between; align-items: center; font-size: 0.875rem; margin-top: 0.5rem;">
      <span>Current Faults / Alerts:</span>
      <strong style="color: ${activeFaults > 0 ? 'var(--accent-rose)' : 'var(--accent-emerald)'};">${activeFaults} Active</strong>
    </div>
  `;
}

// Node Control Interactive Actions
function toggleLightFault(id) {
  const sl = appData.nodes.streetlights.find(s => s.id === id);
  if (sl) {
    sl.fault = !sl.fault;
    sl.status = sl.fault ? 'warning' : 'active';
    sl.brightness = sl.fault ? 0 : 80;
    sl.powerWatts = sl.fault ? 0 : 120;
    sl.faultReason = sl.fault ? 'Simulated Manual Override Fault' : null;

    recalculateFaults();
    saveData();
    renderMapView();
    updateHeaderMetrics();
  }
}

function cycleBrightness(id) {
  const sl = appData.nodes.streetlights.find(s => s.id === id);
  if (sl && !sl.fault) {
    if (sl.brightness === 100) sl.brightness = 50;
    else if (sl.brightness === 50) sl.brightness = 20;
    else sl.brightness = 100;
    sl.powerWatts = Math.round(150 * (sl.brightness / 100));
    saveData();
    renderMapView();
  }
}

function simulateSensorSpike(id) {
  const sens = appData.nodes.sensors.find(s => s.id === id);
  if (sens) {
    if (sens.value > 90) {
      sens.value = 45;
      sens.status = 'normal';
      sens.alert = null;
    } else {
      sens.value = 95.5;
      sens.status = 'warning';
      sens.alert = 'Simulated Over-Capacity Alert Triggered!';
    }
    recalculateFaults();
    saveData();
    renderMapView();
    updateHeaderMetrics();
  }
}

function recalculateFaults() {
  const slFaults = appData.nodes.streetlights.filter(s => s.fault).length;
  const sensFaults = appData.nodes.sensors.filter(s => s.status === 'warning').length;
  appData.metrics.activeFaults = slFaults + sensFaults;
}
