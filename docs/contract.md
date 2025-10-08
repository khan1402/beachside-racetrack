# Socket.IO Contract - Beachside Racetrack System

This document defines the Socket.IO events, authentication, and data structures used across all interfaces in the Beachside Racetrack Management System.

## Authentication

### HTTP Endpoint: `/api/authenticate`
**Method:** POST
**Purpose:** Authenticate users before granting access to interfaces

**Request Payload:**
```json
{
  "interface": "front-desk" | "race-control" | "lap-line",
  "accessKey": "string"
}
```

**Response (Success):**
```json
{
  "success": true
}
```

**Response (Error):**
```json
{
  "success": false,
  "message": "Invalid access key. Please try again."
}
```

**Behavior:**
- **Correct key:** Immediate response (0ms delay)
- **Wrong key:** 500ms delay before error response (contract requirement)
- **Interface mapping:**
  - `front-desk` → `receptionist_key` environment variable
  - `race-control` → `safety_key` environment variable  
  - `lap-line` → `observer_key` environment variable

**Server Requirements:**
- Server refuses to start without all three environment variables set
- All keys must be configured before server initialization

## Data Structures

### Race Object
```json
{
  "id": "string",           // Unique race identifier (timestamp-based)
  "name": "string",         // Human-readable race name
  "drivers": [              // Array of driver objects
    {
      "id": "string",       // Unique driver identifier
      "name": "string",     // Driver name
      "carNumber": 1        // Car number (1-8)
    }
  ],
  "status": "string",       // "upcoming" | "safe_to_start" | "in_progress" | "finished"
  "createdAt": "string"     // ISO timestamp of race creation
}
```

### Global State Object
```json
{
  "upcomingRaces": [],      // Array of Race objects with status "upcoming"
  "currentRace": null,      // Race object currently in progress (or null)
  "raceMode": "string",     // "Safe" | "Hazard" | "Danger" | "Finish"
  "raceDuration": 600000    // Race duration in milliseconds (10 minutes)
}
```

## Socket.IO Events

### Connection Events

#### Event: `connection`
**Direction:** Client → Server (automatic)
**Trigger:** When client establishes Socket.IO connection
**Payload:** None
**Server Response:** Immediately sends `stateUpdate` with current global state

#### Event: `disconnect`
**Direction:** Client → Server (automatic)
**Trigger:** When client disconnects
**Payload:** None
**Server Response:** None (cleanup only)

---

### Race Management Events

#### Event: `addRace`
**Direction:** Client → Server
**Trigger:** User clicks "+ New Race" and submits form
**Payload:**
```json
{
  "name": "Morning Practice Session"
}
```

**Server Response:** Broadcasts `stateUpdate` to all clients
```json
{
  "upcomingRaces": [
    {
      "id": "1726154234567_abc123",
      "name": "Morning Practice Session",
      "drivers": [],
      "status": "upcoming",
      "createdAt": "2024-09-12T14:30:34.567Z"
    }
  ],
  "currentRace": null,
  "raceMode": "Danger",
  "raceDuration": 600000
}
```

#### Event: `deleteRace`
**Direction:** Client → Server
**Trigger:** User clicks "Delete" button on a race and confirms
**Payload:**
```json
{
  "raceId": "1726154234567_abc123"
}
```

**Server Response:** Broadcasts `stateUpdate` to all clients with race removed from `upcomingRaces` array

#### Event: `markSafeToStart`
**Direction:** Client → Server
**Trigger:** User clicks "Mark Safe to Start" and confirms
**Payload:**
```json
{
  "raceId": "1726154234567_abc123"
}
```

**Server Response:** Broadcasts `stateUpdate` to all clients with race status changed to "safe_to_start"
```json
{
  "upcomingRaces": [
    {
      "id": "1726154234567_abc123",
      "name": "Morning Practice Session",
      "drivers": [
        {
          "id": "1726154234890_def456",
          "name": "Ali",
          "carNumber": 1
        }
      ],
      "status": "safe_to_start",        // Status changed, but race remains in upcomingRaces
      "createdAt": "2024-09-12T14:30:34.567Z"
    }
  ],
  "currentRace": null,                  // No change to currentRace
  "raceMode": "Danger",
  "raceDuration": 600000
}
```

**Note:** The race remains in the `upcomingRaces` array with status "safe_to_start". Front Desk interface filters this out from display, but other interfaces can access it.

---

### Driver Management Events

#### Event: `addDriver`
**Direction:** Client → Server
**Trigger:** User clicks "+ Add Driver" and submits form
**Payload:**
```json
{
  "raceId": "1726154234567_abc123",
  "name": "Ali"
}
```

**Server Response (Success):** 
1. Emits `driverAdded` to requesting client (closes modal)
2. Broadcasts `stateUpdate` to all clients with updated race object

**Server Response (Error):** Emits `error` to requesting client only

*Possible error scenarios:*
```json
// Duplicate name (case-insensitive)
{ "message": "A driver with this name already exists in this race" }

// Maximum drivers reached
{ "message": "Maximum 8 drivers allowed per race" }

// Race not in upcoming status
{ "message": "Cannot add drivers to this race" }
```

