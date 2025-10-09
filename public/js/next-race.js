// Next Race JavaScript (flicker-free)
// -----------------------------------

let socket;
let raceState = {};

// Track what's currently shown so we only rerender when it changes
let lastView = { section: null, raceId: null, status: null, driversSig: '' };
const sigDrivers = (drivers = []) =>
  (drivers || []).map(d => `${d.name}:${d.carNumber}`).join('|');

// Initialize when page loads
document.addEventListener('DOMContentLoaded', function () {
  initializeSocket();

  // optional: wire fullscreen button if present
  const fsBtn = document.getElementById('fullscreenBtn');
  if (fsBtn) fsBtn.addEventListener('click', toggleFullscreen);
});

// Socket.IO initialization
function initializeSocket() {
  socket = io();

  socket.on('stateUpdate', (state) => {
    raceState = state;
    updateNextRaceDisplay(); // will no-op if nothing relevant changed
  });

  socket.on('raceSafeToStart', (data) => {
    raceState = data.state;
    updateNextRaceDisplay();
  });

  // Request initial state
  socket.emit('requestState');
}

// ---- Rendering -------------------------------------------------------------

function updateNextRaceDisplay() {
  const noRaceMessage = document.getElementById('noRaceMessage');
  const raceInfo      = document.getElementById('raceInfo');
  const raceEndedMsg  = document.getElementById('raceEndedMessage');

  // A) "Race just ended" banner
  if (raceState.lastRaceEnded) {
    if (lastView.section !== 'ended') {
      noRaceMessage?.classList.add('hidden');
      raceInfo?.classList.add('hidden');
      raceEndedMsg?.classList.remove('hidden');
      lastView = { section: 'ended', raceId: null, status: null, driversSig: '' };
    }
    return;
  }

  // B) Determine which race to show next
  const nextRace = findNextRace();

  // No upcoming race
  if (!nextRace) {
    if (lastView.section !== 'noRace') {
      raceInfo?.classList.add('hidden');
      raceEndedMsg?.classList.add('hidden');
      noRaceMessage?.classList.remove('hidden');
      lastView = { section: 'noRace', raceId: null, status: null, driversSig: '' };
    }
    return; // If lastView.section === 'noRace', then this if is false → the block is skipped.
  }

  // C) Only re-render if what we show has actually changed
  const driversSig = sigDrivers(nextRace.drivers);
  const unchanged =
    lastView.section === 'race' &&
    lastView.raceId === nextRace.id &&
    lastView.status === nextRace.status &&
    lastView.driversSig === driversSig;

  if (unchanged) return; // nothing meaningful changed; avoid flicker

  // Switch sections once, then render the content
  noRaceMessage?.classList.add('hidden');
  raceEndedMsg?.classList.add('hidden');
  raceInfo?.classList.remove('hidden');

  showRaceInfo(nextRace);
  lastView = { section: 'race', raceId: nextRace.id, status: nextRace.status, driversSig };
}

// Decide which race to display:
//  - If there’s a current race running, show the first upcoming race,
//    preferring any that are 'safe_to_start'.
//  - If no current race, show the first upcoming race (again prefer 'safe_to_start' if present).
function findNextRace() {
  const upcoming = raceState.upcomingRaces || [];
  if (upcoming.length === 0) return null;

  const safe = upcoming.find(r => r.status === 'safe_to_start');
  if (safe) return safe;

  return upcoming[0]; // Otherwise, return the first race
}

// Section helpers ------------------------------------------------------------

// Fill the race info card
function showRaceInfo(race) {
  const raceInfo    = document.getElementById('raceInfo');
  const raceName    = document.getElementById('raceName');
  const driversGrid = document.getElementById('driversGrid');
  const instructions = document.getElementById('instructions');

  raceInfo?.classList.remove('hidden');
  if (raceName) raceName.textContent = race.name || '';

  // Clear and rebuild drivers
  if (driversGrid) {
    driversGrid.innerHTML = '';
    if (race.drivers && race.drivers.length > 0) {
      race.drivers.forEach(d => driversGrid.appendChild(createDriverCard(d)));
    } else {
      const noDrivers = document.createElement('div');
      noDrivers.className = 'no-drivers-message';
      noDrivers.innerHTML = `
        <div style="text-align:center;padding:40px;color:#ccc;font-size:1.5rem;">
          No drivers registered yet
        </div>`;
      driversGrid.appendChild(noDrivers);
    }
  }

  updateInstructions(race);
}

// Create a driver card element
function createDriverCard(driver) {
  const card = document.createElement('div');
  card.className = 'driver-card';
  card.innerHTML = `
    <div class="car-number">CAR ${driver.carNumber}</div>
    <div class="driver-name">${driver.name}</div>
    <div class="car-label">Car ${driver.carNumber}</div>
  `;
  return card;
}

function isRaceCurrentlyRunning() {
  // If the server still has a currentRace object, treat it as running.
  // (When the Safety Official ends the session, currentRace should become null.)
  return !!raceState.currentRace; // If there is a race currently stored in raceState.currentRace, return true (yes, a race is running).
}

// Update instructions area (banner) based on race status
function updateInstructions(race) {
  const instructions = document.getElementById('instructions');
  const instructionText = document.querySelector('.instruction-text');
  if (!instructions || !instructionText) return;

  const running = isRaceCurrentlyRunning();

  if (race.status === 'safe_to_start') {
    if (running) {
      // A race is still on track → be-on-standby wording (not "immediately")
      instructionText.textContent =
        "You're up next. Please stand by near the paddock; we'll call you as soon as the current race ends.";
      instructions.style.background  = 'rgba(0, 255, 136, 0.12)';
      instructions.style.borderColor = 'rgba(0, 255, 136, 0.35)';
      instructions.style.animation   = 'glow 2s ease-in-out infinite alternate';
    } else {
      // No race running (session ended) → now we can ask them to proceed immediately
      instructionText.textContent =
        'Your race is ready! Please proceed to the paddock immediately.';
      instructions.style.background  = 'rgba(0, 255, 136, 0.2)';
      instructions.style.borderColor = 'rgba(0, 255, 136, 0.5)';
      instructions.style.animation   = 'urgentGlow 1s ease-in-out infinite alternate';
    }
  } else {
    // Not safe_to_start yet → general waiting message
    instructionText.textContent =
      'Please proceed to the paddock when your race is called.';
    instructions.style.background  = 'rgba(0, 255, 136, 0.1)';
    instructions.style.borderColor = 'rgba(0, 255, 136, 0.3)';
    instructions.style.animation   = 'glow 2s ease-in-out infinite alternate';
  }
}

// Fullscreen toggle (used by big-screen displays)
function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen().catch(() => {});
  } else {
    document.exitFullscreen().catch(() => {});
  }
}

// Little style helper used by updateInstructions()
const style = document.createElement('style');
style.textContent = `
  @keyframes urgentGlow {
    from {
      box-shadow: 0 0 20px rgba(0,255,136,.3);
      transform: scale(1);
    }
    to {
      box-shadow: 0 0 40px rgba(0,255,136,.6);
      transform: scale(1.02);
    }
  }
`;
document.head.appendChild(style);
