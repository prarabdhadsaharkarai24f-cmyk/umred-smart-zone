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

function getPoints() { return parseInt(localStorage.getItem('umred_points')||'0',10); }
function getBadges() { return JSON.parse(localStorage.getItem('umred_badges')||'[]'); }
function awardPoints(n, badge) {
  localStorage.setItem('umred_points', String(getPoints()+n));
  if (badge) {
    const b=getBadges();
    if (!b.includes(badge)) { b.push(badge); localStorage.setItem('umred_badges', JSON.stringify(b)); }
  }
}
function timeOfDayInfo() {
  const h=new Date().getHours();
  if (h<12) return {label:'Good Morning', grad:'linear-gradient(135deg,#f59e0b,#f97316)'};
  if (h<17) return {label:'Good Afternoon', grad:'linear-gradient(135deg,#0ea5e9,#2563eb)'};
  if (h<21) return {label:'Good Evening', grad:'linear-gradient(135deg,#8b5cf6,#ec4899)'};
  return {label:'Good Night', grad:'linear-gradient(135deg,#1e293b,#334155)'};
}
function getTownPulse() {
  const faults=appData.metrics.activeFaults; const aqi=appData.nodes.aqiBoard.aqi;
  if (faults===0 && aqi<100) return {status:'Thriving', color:'#10b981'};
  if (faults<=2 || aqi<150) return {status:'Attention Needed', color:'#f59e0b'};
  return {status:'Alert', color:'#f43f5e'};
}
function renderCitizenMode() {
  const area = document.getElementById('citizen-action-area');
  if (!area) return;
  const alerts = appData.dailyAlerts || [];
  const unread = alerts.length;
  const sector = localStorage.getItem('umred_sector') || 'Balaji Town';
  const timing = (appData.serviceTimings || {})[sector] || {};
  const tod = timeOfDayInfo();
  const pulse = getTownPulse();
  const stories = ['Water','Power','Van Live','AQI','Events','Local Deals'];
  area.innerHTML = `
    <div style="background:${tod.grad}; color:#fff; padding:0.9rem; border-radius:12px; margin-bottom:0.75rem; display:flex; justify-content:space-between; align-items:center;">
      <div><div style="font-size:1.1rem; font-weight:700;">${tod.label}, Citizen</div><div style="font-size:0.8rem; opacity:0.9;">Umred Model Smart Zone</div></div>
      <div style="text-align:center;"><svg width="56" height="56" viewBox="0 0 56 56"><circle cx="28" cy="28" r="22" fill="none" stroke="rgba(255,255,255,0.25)" stroke-width="6"/><circle cx="28" cy="28" r="22" fill="none" stroke="${pulse.color}" stroke-width="6" stroke-dasharray="${pulse.status==='Thriving'?'138 0':pulse.status==='Attention Needed'?'90 48':'40 98'}" stroke-linecap="round" transform="rotate(-90 28 28)"><animate attributeName="stroke-dasharray" dur="2s" repeatCount="indefinite" values="90 48;110 28;90 48"/></circle><text x="28" y="32" text-anchor="middle" fill="#fff" font-size="9" font-weight="700">${pulse.status.split(' ')[0]}</text></svg><div style="font-size:0.7rem;">${pulse.status}</div></div>
    </div>
    <div style="display:flex; gap:0.6rem; overflow-x:auto; padding:0.5rem 0; margin-bottom:0.75rem;">
      ${stories.map(s=>`<button onclick="openStory('${s}')" style="flex:0 0 auto; width:64px; height:64px; border-radius:50%; border:2px solid ${pulse.color}; background:var(--card-bg); color:var(--text-main); font-size:0.65rem; font-weight:600; cursor:pointer; box-shadow:0 0 12px ${pulse.color}55;">${s}</button>`).join('')}
    </div>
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
      <button class="btn btn-secondary btn-sm" onclick="openCitizenCard()">🪪 Smart Citizen Card</button>
    </div>
    <div style="margin-top:1rem;">
      <h4 style="margin-bottom:0.5rem;">Sector Leaderboard</h4>
      ${['Nagpur Road / Bypass','Balaji Town','Giradkar Layout'].map(sec => {
        const secTickets = (appData.tickets||[]).filter(t=>t.location===sec || t.location.includes(sec.split(' ')[0]));
        const resolved = secTickets.filter(t=>t.status==='Resolved').length;
        const pct = secTickets.length ? Math.round(resolved/secTickets.length*100) : 100;
        return `<div style="margin-bottom:0.5rem;"><div style="display:flex;justify-content:space-between;font-size:0.8rem;"><span>${sec}</span><span>${pct}%</span></div><div style="background:#0f172a;border-radius:4px;height:6px;"><div style="background:${pulse.color};width:${pct}%;height:100%;"></div></div></div>`;
      }).join('')}
    </div>
    <div style="margin-top:1rem;">
      <h4 style="margin-bottom:0.5rem;">Before vs After Smart Umred</h4>
      <div id="ba-citizen"></div>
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
  renderBeforeAfter('ba-citizen');
  applyTranslations();
}
function renderBeforeAfter(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.innerHTML = `<div style="position:relative;height:140px;border-radius:10px;overflow:hidden;border:1px solid var(--card-border);">
    <div style="position:absolute;inset:0;background:#334155;color:#cbd5e1;display:flex;align-items:center;justify-content:center;font-weight:700;">Manual Town Management</div>
    <div id="${id}-after" style="position:absolute;inset:0;background:linear-gradient(135deg,#10b981,#0ea5e9);color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700;clip-path:inset(0 50% 0 0);">Umred Model Smart Zone</div>
    <input type="range" min="0" max="100" value="50" oninput="document.getElementById('${id}-after').style.clipPath='inset(0 '+(100-this.value)+'% 0 0)'" style="position:absolute;left:0;right:0;bottom:0;width:100%;margin:0;">
  </div>`;
}
let storySlides=[]; let storyIdx=0; let storyTimer=null;
function openStory(key) {
  if (key==='Water') storySlides=[{title:'Water Supply',text:(appData.serviceTimings||{})[localStorage.getItem('umred_sector')||'Balaji Town']?.water||'Timings available'}];
  else if (key==='Power') storySlides=(appData.dailyAlerts||[]).filter(a=>/power|maintenance/i.test(a.title+a.message)).map(a=>({title:a.title,text:a.message}));
  else if (key==='Van Live') storySlides=(appData.nodes.garbageVans||[]).map(v=>({title:v.vehicleNumber,text:`${v.driverName} • ${v.location} • ETA ~${Math.floor(Math.random()*10)+3} min`}));
  else if (key==='AQI') storySlides=[{title:'Air Quality',text:`AQI ${appData.nodes.aqiBoard.aqi} (${appData.nodes.aqiBoard.category})`}];
  else if (key==='Events') storySlides=(appData.events||[]).map(e=>({title:e.title,text:`${e.date} ${e.time} @ ${e.venue}`}));
  else storySlides=(appData.ads||[]).filter(a=>a.active).map(a=>({title:a.sponsor,text:`${a.title} — ${a.offer}`}));
  if (!storySlides.length) storySlides=[{title:key,text:'No updates yet'}];
  storyIdx=0;
  const overlay=document.createElement('div');
  overlay.id='story-overlay';
  overlay.style.cssText='position:fixed;inset:0;background:#000;z-index:9999;display:flex;flex-direction:column;';
  overlay.innerHTML=`<div style="padding:1rem;color:#fff;display:flex;justify-content:space-between;"><button onclick="closeStory()" style="background:none;border:none;color:#fff;font-size:1.2rem;cursor:pointer;">✕</button><a id="story-share" class="btn btn-sm" target="_blank">Share</a></div><div style="flex:1;display:flex;align-items:center;justify-content:center;padding:1rem;"><div id="story-card" style="background:linear-gradient(135deg,#0ea5e9,#8b5cf6);color:#fff;border-radius:16px;padding:2rem;max-width:360px;width:100%;text-align:center;min-height:260px;display:flex;flex-direction:column;justify-content:center;"></div></div><div style="padding:1rem;display:flex;gap:0.5rem;justify-content:center;"><button class="btn btn-secondary btn-sm" onclick="prevStory()">Prev</button><button class="btn btn-secondary btn-sm" onclick="nextStory()">Next</button></div>`;
  document.body.appendChild(overlay);
  renderStory();
}
function renderStory() {
  const s=storySlides[storyIdx];
  const card=document.getElementById('story-card');
  if (card) card.innerHTML=`<h2>${s.title}</h2><p style="margin-top:0.75rem;font-size:1rem;">${s.text}</p>`;
  const share=document.getElementById('story-share');
  if (share) share.href=`https://wa.me/?text=${encodeURIComponent(s.title+': '+s.text)}`;
}
function nextStory(){ if(storyIdx<storySlides.length-1){storyIdx++;renderStory();} else closeStory(); }
function prevStory(){ if(storyIdx>0){storyIdx--;renderStory();} }
function closeStory(){ const o=document.getElementById('story-overlay'); if(o) o.remove(); }
function openCitizenCard() {
  const name=prompt('Enter your name')||'Umred Citizen';
  const sector=prompt('Sector (Nagpur Road / Bypass, Balaji Town, Giradkar Layout)','Balaji Town')||'Balaji Town';
  const pts=getPoints(); const badge=(getBadges()[0]||'New Resident');
  const div=document.createElement('div');
  div.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:9999;display:flex;align-items:center;justify-content:center;';
  div.innerHTML=`<div style="background:var(--card-bg);border:1px solid var(--card-border);border-radius:12px;padding:1rem;max-width:360px;width:90%;text-align:center;"><h3>Umred Smart Citizen Card</h3><canvas id="citizen-card-canvas" width="320" height="180" style="margin:0.75rem auto;display:block;border-radius:10px;"></canvas><div style="display:flex;gap:0.5rem;justify-content:center;flex-wrap:wrap;margin-top:0.75rem;"><button class="btn btn-sm" onclick="downloadCitizenCard()">Download</button><a class="btn btn-secondary btn-sm" href="https://wa.me/?text=${encodeURIComponent('My Umred Smart Citizen Card: '+name+' '+sector+' '+pts+' pts')}" target="_blank">Share on WhatsApp</a><button class="btn btn-secondary btn-sm" onclick="this.closest('div').parentElement.remove()">Close</button></div></div>`;
  document.body.appendChild(div);
  const c=document.getElementById('citizen-card-canvas');
  const ctx=c.getContext('2d');
  const g=ctx.createLinearGradient(0,0,320,180); g.addColorStop(0,'#0ea5e9'); g.addColorStop(1,'#8b5cf6');
  ctx.fillStyle=g; ctx.fillRect(0,0,320,180);
  ctx.fillStyle='#fff'; ctx.font='bold 16px sans-serif'; ctx.fillText('UMRED SMART CITIZEN',16,28);
  ctx.font='14px sans-serif'; ctx.fillText(name,16,60); ctx.fillText(sector,16,82); ctx.fillText('Points: '+pts,16,104); ctx.fillText('Badge: '+badge,16,126);
  // QR-like
  ctx.fillStyle='rgba(255,255,255,0.85)'; ctx.fillRect(230,40,70,70);
  ctx.fillStyle='#0f172a';
  for(let r=0;r<7;r++) for(let col=0;col<7;col++){ if((r*7+col+name.length)%3===0) ctx.fillRect(230+col*10,40+r*10,8,8); }
}
function downloadCitizenCard() {
  const c=document.getElementById('citizen-card-canvas');
  if(!c) return;
  const a=document.createElement('a'); a.href=c.toDataURL('image/png'); a.download='umred-citizen-card.png'; a.click();
}
`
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
  if (typeof awardPoints === 'function') awardPoints(5, 'Alert Subscriber');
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
