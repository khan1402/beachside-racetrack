// Leader Board JavaScript
let socket;
let raceState = {};
let raceTimer = null;
let lastDriverOrder = []; // Track previous driver order to minimize DOM changes

// Initialize when page loads
document.addEventListener('DOMContentLoaded', function() {
    initializeSocket();
});

// Socket.IO initialization
function initializeSocket() {
    console.log('Leader Board: Initializing Socket.IO connection...');
    socket = io();
    
    socket.on('stateUpdate', (state) => {
        console.log('Leader Board: Received stateUpdate', state);
        console.log('Leader Board: Current race data:', state.currentRace);
        raceState = state;
        updateLeaderBoard();
    });
    
    socket.on('raceStarted', (data) => {
        console.log('Leader Board: Received raceStarted', data);
        raceState = data.state;
        updateLeaderBoard();
        startRaceTimer();
    });
    
    socket.on('raceEnded', (data) => {
        console.log('Leader Board: Received raceEnded', data);
        raceState = data.state;
        updateLeaderBoard();
        stopRaceTimer();
    });
    
    socket.on('lapRecorded', (data) => {
        console.log('Leader Board: Received lapRecorded', data);
        raceState = data.state;
        updateLeaderBoard();
    });
    
    socket.on('raceModeChanged', (data) => {
    raceState = data.state;
    updateLeaderBoard(); // instead of just updateFlagStatus()
    });

    
    socket.on('connect', () => {
        console.log('Leader Board: Socket connected');
    });
    
    socket.on('disconnect', () => {
        console.log('Leader Board: Socket disconnected');
    });
    
    // Request initial state
    socket.emit('requestState');
    

}

// Update the leader board display
function updateLeaderBoard() {
    console.log('Leader Board: updateLeaderBoard called with raceState:', raceState);
    const raceName = document.getElementById('raceName');
    const leaderboardBody = document.getElementById('leaderboardBody');
    const noRaceMessage = document.getElementById('noRaceMessage');
    
    if (!raceState.currentRace) {
        // No active race
        if (raceName) {
            raceName.textContent = 'No Active Race';
        }
        if (leaderboardBody) {
            // Only clear if not already showing no race message
            const currentNoRaceMsg = leaderboardBody.querySelector('.no-race-message');
            if (!currentNoRaceMsg) {
                leaderboardBody.innerHTML = '';
                if (noRaceMessage) {
                    leaderboardBody.appendChild(noRaceMessage);
                    noRaceMessage.classList.remove('hidden');
                }
            }
        }
        updateFlagStatus();
        stopRaceTimer(); // Stop timer when no race
        lastDriverOrder = []; // Reset driver order tracking
        return;
    }
    
    // Active race
    if (noRaceMessage) {
        noRaceMessage.classList.add('hidden');
    }
    if (raceName) {
        raceName.textContent = raceState.currentRace.name;
    }
    
    // Handle timer based on race mode
    if (raceState.raceMode === 'Finish') {
    stopRaceTimer();  // clears the interval if running
    updateTimer();    // forces display to show 00:00
    } else if (!raceTimer && raceState.raceStartTime) {
    startRaceTimer();
    }

    
    // Sort drivers by best lap time (fastest first), then by lap count (most laps first)
    console.log('Leader Board: Raw driver data:', raceState.currentRace.drivers);
    // makes a shallow copy of the drivers array so we don’t change the original.
    // sort that copy using custom rules.
    // a negative number → means a comes before b zero → they’re equal a positive number → means a comes after b
    const sortedDrivers = [...raceState.currentRace.drivers].sort((a, b) => {
        // If both have lap times, sort by fastest time
        if (a.fastestLapTime && b.fastestLapTime) {
            return a.fastestLapTime - b.fastestLapTime;
        }
        // If only one has a lap time, they go first
        if (a.fastestLapTime && !b.fastestLapTime) return -1;
        if (!a.fastestLapTime && b.fastestLapTime) return 1;
        
        // If neither has lap times, sort by lap count
        return (b.currentLap || 0) - (a.currentLap || 0);
    });
    console.log('Leader Board: Sorted drivers:', sortedDrivers);
    
    // Update rows without flickering using efficient DOM diffing
    if (leaderboardBody) {
        updateDriverRowsEfficient(leaderboardBody, sortedDrivers);
    }
    
    updateFlagStatus();
}

