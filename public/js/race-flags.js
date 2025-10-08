// Race Flags JavaScript
let socket;
let raceState = {};

// Initialize when page loads
document.addEventListener('DOMContentLoaded', function() {
    initializeSocket();
});

// Socket.IO initialization
function initializeSocket() {
    socket = io();
    
    socket.on('stateUpdate', (state) => {
        raceState = state;
        updateFlagDisplay();
    });
    
    socket.on('raceStarted', (data) => {
        raceState = data.state;
        updateFlagDisplay();
    });
    
    socket.on('raceEnded', (data) => {
        raceState = data.state;
        updateFlagDisplay();
    });
    
    socket.on('raceModeChanged', (data) => {
        raceState = data.state;
        updateFlagDisplay();
    });
    
    // Request initial state
    socket.emit('requestState');
}

// Update the flag display
function updateFlagDisplay() {
    const safeFlag = document.getElementById('safeFlag');
    const hazardFlag = document.getElementById('hazardFlag');
    const dangerFlag = document.getElementById('dangerFlag');
    const finishFlag = document.getElementById('finishFlag');
    
    // Hide all flags initially
    safeFlag.classList.add('hidden');
    hazardFlag.classList.add('hidden');
    dangerFlag.classList.add('hidden');
    finishFlag.classList.add('hidden');
    
    // Determine which flag to show
    const mode = raceState.raceMode || 'Danger';
    
    switch (mode) {
        case 'Safe':
            safeFlag.classList.remove('hidden');
            setBackgroundColor('#00ff88');
            break;
        case 'Hazard':
            hazardFlag.classList.remove('hidden');
            setBackgroundColor('#ffaa00');
            break;
        case 'Danger':
            dangerFlag.classList.remove('hidden');
            setBackgroundColor('#ff4444');
            break;
        case 'Finish':
            finishFlag.classList.remove('hidden');
            setBackgroundColor('#ffffff');
            break;
        default:
            // Default to danger
            dangerFlag.classList.remove('hidden');
            setBackgroundColor('#ff4444');
            break;
    }
}

// Set background color with subtle gradient
function setBackgroundColor(color) {
    const body = document.body;
    
    switch (color) {
        case '#00ff88':
            body.style.background = 'linear-gradient(135deg, #00ff88 0%, #00cc6a 50%, #009955 100%)';
            break;
        case '#ffaa00':
            body.style.background = 'linear-gradient(135deg, #ffaa00 0%, #ff8800 50%, #cc6600 100%)';
            break;
        case '#ff4444':
            body.style.background = 'linear-gradient(135deg, #ff4444 0%, #cc0000 50%, #990000 100%)';
            break;
        case '#ffffff':
            body.style.background = 'linear-gradient(135deg, #f0f0f0 0%, #e0e0e0 50%, #d0d0d0 100%)';
            break;
        default:
            body.style.background = 'linear-gradient(135deg, #ff4444 0%, #cc0000 50%, #990000 100%)';
            break;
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

// Add smooth transitions when flags change
function addTransitionEffects() {
    const flags = document.querySelectorAll('.flag');
    flags.forEach(flag => {
        flag.style.transition = 'opacity 0.5s ease-in-out';
    });
}

// Initialize transition effects
document.addEventListener('DOMContentLoaded', function() {
    addTransitionEffects();
});

// Handle window resize to maintain full coverage
window.addEventListener('resize', function() {
    // Ensure flags always cover the full viewport
    const flags = document.querySelectorAll('.flag');
    flags.forEach(flag => {
        flag.style.width = '100vw';
        flag.style.height = '100vh';
    });
});

// Preload flag animations for smooth transitions
function preloadAnimations() {
    const style = document.createElement('style');
    style.textContent = `
        .flag {
            will-change: opacity, transform;
        }
        .flag-color, .flag-pattern {
            will-change: transform, filter;
        }
    `;
    document.head.appendChild(style);
}

// Initialize preloading
document.addEventListener('DOMContentLoaded', function() {
    preloadAnimations();
});
