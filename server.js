const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

// [Persist] File-system utilities for saving/loading state
const fs = require('fs');
const fsp = fs.promises;

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// Check for required environment variables (contract requirement)
const requiredEnvVars = ['receptionist_key', 'observer_key', 'safety_key'];
const missingVars = requiredEnvVars.filter(varName => !process.env[varName]);

if (missingVars.length > 0) {
  console.error('Error: Missing required environment variables:');
  missingVars.forEach(varName => {
    console.error(`  - ${varName}`);
  });
  console.error('\nPlease set these environment variables before starting the server.');
  console.error('Example:');
  console.error('export receptionist_key=8ded6076');
  console.error('export observer_key=662e0f6c');
  console.error('export safety_key=a2d393bc');
  console.error('npm start');
  process.exit(1);
}

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Authentication endpoint (contract requirement: 500ms delay for wrong keys)
app.post('/api/authenticate', (req, res) => {
  const { interface: interfaceType, accessKey } = req.body;
  
  let expectedKey;
  switch (interfaceType) {
    case 'front-desk':
      expectedKey = process.env.receptionist_key;
      break;
    case 'race-control':
      expectedKey = process.env.safety_key;
      break;
    case 'lap-line':
      expectedKey = process.env.observer_key;
      break;
    default:
      return res.json({ success: false, message: 'Invalid interface' });
  }
  
  // Contract requirement: 500ms delay for wrong keys
  const delay = accessKey === expectedKey ? 0 : 500; // If the accessKey is equal to the expectedKey, then delay should be 0;
  
  setTimeout(() => {
    if (accessKey === expectedKey) {
      res.json({ success: true });
    } else {
      res.json({ success: false, message: 'Invalid access key. Please try again.' });
    }
  }, delay);
});

// Routes
// Serve the Front Desk interface
app.get('/front-desk', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'front-desk.html'));
});

// Serve the Race Control interface
app.get('/race-control', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'race-control.html'));
});

// Serve the Lap-line Tracker interface
app.get('/lap-line-tracker', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'lap-line-tracker.html'));
});

// Serve the Leader Board interface (public display)
app.get('/leader-board', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'leader-board.html'));
});

app.get('/leader-board-test', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'leader-board-test.html'));
});

// Serve the Next Race interface (public display)
app.get('/next-race', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'next-race.html'));
});

// Serve the Race Countdown interface (public display)
app.get('/race-countdown', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'race-countdown.html'));
});

// Serve the Race Flags interface (public display)
app.get('/race-flags', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'race-flags.html'));
});

// [Persist] Paths and helpers for saving state to disk
const DATA_DIR = path.join(__dirname, 'data');
const STATE_FILE = path.join(DATA_DIR, 'state.json');

async function ensureDataDir() {
  try { await fsp.mkdir(DATA_DIR, { recursive: true }); } catch {}
}

let saveTimer = null;
async function saveStateNow() {
  await ensureDataDir();
  // Only persist plain data (no intervals/functions)
  await fsp.writeFile(STATE_FILE, JSON.stringify(raceState, null, 2), 'utf8');
}
function saveStateDebounced() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { saveStateNow().catch(console.error); }, 150);
}
async function loadStateIfPresent() {
  try {
    const buf = await fsp.readFile(STATE_FILE, 'utf8'); // Wait here until the file is fully read before continuing.
    const data = JSON.parse(buf);

    // [Persist] Copy known keys EXCEPT 'raceDuration' (let env decide)
    for (const k of Object.keys(raceState)) { // Give me a list of all the property names inside raceState.
      if (k === 'raceDuration') continue;     // <-- don't take duration from saved file
      if (k in data) raceState[k] = data[k];
    }

    // [Persist] If an env override is provided, apply it now
    const envMinutes = parseInt(process.env.RACE_DURATION_MINUTES, 10);
    if (!Number.isNaN(envMinutes) && envMinutes > 0) {
      raceState.raceDuration = envMinutes * 60 * 1000;
    }

    console.log('[Persist] State loaded from disk');
  } catch {
    // No prior state; start fresh
    console.log('[Persist] No saved state found, starting fresh');
  }
}

