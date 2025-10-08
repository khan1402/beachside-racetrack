# Beachside Racetrack Management System

A comprehensive real-time race management system for Beachside Racetrack, built with Node.js, Express, and Socket.IO. This system provides complete race management capabilities from driver registration to live race monitoring and public displays.

## 🚀 Quick Start

### Prerequisites
- Node.js (v14 or higher)
- npm

### Installation & Setup

1. **Navigate to the project directory:**
   ```bash
   cd racetrack-debug
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Set required environment variables:**
   ```bash
   export receptionist_key=8ded6076
   export observer_key=662e0f6c
   export safety_key=a2d393bc
   ```

4. **Start the server:**
   ```bash
   # Production mode (10-minute races)
   npm start
   
   # Development mode (1-minute races for testing)
   npm run dev
   ```

5. **Access the system interfaces:**
   - **Interface Directory (Landing Page):** `http://localhost:3000/`  
     _Tip: from phones/tablets on your LAN use_ `http://<your-ip>:3000/`
   - **Front Desk:** `http://localhost:3000/front-desk`
   - **Race Control:** `http://localhost:3000/race-control`
   - **Lap-line Tracker:** `http://localhost:3000/lap-line-tracker`
   - **Leader Board:** `http://localhost:3000/leader-board`
   - **Next Race Display:** `http://localhost:3000/next-race`
   - **Race Countdown:** `http://localhost:3000/race-countdown`
   - **Race Flags:** `http://localhost:3000/race-flags`

## 🏁 System Overview

The Beachside Racetrack Management System consists of multiple integrated interfaces:

### Staff Interfaces (Authentication Required)
- **Front Desk** - Race and driver management
- **Race Control** - Safety official controls
- **Lap-line Tracker** - Observer lap timing

### Public Display Interfaces (No Authentication)
- **Leader Board** - Live race standings
- **Next Race Display** - Upcoming race information
- **Race Countdown** - Race timer display
- **Race Flags** - Flag status indicators

## 📋 User Guide

### 🏢 Front Desk Interface

**Access:** `http://localhost:3000/front-desk`  
**Authentication:** Receptionist key: `8ded6076`

#### Purpose
The Front Desk interface is used by reception staff to manage race sessions and driver registrations.

#### Key Features

**Race Session Management:**
1. **Create New Race:** Click "+ New Race" and enter a descriptive name
2. **View Races:** All upcoming races display in the left panel with driver counts
3. **Delete Race:** Click "Delete" next to any upcoming race to remove it

**Driver Management:**
1. **Add Drivers:** Select a race, click "+ Add Driver", enter name
2. **Edit Drivers:** Click "Edit" next to driver name to modify
3. **Remove Drivers:** Click "Remove" to delete a driver from the race
4. **Auto Car Assignment:** Drivers automatically get car numbers 1-8

**Race Preparation:**
1. **Mark Safe to Start:** When race has drivers, click "Mark Safe to Start"
2. **Lock Editing:** Once marked safe, driver editing becomes disabled
3. **Hand-off to Race Control:** Race becomes available for Race Control to start

**Business Rules:**
- Maximum 8 drivers per race
- Unique driver names only (case-insensitive)
- Real-time updates across all connected clients

### 🚦 Race Control Interface

**Access:** `http://localhost:3000/race-control`  
**Authentication:** Safety key: `a2d393bc`

#### Purpose
Used by Safety Officials to control active races and manage race safety conditions.

#### Key Features

**Race Management:**
1. **Start Race:** Select a race marked "safe to start" and click "Start Race"
2. **Monitor Progress:** View live race timer and driver standings
3. **End Session:** When race is finished, click "End Race Session"

**Safety Controls:**
1. **Safe Mode:** Green flag - normal racing conditions
2. **Hazard Mode:** Yellow flag - caution, reduced speed
3. **Danger Mode:** Red flag - stop racing immediately
4. **Finish Mode:** Checkered flag - race completed

**Race Information:**
- Live race timer showing remaining time
- Current race mode with visual indicators
- Driver list with current positions
- Race duration (10 minutes default)

### 📊 Lap-line Tracker Interface

**Access:** `http://localhost:3000/lap-line-tracker`  
**Authentication:** Observer key: `662e0f6c`

