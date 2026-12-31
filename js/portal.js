/* Citizen WhatsApp-Style Complaint Portal v2.0 — Voice, Photo, Auto-Triage, QR, WhatsApp */

let selectedCategory = 'Streetlight';
let photoDataUrl = null;

function initPortalView() {
  document.querySelectorAll('.cat-pill').forEach(pill => {
    pill.addEventListener('click', () => {
      document.querySelectorAll('.cat-pill').forEach(p => p.classList.remove('selected'));
      pill.classList.add('selected');
      selectedCategory = pill.getAttribute('data-cat');
      document.getElementById('complaint-category').value = selectedCategory;
      updateAutoTriage();
    });
  });

  const desc = document.getElementById('complaint-description');
  if (desc) desc.addEventListener('input', updateAutoTriage);

  const form = document.getElementById('citizen-complaint-form');
  if (form) form.addEventListener('submit', (e) => { e.preventDefault(); submitCitizenTicket(); });
}

function renderPortalView() { renderTicketsList(); }

function updateAutoTriage() {
  const desc = (document.getElementById('complaint-description')?.value || '').toLowerCase();
  const cat = selectedCategory;
  const triageBox = document.getElementById('autotriage-preview');
  if (!triageBox) return;

  let dept = 'Electrical';
  let severity = 'Normal';
  let sla = '48h SLA';

  if (cat === 'Drainage') { dept = 'Water/Drainage'; severity = 'High'; sla = '12h SLA'; }
  else if (cat === 'Garbage') { dept = 'Sanitation'; severity = 'Normal'; sla = '24h SLA'; }
  else if (cat === 'Water Supply') { dept = 'Water/Drainage'; severity = 'Critical'; sla = '6h SLA'; }
  else if (cat === 'Road Patch') { dept = 'Roads & Civil'; severity = 'Normal'; sla = '72h SLA'; }

  // Keyword overrides
  if (desc.includes('overflow') || desc.includes('flood') || desc.includes('emergency')) { severity = 'Critical'; sla = '4h SLA'; }
  if (desc.includes('broken') || desc.includes('danger') || desc.includes('accident')) { severity = 'High'; }

  document.getElementById('triage-dept').textContent = dept;
  document.getElementById('triage-severity').textContent = severity;
  document.getElementById('triage-sla').textContent = sla;
  triageBox.style.display = 'block';
}

// Voice Input
function startVoiceInput() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const statusEl = document.getElementById('voice-status');
  if (!SpeechRecognition) {
    statusEl.style.display = 'block';
    statusEl.textContent = '⚠️ Voice input not supported in this browser. Please type your issue.';
    statusEl.style.color = 'var(--accent-rose)';
    return;
  }
  const recognition = new SpeechRecognition();
  recognition.lang = 'en-IN';
  recognition.interimResults = false;
  statusEl.style.display = 'block';
  statusEl.textContent = '🎤 Listening... speak now';
  statusEl.style.color = 'var(--accent-blue)';
  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript;
    const desc = document.getElementById('complaint-description');
    desc.value = (desc.value ? desc.value + ' ' : '') + transcript;
    statusEl.textContent = '✅ Voice captured successfully';
    statusEl.style.color = 'var(--accent-emerald)';
    updateAutoTriage();
  };
  recognition.onerror = () => {
    statusEl.textContent = '⚠️ Voice recognition error. Please type manually.';
    statusEl.style.color = 'var(--accent-rose)';
  };
  recognition.onend = () => {};
  recognition.start();
}