// Global state management
const raceState = {
  upcomingRaces: [],
  currentRace: null,
  previousRace: null,
  raceMode: 'Danger',
  raceDuration: (process.env.RACE_DURATION_MINUTES || 10) * 60 * 1000,
  raceStartTime: null,
  raceEndTime: null
};
let raceTimerInterval = null;

// [Persist] Recreate the ticking timer if a race was running when the server restarts
function startRaceTimerIfNeeded() {
  if (!raceState.currentRace || !raceState.raceStartTime) return;

  if (raceTimerInterval) {
    clearInterval(raceTimerInterval);
    raceTimerInterval = null;
  }
  const now = Date.now();
  if (raceState.raceEndTime && now >= raceState.raceEndTime) {
    // The race already elapsed while we were down → push to Finish
    raceState.raceMode = 'Finish';
    broadcastStateUpdate(); // this will also persist
    console.log('[Persist] Race already elapsed during downtime; moved to Finish');
    return;
  }
  raceTimerInterval = setInterval(() => {
    if (raceState.raceMode === 'Finish' || !raceState.currentRace) {
      clearInterval(raceTimerInterval);
      raceTimerInterval = null;
      return;
    }
    const t = Date.now();
    if (raceState.raceEndTime && t >= raceState.raceEndTime) {
      raceState.raceMode = 'Finish';
      broadcastStateUpdate();
    } else {
      broadcastStateUpdate();
    }
  }, 1000);
  console.log('[Persist] Timer resumed after restart');
}

// Utility functions
function generateUniqueId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}
function broadcastStateUpdate() {
  io.emit('stateUpdate', raceState);
  // [Persist] Save to disk on every state change
  saveStateDebounced();
}