#### Purpose
Used by track observers to record lap completions and timing data.

#### Key Features

**Lap Recording:**
1. **Car Number Buttons:** Click car number (1-8) when driver crosses finish line
2. **Lap Counting:** System automatically increments lap count for each driver
3. **Timing:** Records lap times and calculates fastest lap for each driver
4. **Real-time Updates:** Lap data immediately updates Leader Board

**Display Information:**
- Current race name and timer
- Car number buttons for active drivers
- Visual feedback when lap is recorded
- Race mode indicator

**Usage Instructions:**
1. Wait for race to start from Race Control
2. Watch for cars crossing the finish line
3. Click corresponding car number button immediately
4. System handles all timing and lap counting automatically

### 🏆 Leader Board (Public Display)

**Access:** `http://localhost:3000/leader-board`  
**Authentication:** None required

#### Purpose
Public display showing live race standings and information.

#### Features

**Race Information:**
- Current race name
- Live race timer (countdown format)
- Race mode with colored flag indicator

**Driver Standings:**
- Position (1st, 2nd, 3rd, etc.)
- Driver name
- Car number
- Current lap count
- Best lap time

**Visual Elements:**
- Gold highlighting for 1st place
- Silver highlighting for 2nd place
- Bronze highlighting for 3rd place
- Real-time updates without flickering
- Fullscreen mode support (F11 or button)

**No Active Race:**
- Shows "No Active Race" message
- Displays waiting message for next race

### 📅 Next Race Display

**Access:** `http://localhost:3000/next-race`  
**Authentication:** None required

#### Purpose
Public display showing information about upcoming races.

#### Features

**Upcoming Race Information:**
- Next race name
- List of registered drivers
- Driver count
- Race preparation status

**Display States:**
- Shows next upcoming race when available
- "No upcoming races" message when queue is empty
- Real-time updates when races are added/modified

### ⏱️ Race Countdown

**Access:** `http://localhost:3000/race-countdown`  
**Authentication:** None required

#### Purpose
Large format timer display for public viewing during active races.

#### Features

**Timer Display:**
- Large, easy-to-read countdown timer
- Shows remaining race time in MM:SS format
- Updates every second during active races

**Race Information:**
- Current race name
- Race mode indicator
- Visual styling optimized for distance viewing

**Display States:**
- Active countdown during races
- "No Active Race" when no race in progress
- "00:00" when race time expires

### 🏁 Race Flags Display

**Access:** `http://localhost:3000/race-flags`  
**Authentication:** None required

#### Purpose
Large format flag status display for drivers and spectators.

#### Features

**Flag Indicators:**
- **Green Flag (Safe):** Normal racing conditions
- **Yellow Flag (Hazard):** Caution, reduced speed
- **Red Flag (Danger):** Stop racing immediately
- **Checkered Flag (Finish):** Race completed

**Visual Design:**
- Large, clear flag graphics
- High contrast colors for visibility
- Text labels for each flag status
- Real-time updates from Race Control

## 🔧 Technical Specifications

### System Architecture
- **Backend:** Node.js with Express.js web server
- **Real-time Communication:** Socket.IO for bidirectional events
- **Frontend:** Vanilla JavaScript with responsive CSS
- **Authentication:** Environment variable-based access keys
- **Data Storage:** In-memory state management

### Contract Compliance
- **Environment Variables:** `receptionist_key`, `observer_key`, `safety_key`
- **Race Duration:** 10 minutes (600 seconds) default
- **Car Numbers:** Automatic assignment 1-8
- **Race Modes:** Safe, Hazard, Danger, Finish
- **Authentication Delay:** 500ms delay for incorrect keys

### Real-time Features
- **Multi-client Synchronization:** All interfaces update simultaneously
- **Event-driven Architecture:** Socket.IO events for all state changes
- **Live Updates:** Race progress, lap times, and standings update in real-time
- **Connection Management:** Automatic reconnection handling

### Security Features
- **Access Control:** Role-based authentication for staff interfaces
- **Input Validation:** Server-side validation for all user inputs
- **CORS Support:** Configured for cross-origin requests
- **Error Handling:** Comprehensive validation and user feedback

## 🧪 Testing Workflow

### Complete System Test