// Efficient update function that prevents flickering by using DOM diffing
function updateDriverRowsEfficient(leaderboardBody, sortedDrivers) {
    // Create current driver order array for comparison
    const currentDriverOrder = sortedDrivers.map(driver => driver.name);
    
    // Check if order has changed significantly
    const orderChanged = !arraysEqual(currentDriverOrder, lastDriverOrder);
    // If the driver order has not changed 
        // and the number of rows already matches the number of drivers, 
        // then we don’t need to rebuild rows — we can just update the existing rows in place.
    if (!orderChanged && leaderboardBody.children.length === sortedDrivers.length) {  
        const existingRows = Array.from(leaderboardBody.querySelectorAll('.driver-row'));
        existingRows.forEach((row, index) => {
            if (index < sortedDrivers.length) {
                updateExistingRowInPlace(row, sortedDrivers[index], index + 1);
            }
        });
    } else {
        // Order has changed or different number of drivers, need to reorganize
        updateDriverRowsWithReordering(leaderboardBody, sortedDrivers);
    }
    
    // Update the last known order
    lastDriverOrder = [...currentDriverOrder];
}

// Update rows when reordering is needed (minimizes DOM manipulation)
function updateDriverRowsWithReordering(leaderboardBody, sortedDrivers) {
    const existingRows = Array.from(leaderboardBody.querySelectorAll('.driver-row'));
    const existingRowMap = new Map();
    
    // Map existing rows by driver name
    existingRows.forEach(row => {
        const driverName = row.querySelector('.driver-name')?.textContent;
        if (driverName) {
            existingRowMap.set(driverName, row); // when we’re reorganizing rows, we can instantly fetch the correct row for a driver
        }
    });
    
    // Create document fragment to minimize reflows
    const fragment = document.createDocumentFragment();
    
    // Build the new order using existing elements where possible
    sortedDrivers.forEach((driver, index) => {
        const existingRow = existingRowMap.get(driver.name);
        
        if (existingRow) {
            // Update existing row and add to fragment
            updateExistingRowInPlace(existingRow, driver, index + 1);
            fragment.appendChild(existingRow);
        } else {
            // Create new row for new driver
            const newRow = createDriverRow(driver, index + 1);
            fragment.appendChild(newRow);
        }
    });
    
    // Replace all content at once to minimize DOM manipulation
    leaderboardBody.innerHTML = '';
    leaderboardBody.appendChild(fragment);
}

// Update an existing row's data in place without removing from DOM
function updateExistingRowInPlace(row, driver, position) {
    // Update position
    const posEl = row.querySelector('.position');
    if (posEl && posEl.textContent !== position.toString()) {
        posEl.textContent = position;
    }
    
    // giving special styles (colors, highlights) to the top 3 drivers
    const newClasses = ['driver-row'];
    // If the driver is in the top 3, add a special class to mark gold, silver, or bronze. 
    // Otherwise, just keep them as a normal driver row.
    if (position === 1) newClasses.push('first-place');
    else if (position === 2) newClasses.push('second-place');
    else if (position === 3) newClasses.push('third-place');
    
    const currentClasses = row.className.split(' ');
    const newClassString = newClasses.join(' ');
    if (currentClasses.join(' ') !== newClassString) {
        row.className = newClassString;
    }
    
    // Update car number
    const carEl = row.querySelector('.car-number');
    if (carEl && carEl.textContent !== driver.carNumber.toString()) {
        carEl.textContent = driver.carNumber;
    }
    
    // Update lap count
    const lapEl = row.querySelector('.lap-count');
    const lapCount = (driver.currentLap || 0).toString();
    if (lapEl && lapEl.textContent !== lapCount) {
        lapEl.textContent = lapCount;
    }
    
    // Update best time
    const timeEl = row.querySelector('.best-time');
    const bestTime = driver.fastestLapTime ? formatLapTime(driver.fastestLapTime) : '--:--';
    if (timeEl && timeEl.textContent !== bestTime) {
        timeEl.textContent = bestTime;
    }
}

