let rcSocket;
let rcState = {};
let timerIntervalId = null;

// Authenticate the safety official before establishing a Socket.IO connection.
async function authenticateRC() {
  const accessKey = document.getElementById('accessKeyInput').value;
  const errorDiv = document.getElementById('authError');

  try {
    const response = await fetch('/api/authenticate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        interface: 'race-control',
        accessKey: accessKey
      })
    });
    const result = await response.json();
    if (result.success) {
      document.getElementById('authOverlay').classList.add('hidden');
      document.getElementById('mainApp').classList.remove('hidden');
      initializeRCSocket();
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

function accessRaceControl() {
  authenticateRC();
}

// Initialize Socket.IO connection for race control. Listen for state updates and
// rebuild the UI whenever the state changes.
function initializeRCSocket() {
  rcSocket = io();
  rcSocket.on('stateUpdate', (state) => {
    rcState = state;
    buildRaceControlUI();
  });
  rcSocket.on('connect', () => {
    console.log('Race Control connected');
  });
  rcSocket.on('disconnect', () => {
    console.log('Race Control disconnected');
  });
}

// Build the Race Control interface based on the current state.
function buildRaceControlUI() {
  const container = document.getElementById('raceControlContainer');
  container.innerHTML = '';
  if (timerIntervalId) {
    clearInterval(timerIntervalId);
    timerIntervalId = null;
  }

  updateRCTimer();
// Only start the ticking interval if the race is not finished
if (rcState.raceMode !== 'Finish') {
    timerIntervalId = setInterval(updateRCTimer, 1000);
}

  const currentRace = rcState.currentRace;

  // Choose the earliest race that was marked safe. Fallback to createdAt.
  let safeRace;
  if (rcState.upcomingRaces && rcState.upcomingRaces.length) {
    const safeRaces = rcState.upcomingRaces.filter(r => r.status === 'safe_to_start');
    if (safeRaces.length > 0) {
      safeRaces.sort((a, b) => {
        const aTime = a.safeMarkedAt || new Date(a.createdAt).getTime() || 0;
        const bTime = b.safeMarkedAt || new Date(b.createdAt).getTime() || 0;
        return aTime - bTime;
      });
      safeRace = safeRaces[0];
    }
  }

  if (!currentRace) {
    if (safeRace) {
      // Display the safe race
      const infoDiv = document.createElement('div');
      infoDiv.className = 'race-info';
      const driverList = safeRace.drivers
        .map((d) => `<li>${d.name} (Car ${d.carNumber})</li>`)
        .join('');
      infoDiv.innerHTML = `
        <h2>${safeRace.name}</h2>
        <p>Drivers:</p>
        <ul class="driver-list">${driverList}</ul>
        <button class="btn btn-primary start-button" onclick="startRace('${safeRace.id}')">Start Race</button>
      `;
      container.appendChild(infoDiv);
    } else {
      // No races ready
      const msg = document.createElement('div');
      msg.className = 'no-races';
      msg.textContent = 'No upcoming races';
      container.appendChild(msg);
    }
  } else {
    // Show the current race
    const race = currentRace;
    const infoDiv = document.createElement('div');
    infoDiv.className = 'race-info';
    const driverList = race.drivers
      .map((d) => `<li>${d.name} (Car ${d.carNumber})</li>`)
      .join('');
    infoDiv.innerHTML = `
      <h2>${race.name}</h2>
      <p>Drivers:</p>
      <ul class="driver-list">${driverList}</ul>
    `;
    // Timer display
    const timerDiv = document.createElement('div');
    timerDiv.id = 'timer';
    timerDiv.className = 'timer';
    infoDiv.appendChild(timerDiv);

    // Race mode indicator
    const modeLabel = document.createElement('div');
    modeLabel.className = 'race-mode-label';
    modeLabel.textContent = `Mode: ${rcState.raceMode}`;
    infoDiv.appendChild(modeLabel);

    if (rcState.raceMode !== 'Finish') {
      // Mode buttons: Safe/Hazard/Danger/Finish
      const modes = ['Safe', 'Hazard', 'Danger', 'Finish'];
      const btnContainer = document.createElement('div');
      btnContainer.className = 'mode-buttons';
      modes.forEach((m) => {
        const btn = document.createElement('button');
        btn.classList.add('btn');
        const modeClass = 'btn-' + m.toLowerCase();
        btn.classList.add(modeClass);
        btn.textContent = m;
        btn.onclick = () => changeRaceMode(m);
        if (rcState.raceMode === m) {
          btn.classList.add('active');
        }
        btnContainer.appendChild(btn);
      });
      infoDiv.appendChild(btnContainer);
    } else {
      // Race finished: allow ending session
      const endBtn = document.createElement('button');
      endBtn.className = 'btn btn-primary';
      endBtn.textContent = 'End Race Session';
      endBtn.onclick = endRace;
      infoDiv.appendChild(endBtn);
    }

    container.appendChild(infoDiv);

    // Update timer display every second
    updateRCTimer();
    timerIntervalId = setInterval(updateRCTimer, 1000);
  }
}

// Update the timer display
function updateRCTimer() {
  const timerEl = document.getElementById('timer');
  if (!timerEl || !rcState.raceEndTime) return;
  if (rcState.raceMode === 'Finish') {
    timerEl.textContent = '00:00';
    return;
}
  const remaining = rcState.raceEndTime - Date.now();
  if (remaining <= 0) {
    timerEl.textContent = '00:00';
  } else {
    const minutes = Math.floor(remaining / 60000);
    const seconds = Math.floor((remaining % 60000) / 1000);
    timerEl.textContent =
      `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
}

// Socket emitters
function startRace(id) {
  if (rcSocket) {
    rcSocket.emit('startRace', { raceId: id });
  }
}

function changeRaceMode(mode) {
  if (rcSocket) {
    rcSocket.emit('changeRaceMode', { mode });
  }
}

function endRace() {
  if (rcSocket) {
    rcSocket.emit('endRaceSession');
  }
}