1. **Setup Environment:**
   ```bash
   export receptionist_key=8ded6076
   export observer_key=662e0f6c
   export safety_key=a2d393bc
   npm start
   ```

2. **Front Desk Operations:**
   - Access Front Desk with receptionist key
   - Create a new race session
   - Add 3-4 drivers to the race
   - Mark race as "Safe to Start"

3. **Race Control Operations:**
   - Access Race Control with safety key
   - Start the race that was marked safe
   - Change race modes (Safe → Hazard → Danger → Safe)
   - Monitor race timer countdown

4. **Lap-line Tracker Operations:**
   - Access Lap-line Tracker with observer key
   - Record laps by clicking car number buttons
   - Verify lap counts increment correctly

5. **Public Display Verification:**
   - Check Leader Board shows live standings
   - Verify Next Race shows upcoming races
   - Confirm Race Countdown displays timer
   - Check Race Flags shows current mode

6. **Race Completion:**
   - Wait for race timer to reach 00:00 or set mode to "Finish"
   - End race session from Race Control
   - Verify all displays update to show no active race

### Multi-client Testing
- Open multiple browser windows/tabs
- Verify all interfaces update simultaneously
- Test with different users on different devices

## 📡 Socket.IO Events

The system uses Socket.IO for real-time communication. Key events include:

### Client → Server Events
- `addRace` - Create new race session
- `addDriver` - Add driver to race
- `startRace` - Begin race session
- `recordLap` - Record lap completion
- `changeRaceMode` - Update race safety mode
- `endRaceSession` - Complete race

### Server → Client Events
- `stateUpdate` - Complete system state
- `raceStarted` - Race has begun
- `lapRecorded` - Lap completion recorded
- `raceModeChanged` - Safety mode updated

For detailed event specifications, see: **[docs/contract.md](docs/contract.md)**

## 🔮 System Workflow

### Typical Race Day Flow

1. **Pre-Race Setup (Front Desk):**
   - Create race sessions for the day
   - Register drivers as they arrive
   - Mark races as safe to start when ready

2. **Race Execution (Race Control):**
   - Start races when conditions are safe
   - Monitor race progress and safety
   - Adjust race modes as needed
   - End races when complete

3. **Live Monitoring (Lap-line Tracker):**
   - Record lap completions in real-time
   - Track driver progress and timing
   - Provide data for live standings

4. **Public Information (Display Interfaces):**
   - Show live race standings and timing
   - Display upcoming race information
   - Provide clear race status indicators
   - Keep spectators informed

## 🛠️ Development & Deployment

### Development Mode
```bash
npm run dev  # 1-minute races for testing
```

### Production Mode
```bash
npm start    # 10-minute races
```

### Environment Configuration
Create a `.env` file with:
```
receptionist_key=8ded6076
observer_key=662e0f6c
safety_key=a2d393bc
RACE_DURATION_MINUTES=10
PORT=3000
```

## 🏗️ Architecture

### Server Components
- **Express.js:** Web server and API endpoints
- **Socket.IO:** Real-time bidirectional communication
- **CORS:** Cross-origin resource sharing support
- **Environment Variables:** Secure configuration management

### Client Components
- **Vanilla JavaScript:** No framework dependencies
- **Socket.IO Client:** Real-time event handling
- **Responsive CSS:** Mobile-friendly interface
- **Modal Dialogs:** User-friendly form interactions

### Data Structure
```javascript
raceState = {
  upcomingRaces: [
    {
      id: "unique_id",
      name: "Race Name",
      drivers: [
        {
          id: "driver_id",
          name: "Driver Name",
          carNumber: 1,
          currentLap: 0,
          fastestLapTime: null,
          lastLapTimestamp: null
        }
      ],
      status: "upcoming" | "safe_to_start" | "in_progress" | "finished",
      createdAt: "ISO_timestamp"
    }
  ],
  currentRace: null,
  previousRace: null,
  raceMode: "Danger", // Safe, Hazard, Danger, Finish
  raceDuration: 600000, // 10 minutes in milliseconds
  raceStartTime: null,
  raceEndTime: null
}
```

## 📝 License

This project is part of the Beachside Racetrack Management System.

---

**Ready to race!** 🏎️ The complete racetrack management system is fully functional and ready for production use.
