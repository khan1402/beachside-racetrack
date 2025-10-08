// Front Desk — with car assignment (drop-in)

// ---- globals ----
let socket;
let raceState = {};
let currentRaceId = null;
let editingDriverId = null;
let editingRaceId = null;

// ---------- Car assignment helpers (NEW) ----------
function getSelectedRace() {
  return (raceState.upcomingRaces || []).find(r => r.id === currentRaceId) || null;
}
function availableCarNumbers(race, keepNumber) {
  if (!race) return [];
  const used = new Set((race.drivers || []).map(d => d.carNumber));
  const maxUsed = Math.max(0, ...Array.from(used));
  const max = Math.max(8, maxUsed + 1); // offer 1..8 (extend if needed)
  const list = [];
  // Build the list of car numbers that will appear in the dropdown.
  for (let i = 1; i <= max; i++) {
    if (!used.has(i) || i === keepNumber) list.push(i);
  }
  return list;
}
// Checks if a dropdown with this id already exists in the page.
function ensureCarSelect(selectId, labelText) {
  let sel = document.getElementById(selectId);
  if (!sel) {
    const label = document.createElement('label');
    label.className = 'form-label';
    label.setAttribute('for', selectId);
    label.textContent = labelText;

    sel = document.createElement('select');
    sel.id = selectId;
    sel.className = 'form-control';

    // We look up driverNameInput so we can place the Car label + Car dropdown right beside the driver name field.
    const nameInput = document.getElementById(
      selectId === 'driverCarInput' ? 'driverNameInput' : 'editDriverNameInput'
    );
    // If the driver name input exists, put the Car dropdown beside it. Otherwise, just put it on the page directly.
    const parent = nameInput && nameInput.parentElement ? nameInput.parentElement : document.body;
    parent.appendChild(label);
    parent.appendChild(sel);
  }
  return sel;
}
// make an empty car dropdown and fill it with the available car numbers for this race.
function populateCarSelect(selectEl, race, preselect) {
  if (!selectEl || !race) return;
  const options = availableCarNumbers(race, preselect);
  selectEl.innerHTML = options.map(n => `<option value="${n}">${n}</option>`).join('');
  if (preselect) selectEl.value = String(preselect);
}

// ---- Authentication ----
async function authenticate() {
  const accessKey = document.getElementById('accessKeyInput').value; // Looks at the HTML element with id accessKeyInput
  const errorDiv = document.getElementById('authError');

  try {
    // send a request to the server.
    const response = await fetch('/api/authenticate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }, // “the data I send is JSON.”
      body: JSON.stringify({ interface: 'front-desk', accessKey })
    });

    const result = await response.json();

    if (result.success) {
      document.getElementById('authOverlay').classList.add('hidden');
      document.getElementById('mainApp').classList.remove('hidden');
      initializeSocket();
    } else {
      errorDiv.textContent = result.message;
      errorDiv.classList.remove('hidden');
      document.getElementById('accessKeyInput').value = '';
    }
  } catch (error) {
    errorDiv.textContent = 'Connection error. Please try again.';
    errorDiv.classList.remove('hidden');
  }
}

function accessFrontDesk() {
  authenticate();
}

// ---- Socket.IO ----
function initializeSocket() {
  socket = io();  // 1. connect to the server with Socket.IO
  // 2. When the server sends a state update (races, drivers, etc.)
  socket.on('stateUpdate', (state) => {
    raceState = state; // save it in our variable
    updateUI(); // and update the UI
  });
  // 3. When an error happens while adding driver
  socket.on('error', (error) => {
    const errorDiv = document.getElementById('addDriverError');
    errorDiv.textContent = error.message;
    errorDiv.classList.remove('hidden');
  });
  // 4. When a driver is added successfully
  socket.on('driverAdded', () => {
    hideAddDriverModal(); // close the Add Driver window
  });
  // 5. When a driver is updated successfully
  socket.on('driverUpdated', () => {
    hideEditDriverModal(); // close the Edit Driver window
  });
  // 6. When there’s an error in editing a driver
  socket.on('editDriverError', (error) => {
    const errorDiv = document.getElementById('editDriverError');
    errorDiv.textContent = error.message;
    errorDiv.classList.remove('hidden');
  });
  // 7. Just log connection status
  socket.on('connect', () => console.log('Connected to server'));
  socket.on('disconnect', () => console.log('Disconnected from server'));
}

// ---- UI updates ----
function updateUI() {
  updateRacesList();
  updateDriversPanel();
}

