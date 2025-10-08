// Simplified Leader Board for Socket.IO Testing
console.log('=== LEADER BOARD SIMPLE VERSION LOADED ===');

let socket;
let raceState = {};

// Initialize immediately when script loads
console.log('Initializing Socket.IO...');
socket = io();

// Basic connection events
socket.on('connect', () => {
    console.log('✅ SOCKET CONNECTED!');
    console.log('Socket ID:', socket.id);
    
    // Request initial state immediately
    console.log('Requesting initial state...');
    socket.emit('requestState');
});

socket.on('disconnect', () => {
    console.log('❌ SOCKET DISCONNECTED!');
});

socket.on('connect_error', (error) => {
    console.log('🚨 CONNECTION ERROR:', error);
});

// All possible events
socket.on('stateUpdate', (state) => {
    console.log('📡 RECEIVED stateUpdate:', state);
    raceState = state;
    updateDisplay();
});

socket.on('lapRecorded', (data) => {
    console.log('🏁 RECEIVED lapRecorded:', data);
    raceState = data.state;
    updateDisplay();
});

socket.on('raceStarted', (data) => {
    console.log('🚦 RECEIVED raceStarted:', data);
    raceState = data.state;
    updateDisplay();
});

socket.on('raceModeChanged', (data) => {
    console.log('🚩 RECEIVED raceModeChanged:', data);
    raceState = data.state;
    updateDisplay();
});

socket.on('raceEnded', (data) => {
    console.log('🏆 RECEIVED raceEnded:', data);
    raceState = data.state;
    updateDisplay();
});

// Catch any other events
socket.onAny((eventName, ...args) => {
    console.log('📨 RECEIVED EVENT:', eventName, args);
});

// Simple display update
function updateDisplay() {
    console.log('🔄 UPDATING DISPLAY with state:', raceState);
    
    const raceName = document.getElementById('raceName');
    const leaderboardBody = document.getElementById('leaderboardBody');
    
    if (!raceState.currentRace) {
        console.log('No current race');
        if (raceName) raceName.textContent = 'No Active Race';
        return;
    }
    
    console.log('Current race:', raceState.currentRace.name);
    console.log('Drivers:', raceState.currentRace.drivers);
    
    if (raceName) {
        raceName.textContent = raceState.currentRace.name;
    }
    
    if (leaderboardBody) {
        // Clear existing content
        leaderboardBody.innerHTML = '';
        
        // Add drivers
        raceState.currentRace.drivers.forEach((driver, index) => {
            const row = document.createElement('div');
            row.className = 'driver-row';
            row.innerHTML = `
                <div class="position">${index + 1}</div>
                <div class="driver-name">${driver.name}</div>
                <div class="car-number">${driver.carNumber}</div>
                <div class="lap-count">${driver.currentLap || 0}</div>
                <div class="best-time">${driver.fastestLapTime ? formatTime(driver.fastestLapTime) : '--:--'}</div>
            `;
            leaderboardBody.appendChild(row);
        });
    }
}

function formatTime(ms) {
    const seconds = (ms / 1000).toFixed(2);
    return `0:${seconds.padStart(5, '0')}`;
}

// Add test button
setTimeout(() => {
    const testBtn = document.createElement('button');
    testBtn.textContent = 'TEST CONNECTION';
    testBtn.style.position = 'fixed';
    testBtn.style.top = '10px';
    testBtn.style.right = '10px';
    testBtn.style.zIndex = '9999';
    testBtn.style.backgroundColor = 'red';
    testBtn.style.color = 'white';
    testBtn.style.padding = '10px';
    testBtn.onclick = () => {
        console.log('🧪 TEST BUTTON CLICKED');
        console.log('Socket connected:', socket.connected);
        console.log('Socket ID:', socket.id);
        socket.emit('requestState');
    };
    document.body.appendChild(testBtn);
}, 1000);

console.log('=== LEADER BOARD SIMPLE VERSION READY ===');
