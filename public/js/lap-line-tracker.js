let llSocket;
let llState = {};

// Authenticate the lap-line observer before establishing a real-time connection
async function authenticateLapLine() {
  // Trim whitespace from the entered access key to avoid authentication
  // failures caused by accidental leading or trailing spaces.
  const accessKey = document.getElementById('accessKeyInput').value.trim();
  const errorDiv = document.getElementById('authError');
  try {
    const response = await fetch('/api/authenticate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ interface: 'lap-line', accessKey })
    });
    const result = await response.json();
    if (result.success) {
      // Hide the authentication overlay explicitly. Although adding the
      // 'hidden' class should work, some browsers or CSS specificity issues
      // could prevent the overlay from disappearing. Explicitly set
      // display: none to ensure the overlay is removed from view.
      const overlay = document.getElementById('authOverlay');
      if (overlay) {
        overlay.style.display = 'none';
        overlay.classList.add('hidden');
      }
      const mainApp = document.getElementById('mainApp');
      if (mainApp) {
        mainApp.classList.remove('hidden');
      }
      initializeLapLineSocket();
    } else {
      errorDiv.textContent = result.message;
      errorDiv.classList.remove('hidden');
      document.getElementById('accessKeyInput').value = '';
    }
  } catch (err) {
    errorDiv.textContent = 'Connection error. Please try again.';
    errorDiv.classList.remove('hidden');
  }
}

function accessLapLine() {
  authenticateLapLine();
}

// Initialize Socket.IO connection for lap-line tracking
function initializeLapLineSocket() {
  llSocket = io();
  llSocket.on('stateUpdate', (state) => {
    llState = state;
    buildLapLineUI();
  });
  llSocket.on('connect', () => console.log('Lap-line tracker connected'));
  llSocket.on('disconnect', () => console.log('Lap-line tracker disconnected'));
}

// Build the Lap-line Tracker interface based on the current state. Displays
// large buttons for each active car or a message if no race is running.
function buildLapLineUI() {
  const container = document.getElementById('lapButtons');
  container.innerHTML = '';
  // Update the flag indicator based on the current race mode
  updateLapFlagIndicator();
  if (!llState.currentRace) {
    // If a race has just ended (previousRace exists) show a message
    const message = document.createElement('div');
    message.className = 'lap-message';
    if (llState.previousRace) {
      message.textContent = 'Race session ended';
    } else {
      message.textContent = 'No active race';
    }
    container.appendChild(message);
    // Still update details table with the most recent race if available
    updateLapDetails();
    return;
  }
  // There is an active race; display a button for each car
  llState.currentRace.drivers.forEach((driver) => {
    const btn = document.createElement('button');
    btn.className = 'lap-button';
    btn.textContent = `Car ${driver.carNumber}`;
    btn.onclick = () => recordLapForCar(driver.carNumber);
    container.appendChild(btn);
  });
  // Update lap details table whenever there is an active race
  updateLapDetails();
}

// Emit a lap record event for the specified car number
function recordLapForCar(carNumber) {
  if (llSocket) {
    llSocket.emit('recordLap', { carNumber });
  }
}

// Render a table with live lap details for each driver. Displays the driver
// name, car number, fastest lap time and current lap. Updates whenever
// buildLapLineUI() is called.
function updateLapDetails() {
  const details = document.getElementById('lapDetails');
  if (!details) return;
  details.innerHTML = '';
  const race = llState.currentRace || llState.previousRace;
  if (!race || !race.drivers) return;
  // Create table structure
  const table = document.createElement('table');
  table.className = 'lap-details-table';
  const thead = document.createElement('thead');
  thead.innerHTML = '<tr><th>Car</th><th>Driver</th><th>Fastest Lap</th><th>Lap</th></tr>';
  table.appendChild(thead);
  const tbody = document.createElement('tbody');
  // Sort by car number for consistency
  const sortedDrivers = race.drivers.slice().sort((a, b) => a.carNumber - b.carNumber);
  sortedDrivers.forEach((driver) => {
    const row = document.createElement('tr');
    const carCell = document.createElement('td');
    carCell.textContent = driver.carNumber;
    const nameCell = document.createElement('td');
    nameCell.textContent = driver.name;
    const fastestCell = document.createElement('td');
    fastestCell.textContent = formatLapTime(driver.fastestLapTime);
    const lapCell = document.createElement('td');
    lapCell.textContent = driver.currentLap || 0;
    row.appendChild(carCell);
    row.appendChild(nameCell);
    row.appendChild(fastestCell);
    row.appendChild(lapCell);
    tbody.appendChild(row);
  });
  table.appendChild(tbody);
  details.appendChild(table);
}

// Utility: format lap times in mm:ss.s format. Shared with leader-board
function formatLapTime(ms) {
  if (ms === null || ms === undefined) return '--:--.-';
  const totalSeconds = ms / 1000;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(1, '0')}:${seconds.toFixed(1).padStart(4, '0')}`;
}

// Update the flag indicator element with a class corresponding to the
// current race mode. The indicator uses classes flag-safe, flag-hazard,
// flag-danger or flag-finish to colour it appropriately. If there is
// no current race and no previous race, remove any flag classes.
function updateLapFlagIndicator() {
  const flagEl = document.getElementById('raceFlagIndicator');
  if (!flagEl) return;
  // Remove any existing flag classes
  flagEl.classList.remove('flag-safe', 'flag-hazard', 'flag-danger', 'flag-finish');
  const mode = llState.raceMode;
  // Determine the class based on the mode
  if (!mode) return;
  switch (mode) {
    case 'Safe':
      flagEl.classList.add('flag-safe');
      break;
    case 'Hazard':
      flagEl.classList.add('flag-hazard');
      break;
    case 'Danger':
      flagEl.classList.add('flag-danger');
      break;
    case 'Finish':
      flagEl.classList.add('flag-finish');
      break;
    default:
      // Do nothing for unrecognised modes
      break;
  }
}

// Handle Enter key to submit the access key quickly
document.addEventListener('DOMContentLoaded', () => {
  const input = document.getElementById('accessKeyInput');
  input.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      accessLapLine();
    }
  });
});