function updateRacesList() {
  const racesList = document.getElementById('racesList');
  const upcomingRaces = (raceState.upcomingRaces || []).filter(race => race.status === 'upcoming'); // contract: only upcoming in FD 

  if (upcomingRaces.length === 0) {
    racesList.innerHTML = `
      <div class="empty-state">
        <h3>No upcoming races</h3>
        <p>Click "New Race" to create your first race session</p>
      </div>`;
    return;
  }

  racesList.innerHTML = upcomingRaces.map(race => `
    <div class="race-item ${race.id === currentRaceId ? 'selected' : ''}" onclick="selectRace('${race.id}')">
      <h3>${race.name}</h3>
      <div class="race-meta">
        <span>${race.drivers.length} drivers</span>
        <div class="actions">
          <button class="btn btn-danger btn-sm" onclick="deleteRace('${race.id}', event)">Delete</button>
        </div>
      </div>
    </div>`).join('');
}

function updateDriversPanel() {
  const driversPanel = document.getElementById('driversPanel');
  const addDriverBtn = document.getElementById('addDriverBtn');

  if (!currentRaceId) {
    driversPanel.innerHTML = `
      <div class="empty-state">
        <h3>Select a race session</h3>
        <p>Choose a race from the left panel to manage its drivers</p>
      </div>`;
    addDriverBtn.classList.add('hidden');
    const markSafeBtn = document.getElementById('markSafeBtn');
    if (markSafeBtn) markSafeBtn.remove();
    return;
  }
  // if the race we thought was “currently selected” no longer exists.
  const race = raceState.upcomingRaces.find(r => r.id === currentRaceId);
  if (!race) {
    currentRaceId = null;
    updateDriversPanel();
    return;
  }

  addDriverBtn.classList.remove('hidden');
  // Showing or hiding the “Mark Safe to Start” button depending on the race’s situation.
  const markSafeBtn = document.getElementById('markSafeBtn');
  // Only allow marking safe if no other race is safe
const anySafeRace = (raceState.upcomingRaces || []).some(r => r.status === 'safe_to_start');
if (race.status === 'upcoming' && race.drivers.length > 0 && !anySafeRace) { // Only one race can be marked safe at a time
  if (!markSafeBtn) {
    const newMarkSafeBtn = document.createElement('button');
    newMarkSafeBtn.id = 'markSafeBtn';
    newMarkSafeBtn.className = 'btn btn-primary';
    newMarkSafeBtn.textContent = 'Mark Safe to Start';
    newMarkSafeBtn.onclick = () => markSafeToStart(race.id);
    addDriverBtn.parentNode.appendChild(newMarkSafeBtn);
  } else {
    // Update existing handler
    markSafeBtn.onclick = () => markSafeToStart(race.id);
  }
} else if (markSafeBtn) {
  markSafeBtn.remove();
}

  if (race.status !== 'upcoming') {
    addDriverBtn.disabled = true;
    addDriverBtn.textContent = 'Drivers Locked';
    addDriverBtn.classList.remove('btn-primary');
    addDriverBtn.classList.add('btn-secondary');
  } else {
    addDriverBtn.disabled = false;
    addDriverBtn.textContent = '+ Add Driver';
    addDriverBtn.classList.remove('btn-secondary');
    addDriverBtn.classList.add('btn-primary');
  }

  if (race.drivers.length === 0) {
    driversPanel.innerHTML = `
      <div class="empty-state">
        <h3>No drivers yet</h3>
        <p>Click "Add Driver" to add the first driver to this race</p>
      </div>`;
  } else {
    driversPanel.innerHTML = `
      <div class="driver-list">
        ${race.drivers.map(driver => `
          <div class="driver-item">
            <span class="driver-name">${driver.name}</span>
            <div style="display:flex;align-items:center;gap:.5rem;">
              <span class="car-number">Car ${driver.carNumber}</span>
              ${race.status === 'upcoming' ? `
                <button class="btn btn-secondary btn-sm"
                  onclick="editDriver('${race.id}','${driver.id}','${driver.name}',${driver.carNumber})">Edit</button>
                <button class="btn btn-danger btn-sm"
                  onclick="removeDriver('${race.id}','${driver.id}')">Remove</button>
              ` : `<span style="color:#666;font-size:12px;">Locked</span>`}
            </div>
          </div>`).join('')}
      </div>`;
  }
}

// ---- Race management ----
function selectRace(raceId) {
  currentRaceId = raceId;
  updateUI();
}