// Utility function to compare arrays
function arraysEqual(a, b) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
        if (a[i] !== b[i]) return false;
    }
    return true;
}



// Create a driver row element
function createDriverRow(driver, position) {
    const row = document.createElement('div');
    row.className = 'driver-row';
    
    // Add position-based styling
    if (position === 1) row.classList.add('first-place');
    else if (position === 2) row.classList.add('second-place');
    else if (position === 3) row.classList.add('third-place');
    
    // Format lap time
    const bestTime = driver.fastestLapTime ? formatLapTime(driver.fastestLapTime) : '--:--';
    const lapCount = driver.currentLap || 0;
    
    row.innerHTML = `
        <div class="position">${position}</div>
        <div class="driver-name">${driver.name}</div>
        <div class="car-number">${driver.carNumber}</div>
        <div class="lap-count">${lapCount}</div>
        <div class="best-time">${bestTime}</div>
    `;
    
    return row;
}

// Update flag status display
function updateFlagStatus() {
    const flagIndicator = document.getElementById('flagIndicator');
    const flagText = document.getElementById('flagText');
    // No active race
    if (!raceState.currentRace) {
        if (flagIndicator.className !== 'flag-indicator danger') {
            flagIndicator.className = 'flag-indicator danger';
        }
        if (flagText.textContent !== 'DANGER') {
            flagText.textContent = 'DANGER';
        }
        return;
    }
    // There is an active race
    const mode = raceState.raceMode || 'Danger';
    const newClassName = `flag-indicator ${mode.toLowerCase()}`;
    const newText = mode.toUpperCase();
    
    if (flagIndicator.className !== newClassName) {
        flagIndicator.className = newClassName;
    }
    if (flagText.textContent !== newText) {
        flagText.textContent = newText;
    }
}

// Start the race timer
function startRaceTimer() {
    if (raceTimer) clearInterval(raceTimer);
    updateTimer(); // update display once

    // avoid creating a new interval if finished
    if (
        raceState.raceMode === 'Finish' ||
        !raceState.currentRace ||
        !raceState.raceStartTime
    ) {
        return;
    }
    raceTimer = setInterval(updateTimer, 1000);
}

// Stop the race timer
function stopRaceTimer() {
    if (raceTimer) {
        clearInterval(raceTimer);
        raceTimer = null;
    }
}

// Update the race timer display
function updateTimer() {
    
     const timerElement = document.getElementById('raceTimer');
    // // When the race has been marked as finished, freeze the timer at 00:00 and stop updating
    if (raceState.raceMode === 'Finish') {
        timerElement.textContent = '00:00';
        stopRaceTimer(); // stop the interval
        return;
    }
    
    const now = Date.now();
    const elapsed = now - raceState.raceStartTime;
    const remaining = Math.max(0, raceState.raceDuration - elapsed); // Math.max(0, …) to make sure it never goes below 0.
    
    if (remaining === 0) {
        if (timerElement.textContent !== '00:00') {
            timerElement.textContent = '00:00';
        }
        stopRaceTimer();
        return;
    }
    const minutes = Math.floor(remaining / 60000);
    const seconds = Math.floor((remaining % 60000) / 1000);
    const newTime = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    
    if (timerElement.textContent !== newTime) {
        timerElement.textContent = newTime;
    }
}

// Format lap time in MM:SS.mmm format
function formatLapTime(milliseconds) {
    const totalSeconds = milliseconds / 1000;
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = Math.floor(totalSeconds % 60);
    const ms = Math.floor((milliseconds % 1000) / 10); // Get centiseconds
    
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}.${ms.toString().padStart(2, '0')}`;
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