// Socket.IO connection handling
io.on('connection', (socket) => { // Whenever any new client connects, run this function for that client.
  console.log('Client connected:', socket.id);
  // Send current state to newly connected client
  socket.emit('stateUpdate', raceState);
  
  // Handle explicit state requests
  socket.on('requestState', () => {
    socket.emit('stateUpdate', raceState);
  });
  
  // Race management events
  socket.on('addRace', (data) => {
    const newRace = {
      id: generateUniqueId(),
      name: data.name,
      drivers: [],
      status: 'upcoming',
      createdAt: new Date().toISOString() //sort races by creation time
    };
    raceState.upcomingRaces.push(newRace);
    broadcastStateUpdate();
    console.log('Race added:', data.name);
  });
  
  socket.on('deleteRace', (data) => {
    const raceIndex = raceState.upcomingRaces.findIndex(race => race.id === data.raceId);
    if (raceIndex !== -1) {
      const deletedRace = raceState.upcomingRaces.splice(raceIndex, 1)[0];
      broadcastStateUpdate();
      console.log('Race deleted:', deletedRace.name);
    }
  });
  
  // Driver management events
  // Driver management — ADD (accept explicit carNumber and validate)
socket.on('addDriver', (data) => {
  const race = raceState.upcomingRaces.find(race => race.id === data.raceId);
  if (!race || race.status !== 'upcoming') {
    socket.emit('error', { message: 'Cannot add drivers to this race' });
    return;
  }
  if (race.drivers.length >= 8) {
    socket.emit('error', { message: 'Maximum 8 drivers allowed per race' });
    return;
  }
  const name = String(data.name || '').trim();
  if (!name) {
    socket.emit('error', { message: 'Please enter a driver name' });
    return;
  }
  const dupName = race.drivers.find(d => d.name.toLowerCase() === name.toLowerCase());
  if (dupName) {
    socket.emit('error', { message: 'A driver with this name already exists in this race' });
    return;
  }

  // carNumber: use provided value if valid & free, else pick next free
  let n = parseInt(data.carNumber, 10);
  if (!n || n < 1) {
    // turns the list of used cars into a Set, which makes it quick to check if a number is already used.
    const used = new Set(race.drivers.map(d => d.carNumber));
    n = 1; while (used.has(n)) n++; // Stop when you find a number that’s not in the used set.
  }
  // double-check to make sure no two drivers have the same car number.
  if (race.drivers.some(d => d.carNumber === n)) {
    socket.emit('error', { message: `Car ${n} is already assigned.` });
    return;
  }

  const newDriver = { id: generateUniqueId(), name, carNumber: n };
  race.drivers.push(newDriver);

  broadcastStateUpdate();
  socket.emit('driverAdded');
  console.log('Driver added:', name, 'to race:', race.name, 'car', n);
});
  
  // Driver management — UPDATE (rename and/or reassign car)
socket.on('updateDriver', (data) => {
  const race = raceState.upcomingRaces.find(race => race.id === data.raceId);
  if (!race || race.status !== 'upcoming') {
    socket.emit('editDriverError', { message: 'Cannot edit drivers for this race' });
    return;
  }
  const driver = race.drivers.find(d => d.id === data.driverId);
  if (!driver) {
    socket.emit('editDriverError', { message: 'Driver not found' });
    return;
  }

  const newName = String(data.newName || '').trim();
  if (!newName) {
    socket.emit('editDriverError', { message: 'Please enter a driver name' });
    return;
  }
  const nameClash = race.drivers.find(d =>
    d.id !== driver.id && d.name.toLowerCase() === newName.toLowerCase()
  );
  if (nameClash) {
    socket.emit('editDriverError', { message: 'A driver with this name already exists in this race' });
    return;
  }
  // this block is the car-number editing logic that runs when the Front Desk edits a driver’s info.
  if (typeof data.newCarNumber !== 'undefined') {
    const n = parseInt(data.newCarNumber, 10);
    if (!n || n < 1) {
      socket.emit('editDriverError', { message: 'Please choose a valid car number' });
      return;
    }
    const carClash = race.drivers.find(d => d.id !== driver.id && d.carNumber === n);
    if (carClash) {
      socket.emit('editDriverError', { message: `Car ${n} is already assigned.` });
      return;
    }
    driver.carNumber = n;
  }

  driver.name = newName;

  broadcastStateUpdate();
  socket.emit('driverUpdated');
  console.log('Driver updated:', newName, 'in race:', race.name);
});
  
  socket.on('removeDriver', (data) => {
    const race = raceState.upcomingRaces.find(race => race.id === data.raceId);
    if (!race || race.status !== 'upcoming') return;
    const driverIndex = race.drivers.findIndex(driver => driver.id === data.driverId);
    if (driverIndex !== -1) {
      const removedDriver = race.drivers.splice(driverIndex, 1)[0];
      broadcastStateUpdate();
      console.log('Driver removed:', removedDriver.name, 'from race:', race.name);
    }
  });
  
  // Mark safe to start
socket.on('markSafeToStart', (data) => {
  // Reset any existing safe race back to 'upcoming'
  // Because only one race at a time can be marked as “safe to start.”
  raceState.upcomingRaces.forEach(r => {
    if (r.status === 'safe_to_start') {
      r.status = 'upcoming';
      if (r.safeMarkedAt) delete r.safeMarkedAt;
    }
  });

  const race = raceState.upcomingRaces.find(race => race.id === data.raceId);
  if (!race) return;

  // Mark this race safe and timestamp it
  race.status = 'safe_to_start';
  race.safeMarkedAt = Date.now();

  broadcastStateUpdate();
  console.log('Race marked safe to start:', race.name);
});

  // Start race
  socket.on('startRace', (data) => {
    const { raceId } = data;
    if (raceState.currentRace) return;
    const idx = raceState.upcomingRaces.findIndex(
      r => r.id === raceId && r.status === 'safe_to_start'
    );
    if (idx === -1) return;
    const race = raceState.upcomingRaces.splice(idx, 1)[0];
    race.status = 'in_progress';
    raceState.currentRace = race;
    raceState.raceMode = 'Safe';
    raceState.raceStartTime = Date.now();
    raceState.raceEndTime = Date.now() + raceState.raceDuration;
    // Initialize lap tracking fields
    // creates a new drivers array where every driver keeps their old info plus these new properties for lap tracking.
    raceState.currentRace.drivers = raceState.currentRace.drivers.map(driver => ({
      ...driver,
      currentLap: 0,
      fastestLapTime: null,
      lastLapTimestamp: null
    }));
    if (raceTimerInterval) {
      clearInterval(raceTimerInterval);
      raceTimerInterval = null;
    }
    broadcastStateUpdate();
    // Emit specific raceStarted event
    io.emit('raceStarted', { 
      state: raceState, 
      raceName: race.name,
      drivers: race.drivers 
    });
    // The server checks if the race is still running.
    // If yes → it broadcasts the updated state every second.
    raceTimerInterval = setInterval(() => {
      if (raceState.raceMode === 'Finish' || !raceState.currentRace) {
        clearInterval(raceTimerInterval);
        raceTimerInterval = null;
        return;
      }
      const now = Date.now();
      if (raceState.raceEndTime && now >= raceState.raceEndTime) {
        raceState.raceMode = 'Finish';
        broadcastStateUpdate();
      } else {
        broadcastStateUpdate();
      }
    }, 1000);
    console.log('Race started:', race.name);
  });

  // Change race mode
  socket.on('changeRaceMode', (data) => {
    const { mode } = data;
    if (!raceState.currentRace) return;
    if (raceState.raceMode === 'Finish') return;
    const validModes = ['Safe', 'Hazard', 'Danger', 'Finish'];
    if (!validModes.includes(mode)) return;
    raceState.raceMode = mode;
    broadcastStateUpdate();
    // Emit specific raceModeChanged event
    io.emit('raceModeChanged', { 
      state: raceState, 
      mode: mode 
    });
    console.log('Race mode changed to:', mode);
  });

  // End race session
  socket.on('endRaceSession', () => {
    if (!raceState.currentRace) return;
    if (raceState.raceMode !== 'Finish') return;
    raceState.currentRace.status = 'finished';
    raceState.previousRace = raceState.currentRace;
    raceState.currentRace = null;
    raceState.raceMode = 'Danger';
    raceState.raceStartTime = null;
    raceState.raceEndTime = null;
    if (raceTimerInterval) {
      clearInterval(raceTimerInterval);
      raceTimerInterval = null;
    }
    broadcastStateUpdate();
    console.log('Race session ended');
  });

  // Lap-line Observer: record lap crossing
  socket.on('recordLap', ({ carNumber }) => {
    if (!raceState.currentRace) return;
    const driver = raceState.currentRace.drivers.find(d => d.carNumber === carNumber);
    if (!driver) return;
    const now = Date.now();
    if (!driver.lastLapTimestamp) {
      driver.currentLap = 1;
      driver.lastLapTimestamp = now;
    } else {
      const lapTime = now - driver.lastLapTimestamp;
      if (!driver.fastestLapTime || lapTime < driver.fastestLapTime) {
        driver.fastestLapTime = lapTime;
      }
      driver.currentLap += 1;
      driver.lastLapTimestamp = now;
    }
    broadcastStateUpdate();
    // Emit specific lapRecorded event for real-time updates
    io.emit('lapRecorded', { 
      state: raceState, 
      carNumber: carNumber, 
      driver: driver.name,
      lapCount: driver.currentLap,
      lapTime: driver.fastestLapTime 
    });
    console.log(`Lap recorded for ${driver.name} (Car ${carNumber}): Lap ${driver.currentLap}`);
  });

  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
});

// [Persist] Load previous state from disk and resume race timer (if needed) before starting the server
loadStateIfPresent()
  .then(() => { startRaceTimerIfNeeded(); })
  .catch(err => console.error('[Persist] Failed to load state:', err));

// [Persist] Save one last time on clean shutdown
async function gracefulExit(code = 0) {
  try {
    if (raceTimerInterval) clearInterval(raceTimerInterval);
    await saveStateNow();
  } catch (e) {
    console.error('Failed to save state on exit:', e);
  } finally {
    process.exit(code);
  }
}
process.on('SIGINT', () => gracefulExit(0));
process.on('SIGTERM', () => gracefulExit(0));
process.on('uncaughtException', (err) => {
  console.error('Uncaught exception:', err);
  gracefulExit(1);
});

// Start server
const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Race duration: ${raceState.raceDuration / 1000} seconds`);
  console.log('Environment variables loaded:');
  console.log(`  receptionist_key: ${process.env.receptionist_key ? 'Set' : 'Not set'}`);
  console.log(`  observer_key: ${process.env.observer_key ? 'Set' : 'Not set'}`);
  console.log(`  safety_key: ${process.env.safety_key ? 'Set' : 'Not set'}`);
});