function showAddRaceModal() {
  document.getElementById('addRaceModal').classList.remove('hidden');
  document.getElementById('raceNameInput').focus();
}
function hideAddRaceModal() {
  document.getElementById('addRaceModal').classList.add('hidden');
  document.getElementById('raceNameInput').value = '';
  document.getElementById('addRaceError').classList.add('hidden');
}
function addRace() {
  const raceName = document.getElementById('raceNameInput').value.trim();
  const errorDiv = document.getElementById('addRaceError');
  if (!raceName) {
    errorDiv.textContent = 'Please enter a race name';
    errorDiv.classList.remove('hidden');
    return;
  }
  socket.emit('addRace', { name: raceName });
  hideAddRaceModal();
}
function deleteRace(raceId, event) {
  event.stopPropagation();
  if (confirm('Are you sure you want to delete this race?')) {
    socket.emit('deleteRace', { raceId });
    if (currentRaceId === raceId) currentRaceId = null;
  }
}

// ---- Driver management (with car assignment) ----
function showAddDriverModal() {
  if (!currentRaceId) return;
  const race = getSelectedRace();
  const sel = ensureCarSelect('driverCarInput', 'Car');
  populateCarSelect(sel, race, null);
  document.getElementById('addDriverModal').classList.remove('hidden');
  document.getElementById('driverNameInput').focus();
}
function hideAddDriverModal() {
  document.getElementById('addDriverModal').classList.add('hidden');
  document.getElementById('driverNameInput').value = '';
  document.getElementById('addDriverError').classList.add('hidden');
}
function addDriver() {
  const driverName = document.getElementById('driverNameInput').value.trim();
  const errorDiv = document.getElementById('addDriverError');
  const carSel = ensureCarSelect('driverCarInput', 'Car');

  errorDiv.classList.add('hidden');

  if (!driverName) {
    errorDiv.textContent = 'Please enter a driver name';
    errorDiv.classList.remove('hidden');
    return;
  }
  const carNumber = parseInt(carSel.value, 10);
  if (!carNumber || carNumber < 1) {
    errorDiv.textContent = 'Please choose a valid car number';
    errorDiv.classList.remove('hidden');
    return;
  }

  socket.emit('addDriver', { raceId: currentRaceId, name: driverName, carNumber });
  // modal closes on 'driverAdded'
}
function removeDriver(raceId, driverId) {
  if (confirm('Are you sure you want to remove this driver?')) {
    socket.emit('removeDriver', { raceId, driverId });
  }
}
function editDriver(raceId, driverId, currentName, currentCarNumber) {
  editingRaceId = raceId;
  editingDriverId = driverId;

  const race = (raceState.upcomingRaces || []).find(r => r.id === raceId);
  const sel = ensureCarSelect('editDriverCarInput', 'Car');
  populateCarSelect(sel, race, currentCarNumber);

  document.getElementById('editDriverNameInput').value = currentName;
  document.getElementById('editDriverModal').classList.remove('hidden');
  document.getElementById('editDriverNameInput').focus();
}
function hideEditDriverModal() {
  document.getElementById('editDriverModal').classList.add('hidden');
  document.getElementById('editDriverNameInput').value = '';
  document.getElementById('editDriverError').classList.add('hidden');
  editingDriverId = null;
  editingRaceId = null;
}
function updateDriver() {
  const newName = document.getElementById('editDriverNameInput').value.trim();
  const errorDiv = document.getElementById('editDriverError');
  const carSel = ensureCarSelect('editDriverCarInput', 'Car');

  errorDiv.classList.add('hidden');

  if (!newName) {
    errorDiv.textContent = 'Please enter a driver name';
    errorDiv.classList.remove('hidden');
    return;
  }
  const newCarNumber = parseInt(carSel.value, 10);
  if (!newCarNumber || newCarNumber < 1) {
    errorDiv.textContent = 'Please choose a valid car number';
    errorDiv.classList.remove('hidden');
    return;
  }

  socket.emit('updateDriver', {
    raceId: editingRaceId,
    driverId: editingDriverId,
    newName,
    newCarNumber
  });
  // modal closes on 'driverUpdated'
}

// ---- Safe to start (as before) ----
function markSafeToStart(raceId) {
  if (confirm('Mark this race as safe to start? This will lock driver editing and remove it from the upcoming list.')) {
    socket.emit('markSafeToStart', { raceId });
  }
}

// ---- Enter key shortcuts (unchanged) ----
document.addEventListener('DOMContentLoaded', function() {
  document.getElementById('accessKeyInput').addEventListener('keypress', (e) => {
    // When the user presses a key in this input box, check if it’s Enter. If yes, run the related function.
    if (e.key === 'Enter') accessFrontDesk();
  });
  document.getElementById('raceNameInput').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') addRace();
  });
  document.getElementById('driverNameInput').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') addDriver();
  });
  document.getElementById('editDriverNameInput').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') updateDriver();
  });
});
