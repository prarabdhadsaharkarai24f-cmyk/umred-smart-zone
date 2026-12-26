/* Citizen WhatsApp-Style Complaint Portal View */

let selectedCategory = 'Streetlight';

function initPortalView() {
  const catPills = document.querySelectorAll('.cat-pill');
  catPills.forEach(pill => {
    pill.addEventListener('click', () => {
      catPills.forEach(p => p.classList.remove('selected'));
      pill.classList.add('selected');
      selectedCategory = pill.getAttribute('data-cat');
      document.getElementById('complaint-category').value = selectedCategory;
    });
  });

  const form = document.getElementById('citizen-complaint-form');
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      submitCitizenTicket();
    });
  }
}

function renderPortalView() {
  renderTicketsList();
}

function submitCitizenTicket() {
  const category = document.getElementById('complaint-category').value || selectedCategory;
  const location = document.getElementById('complaint-location').value;
  const title = document.getElementById('complaint-description').value;
  const citizenName = document.getElementById('citizen-name').value;
  const phone = document.getElementById('citizen-phone').value;

  if (!title || !location || !citizenName || !phone) {
    alert('Please fill in all required fields for the citizen complaint.');
    return;
  }

  // Determine department
  let department = 'Electrical';
  if (category === 'Drainage') department = 'Water/Drainage';
  else if (category === 'Garbage') department = 'Sanitation';
  else if (category === 'Road Patch') department = 'Roads & Civil';
  else if (category === 'Water Supply') department = 'Water/Drainage';

  const randomIdNum = Math.floor(1000 + Math.random() * 9000);
  const newTicket = {
    id: `UMR-2026-${randomIdNum}`,
    category: category,
    department: department,
    title: title,
    location: location,
    citizenName: citizenName,
    phone: phone,
    status: 'Open',
    priority: category === 'Drainage' || category === 'Water Supply' ? 'High' : 'Medium',
    date: new Date().toISOString(),
    notes: 'Auto-routed via WhatsApp / Citizen Web Portal.'
  };

  appData.tickets.unshift(newTicket);
  saveData();

  // Reset form
  document.getElementById('citizen-complaint-form').reset();
  document.getElementById('complaint-category').value = 'Streetlight';

  // Show success modal or banner
  alert(`Ticket successfully generated!\nTicket ID: ${newTicket.id}\nAssigned Department: ${department}\n\nThank you, ${citizenName}. You can track status instantly in the portal list.`);

  renderPortalView();
}

function renderTicketsList() {
  if (!appData) return;

  const tbody = document.getElementById('portal-tickets-tbody');
  if (!tbody) return;

  tbody.innerHTML = '';

  appData.tickets.forEach(ticket => {
    let badgeClass = 'badge-open';
    if (ticket.status === 'In Progress') badgeClass = 'badge-progress';
    else if (ticket.status === 'Resolved') badgeClass = 'badge-resolved';

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${ticket.id}</strong><br/><span style="font-size: 0.75rem; color: var(--text-muted);">${ticket.category}</span></td>
      <td>${ticket.title}<br/><span style="font-size: 0.75rem; color: var(--accent-blue);">📍 ${ticket.location}</span></td>
      <td>${ticket.department}</td>
      <td><span class="badge ${badgeClass}">${ticket.status}</span></td>
      <td>
        <button class="btn btn-secondary btn-sm" onclick="advanceTicketStatus('${ticket.id}')">Advance Status</button>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

function advanceTicketStatus(ticketId) {
  const ticket = appData.tickets.find(t => t.id === ticketId);
  if (ticket) {
    if (ticket.status === 'Open') ticket.status = 'In Progress';
    else if (ticket.status === 'In Progress') ticket.status = 'Resolved';
    else ticket.status = 'Open';

    saveData();
    renderPortalView();
  }
}