// Photo Attachment
function previewPhoto(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const maxW = 400;
      const scale = Math.min(1, maxW / img.width);
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      photoDataUrl = canvas.toDataURL('image/jpeg', 0.7);
      document.getElementById('photo-preview-img').src = photoDataUrl;
      document.getElementById('photo-preview').style.display = 'block';
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

function clearPhoto() {
  photoDataUrl = null;
  document.getElementById('complaint-photo').value = '';
  document.getElementById('photo-preview').style.display = 'none';
}

async function submitCitizenTicket() {
  const category = document.getElementById('complaint-category').value || selectedCategory;
  const location = document.getElementById('complaint-location').value;
  const title = document.getElementById('complaint-description').value;
  const citizenName = document.getElementById('citizen-name').value;
  const phone = document.getElementById('citizen-phone').value;

  if (!title || !location || !citizenName || !phone) {
    alert('Please fill in all required fields.');
    return;
  }

  let department = 'Electrical';
  if (category === 'Drainage') department = 'Water/Drainage';
  else if (category === 'Garbage') department = 'Sanitation';
  else if (category === 'Road Patch') department = 'Roads & Civil';
  if (category === 'Water Supply') department = 'Water/Drainage';

  let severity = 'Normal';
  let sla = '48h';
  const t = title.toLowerCase();
  if (category === 'Water Supply' || t.includes('overflow') || t.includes('emergency')) { severity = 'Critical'; sla = '4-6h'; }
  else if (category === 'Drainage' || t.includes('broken')) { severity = 'High'; sla = '12h'; }
  else if (category === 'Garbage') { severity = 'Normal'; sla = '24h'; }

  // Submit to the real backend
  try {
    const fd = new FormData();
    fd.append('category', category);
    fd.append('sector', location);
    fd.append('description', title);
    fd.append('reporter_name', `${citizenName} (${phone})`);
    fd.append('priority', severity);
    const fileInput = document.getElementById('complaint-photo');
    if (fileInput && fileInput.files && fileInput.files[0]) fd.append('photo', fileInput.files[0]);
    if (window.UMRED_API) {
      const saved = await window.UMRED_API.api('/api/tickets', { method: 'POST', body: fd });
      if (saved && typeof window.refreshTickets === 'function') window.refreshTickets();
      renderTicketsList();
      // Reset form
      document.getElementById('citizen-complaint-form').reset();
      document.getElementById('complaint-category').value = 'Streetlight';
      selectedCategory = 'Streetlight';
      document.querySelectorAll('.cat-pill').forEach(p => p.classList.remove('selected'));
      document.querySelector('.cat-pill[data-cat="Streetlight"]').classList.add('selected');
      clearPhoto();
      document.getElementById('autotriage-preview').style.display = 'none';
      showTicketConfirmation(saved);
      if (typeof awardPoints === 'function') awardPoints(10, 'First Reporter');
      return;
    }
  } catch (err) {
    console.error('Ticket submission failed:', err);
    alert('Could not submit ticket to the server: ' + (err.message || 'offline'));
    return;
  }

  // Offline fallback: persist locally (demo mode)
  const newTicket = {
    id: 'UMR-2026-' + String(Math.floor(1000 + Math.random() * 9000)),
    category, department, title, location, citizenName, phone,
    status: 'Open', priority: severity, slaWindow: sla,
    date: new Date().toISOString(),
    notes: 'Auto-routed via Citizen Web Portal.',
    photo: photoDataUrl
  };
  if (window.Store) { window.Store.addTicket(newTicket); }
  else { appData.tickets.unshift(newTicket); saveData(); }
  if (typeof awardPoints === 'function') awardPoints(10, 'First Reporter');

  document.getElementById('citizen-complaint-form').reset();
  document.getElementById('complaint-category').value = 'Streetlight';
  selectedCategory = 'Streetlight';
  document.querySelectorAll('.cat-pill').forEach(p => p.classList.remove('selected'));
  document.querySelector('.cat-pill[data-cat="Streetlight"]').classList.add('selected');
  clearPhoto();
  document.getElementById('autotriage-preview').style.display = 'none';
  showTicketConfirmation(newTicket);
  renderTicketsList();
}

function showTicketConfirmation(ticket) {
  const modal = document.getElementById('ticket-confirm-modal');
  const content = document.getElementById('ticket-confirm-content');
  if (!modal || !content) return;

  const waText = encodeURIComponent(`Umred Smart Zone Ticket: ${ticket.id}\nCategory: ${ticket.category}\nLocation: ${ticket.location}\nStatus: ${ticket.status}\nTrack at: https://prarabdhadsaharkarai24f-cmyk.github.io/umred-smart-zone/`);
  const waUrl = `https://wa.me/?text=${waText}`;

  content.innerHTML = `
    <div style="text-align:center; margin-bottom:1rem;">
      <div style="font-size:var(--fs-3); font-weight:700; color:var(--accent-blue);">${ticket.id}</div>
      <div style="font-size:var(--fs-2); color:var(--text-muted);">${ticket.category} — ${ticket.location}</div>
      <div style="margin-top:0.5rem;">
        <span class="badge badge-open">${ticket.status}</span>
        <span class="badge badge-high">${ticket.priority}</span>
        <span class="badge badge-progress">${ticket.slaWindow}</span>
      </div>
    </div>
    <div style="display:flex; justify-content:center; margin:1rem 0;">
      <canvas id="qr-canvas" width="160" height="160" style="border-radius:8px; border:1px solid var(--card-border);"></canvas>
    </div>
    <div style="display:flex; gap:0.5rem; justify-content:center; flex-wrap:wrap;">
      <a href="${waUrl}" target="_blank" class="btn" style="font-size:var(--fs-1);">📱 Send on WhatsApp</a>
    </div>
  `;

  // Generate simple QR-like pattern on canvas (deterministic from ticket ID)
  generateQrCanvas(ticket.id);
  modal.style.display = 'flex';
}

function generateQrCanvas(text) {
  const canvas = document.getElementById('qr-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const size = 160;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);

  // Simple deterministic pseudo-QR pattern
  let hash = 0;
  for (let i = 0; i < text.length; i++) hash = ((hash << 5) - hash + text.charCodeAt(i)) | 0;

  const cellSize = 8;
  const grid = size / cellSize;
  ctx.fillStyle = '#0f172a';
  for (let r = 0; r < grid; r++) {
    for (let c = 0; c < grid; c++) {
      const val = (hash * (r * grid + c + 1)) & 0xFFFFFFFF;
      if (val % 3 === 0) {
        ctx.fillRect(c * cellSize, r * cellSize, cellSize, cellSize);
      }
    }
  }
  // Position markers (corners)
  const markerSize = 3 * cellSize;
  [[0,0],[size-markerSize,0],[0,size-markerSize]].forEach(([x,y]) => {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(x, y, markerSize, markerSize);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x+cellSize, y+cellSize, cellSize, cellSize);
  });
}

function closeTicketModal() {
  const modal = document.getElementById('ticket-confirm-modal');
  if (modal) modal.style.display = 'none';
}

async function renderTicketsList() {
  const tbody = document.getElementById('portal-tickets-tbody');
  if (!tbody) return;
  let tickets = [];
  try {
    if (window.UMRED_API && window.UMRED_API.isLive && window.UMRED_API.isLive()) {
      tickets = await window.UMRED_API.api('/api/tickets');
    }
  } catch (e) { console.warn('tickets fetch failed', e); }
  if (!tickets.length && window.Store && window.Store.state && window.Store.state.tickets) tickets = window.Store.state.tickets;
  if (!tickets.length && appData && appData.tickets) tickets = appData.tickets;
  if (appData) appData.tickets = tickets;
  tbody.innerHTML = '';
  tickets.forEach(ticket => {
    const id = ticket.ticketCode || ticket.id;
    const status = ticket.status;
    const title = ticket.description || ticket.title;
    const location = ticket.sector || ticket.location;
    const dept = ticket.department || ticket.category;
    const cat = ticket.category;
    let badgeClass = 'badge-open';
    if (status === 'In Progress') badgeClass = 'badge-progress';
    else if (status === 'Resolved') badgeClass = 'badge-resolved';
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${id}</strong><br/><span style="font-size: var(--fs-1); color: var(--text-muted);">${cat}</span></td>
      <td>${title}<br/><span style="font-size: var(--fs-1); color: var(--accent-blue);">📍 ${location}</span></td>
      <td>${dept}</td>
      <td><span class="badge ${badgeClass}">${status}</span></td>
      <td><button class="btn btn-secondary btn-sm" onclick="advanceTicketStatus('${id}')">Advance</button></td>
    `;
    tbody.appendChild(tr);
  });
}

window.refreshTickets = function () { renderTicketsList(); };

function advanceTicketStatus(ticketId) {
  const ticket = appData.tickets.find(t => t.id === ticketId);
  if (ticket) {
    if (ticket.status === 'Open') ticket.status = 'In Progress';
    else if (ticket.status === 'In Progress') ticket.status = 'Resolved';
    else ticket.status = 'Open';
    saveData();
    renderTicketsList();
  }
}
