// Race Countdown JavaScript
let socket;
let raceState = {};
let countdownTimer = null;

// Initialize when page loads
document.addEventListener('DOMContentLoaded', function() {
    initializeSocket();
});

// Socket.IO initialization
function initializeSocket() {
    socket = io();
    
    socket.on('stateUpdate', (state) => {
        raceState = state;
        updateCountdownDisplay();
    });
    
    socket.on('raceStarted', (data) => {
        raceState = data.state;
        updateCountdownDisplay();
        startCountdownTimer();
    });
    
    socket.on('raceEnded', (data) => {
        raceState = data.state;
        updateCountdownDisplay();
        stopCountdownTimer();
    });
    
    socket.on('raceModeChanged', (data) => {
        raceState = data.state;
        if (raceState.raceMode === 'Finish') {
            stopCountdownTimer();
        }
       updateCountdownDisplay();
    });
    
    // Request initial state
    socket.emit('requestState');
}

// Update the countdown display
function updateCountdownDisplay() {
    const noRaceMessage = document.getElementById('noRaceMessage');
    const countdownDisplay = document.getElementById('countdownDisplay');
    const raceFinishedMessage = document.getElementById('raceFinishedMessage');
    
    // Hide all sections initially
    noRaceMessage.classList.add('hidden');
    countdownDisplay.classList.add('hidden');
    raceFinishedMessage.classList.add('hidden');
    
    if (!raceState.currentRace) {
        // No active race
        showNoRaceMessage();
        return;
    }
    
    if (raceState.raceMode === 'Finish') {
       // Race finished (whether or not endTime exists)
       stopCountdownTimer();
       const timerDisplay = document.getElementById('timerDisplay');
       if (timerDisplay) timerDisplay.textContent = '00:00';
       showRaceFinishedMessage();
       return;
   }
    
    // Active race
    showCountdownDisplay();
}

// Show no race message
function showNoRaceMessage() {
    const noRaceMessage = document.getElementById('noRaceMessage');
    noRaceMessage.classList.remove('hidden');
}

// Show race finished message
function showRaceFinishedMessage() {
    const raceFinishedMessage = document.getElementById('raceFinishedMessage');
    raceFinishedMessage.classList.remove('hidden');
}

// Show countdown display
function showCountdownDisplay() {
    const countdownDisplay = document.getElementById('countdownDisplay');
    const raceName = document.getElementById('raceName');
    
    countdownDisplay.classList.remove('hidden');
    raceName.textContent = raceState.currentRace.name;
    
    updateRaceStatus();
    startCountdownTimer();
}

// Start the countdown timer
function startCountdownTimer() {
    if (countdownTimer) {
        clearInterval(countdownTimer);
    }
    
    updateTimer();
    countdownTimer = setInterval(updateTimer, 100); // Update every 100ms for smooth countdown
}

// Stop the countdown timer
function stopCountdownTimer() {
    if (countdownTimer) {
        clearInterval(countdownTimer);
        countdownTimer = null;
    }
}

// Update the timer display
function updateTimer() {
    const timerDisplay = document.getElementById('timerDisplay');
    
if (!raceState.currentRace || !raceState.raceStartTime) {
    if (timerDisplay.textContent !== '00:00') {
        timerDisplay.textContent = '00:00';
    }
    stopCountdownTimer(); // freezes the timer at 00:00
    return;
}

    
    const now = Date.now();
    const elapsed = now - raceState.raceStartTime; // how many ms passed
    const remaining = Math.max(0, raceState.raceDuration - elapsed); // returns the bigger of the two numbers (0 or value).
    
    if (remaining === 0) {
        timerDisplay.textContent = '00:00';
        timerDisplay.className = 'timer-display critical';
        stopCountdownTimer();
        return;
    }
    
    const minutes = Math.floor(remaining / 60000);
    const seconds = Math.floor((remaining % 60000) / 1000); // remainder after removing full minutes.
    
    // Update timer display
    timerDisplay.textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    
    // Update timer styling based on remaining time
    updateTimerStyling(remaining);
}

// Update timer styling based on remaining time
function updateTimerStyling(remaining) {
    const timerDisplay = document.getElementById('timerDisplay');
    const totalDuration = raceState.raceDuration || 600000; // Default 10 minutes
    const remainingPercentage = (remaining / totalDuration) * 100;
    
    // Remove existing classes
    timerDisplay.classList.remove('warning', 'critical');
    
    if (remainingPercentage <= 10) {
        // Last 10% - critical (red, fast pulse)
        timerDisplay.classList.add('critical');
    } else if (remainingPercentage <= 25) {
        // Last 25% - warning (yellow, medium pulse)
        timerDisplay.classList.add('warning');
    }
    // Otherwise, keep default green styling
}

// Update race status display
function updateRaceStatus() {
    const statusIndicator = document.getElementById('statusIndicator');
    const statusText = document.getElementById('statusText');
    
    if (!raceState.currentRace) {
        statusIndicator.className = 'status-indicator danger';
        statusText.textContent = 'NO RACE';
        statusText.className = 'status-text danger';
        return;
    }
    
    const mode = raceState.raceMode || 'Danger';
    const modeClass = mode.toLowerCase();
    
    statusIndicator.className = `status-indicator ${modeClass}`;
    statusText.textContent = getStatusText(mode);
    statusText.className = `status-text ${modeClass}`;
}

// Get status text based on race mode
function getStatusText(mode) {
    switch (mode) {
        case 'Safe':
            return 'RACE IN PROGRESS';
        case 'Hazard':
            return 'CAUTION - SLOW DOWN';
        case 'Danger':
            return 'DANGER - STOP';
        case 'Finish':
            return 'RACE FINISHED';
        default:
            return 'UNKNOWN STATUS';
    }
}

// Toggle fullscreen mode
function toggleFullscreen() {
    if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(err => {
            console.log(`Error attempting to enable fullscreen: ${err.message}`);
        });
    } else {
        document.exitFullscreen();
    }
}

// Handle fullscreen changes
document.addEventListener('fullscreenchange', function() {
    const btn = document.getElementById('fullscreenBtn');
    if (document.fullscreenElement) {
        btn.innerHTML = '<span class="fullscreen-icon">⛶</span>Exit Fullscreen';
    } else {
        btn.innerHTML = '<span class="fullscreen-icon">⛶</span>Fullscreen';
    }
});

// Handle keyboard shortcuts
document.addEventListener('keydown', function(event) {
    if (event.key === 'F11') {
        event.preventDefault();
        toggleFullscreen();
    }
    if (event.key === 'Escape' && document.fullscreenElement) {
        document.exitFullscreen();
    }
});

// Handle visibility change (pause timer when tab is not visible)
document.addEventListener('visibilitychange', function() {
    if (document.hidden) {
        // Tab is hidden, we could pause the timer here if needed
        // For now, we'll keep it running for accuracy
    } else {
        // Tab is visible again, ensure timer is accurate
        if (raceState.currentRace && countdownTimer) {
            updateTimer();
        }
    }
});