#### Event: `updateDriver`
**Direction:** Client → Server
**Trigger:** User clicks "Edit" on driver, modifies name, and submits
**Payload:**
```json
{
  "raceId": "1726154234567_abc123",
  "driverId": "1726154234890_def456",
  "newName": "Sarah"
}
```

**Server Response (Success):**
1. Emits `driverUpdated` to requesting client (closes modal)
2. Broadcasts `stateUpdate` to all clients with updated driver name

**Server Response (Error):** Emits `editDriverError` to requesting client only

*Possible error scenarios:*
```json
// Duplicate name (case-insensitive, excluding current driver)
{ "message": "A driver with this name already exists in this race" }

// Race not in upcoming status
{ "message": "Cannot edit drivers for this race" }

// Driver not found
{ "message": "Driver not found" }
```

#### Event: `removeDriver`
**Direction:** Client → Server
**Trigger:** User clicks "Remove" on driver and confirms
**Payload:**
```json
{
  "raceId": "1726154234567_abc123",
  "driverId": "1726154234890_def456"
}
```

**Server Response:** Broadcasts `stateUpdate` to all clients with driver removed from race

**Note:** If race is not in "upcoming" status or driver is not found, the operation silently fails (no error emitted).

---

### State Synchronization Events

#### Event: `stateUpdate`
**Direction:** Server → All Clients (broadcast)
**Trigger:** After any state-changing operation
**Payload:** Complete global state object (never partial updates)
```json
{
  "upcomingRaces": [
    {
      "id": "1726154234567_abc123",
      "name": "Morning Practice Session",
      "drivers": [
        {
          "id": "1726154234890_def456",
          "name": "Ali",
          "carNumber": 1
        },
        {
          "id": "1726154235123_ghi789",
          "name": "Sarah",
          "carNumber": 2
        }
      ],
      "status": "upcoming",
      "createdAt": "2024-09-12T14:30:34.567Z"
    }
  ],
  "currentRace": null,
  "raceMode": "Danger",
  "raceDuration": 600000
}
```

**Critical:** This event ALWAYS contains the complete global state object, never partial updates. This ensures all interfaces stay perfectly synchronized.

---

### Error Events

#### Event: `error`
**Direction:** Server → Specific Client
**Trigger:** Driver addition validation failures (`addDriver` event)
**Payload:**
```json
{
  "message": "A driver with this name already exists in this race"
}
```

#### Event: `editDriverError`
**Direction:** Server → Specific Client  
**Trigger:** Driver edit validation failures (`updateDriver` event)
**Payload:**
```json
{
  "message": "Cannot edit drivers for this race"
}
```

#### Event: `driverAdded`
**Direction:** Server → Specific Client
**Trigger:** Successful driver addition (`addDriver` event)
**Payload:** None (used to close modal)

#### Event: `driverUpdated`
**Direction:** Server → Specific Client
**Trigger:** Successful driver name update (`updateDriver` event)
**Payload:** None (used to close modal)

**Important:** Error handling is event-specific:
- `addDriver` errors → `error` event
- `updateDriver` errors → `editDriverError` event
- Success operations → `driverAdded` / `driverUpdated` events

---

## Integration Guidelines

### For Front Desk Interface
- Listen for `stateUpdate` to show upcoming races
- **Important:** Front Desk filters `upcomingRaces` to only show races with `status === "upcoming"`
- Races with `status === "safe_to_start"` are hidden from Front Desk but remain in the data
- Emit race and driver management events as documented above

### For Race Control Interface
- Listen for `stateUpdate` to access races with `status === "safe_to_start"`
- Emit race control events (start race, change flags, etc.)
- Update `raceMode` field in global state
- Move races from `upcomingRaces` to `currentRace` when starting

### For Lap-line Tracker Interface
- Listen for `stateUpdate` to show current race drivers
- Emit lap timing events when cars cross the line
- Update driver lap times and positions

### For Public Display Interfaces
- Listen for `stateUpdate` for real-time updates
- Display upcoming races, current race, leaderboards
- No need to emit events (read-only interfaces)

### Consistency Rules

1. **Always use complete state updates:** The `stateUpdate` event always contains the full global state
2. **Maintain object structure:** Race and driver objects always have the same shape
3. **Status transitions:** Races move through: `upcoming` → `safe_to_start` → `in_progress` → `finished`
4. **Car number assignment:** Always sequential 1-8, automatically assigned
5. **Unique identifiers:** All IDs are timestamp-based strings for consistency
6. **Error handling:** Validation errors are sent only to the requesting client

### Example Client Implementation

```javascript
// Initialize Socket.IO connection
const socket = io();

// Listen for state updates
socket.on('stateUpdate', (state) => {
  // Update UI with new state
  updateRacesList(state.upcomingRaces);
  updateCurrentRace(state.currentRace);
  updateRaceMode(state.raceMode);
});

// Add a new race
function addRace(raceName) {
  socket.emit('addRace', { name: raceName });
}

// Add a driver
function addDriver(raceId, driverName) {
  socket.emit('addDriver', { raceId, name: driverName });
}

// Handle errors
socket.on('error', (error) => {
  showErrorMessage(error.message);
});
```

This contract ensures all interfaces can communicate seamlessly while maintaining data consistency across the entire racetrack system.

