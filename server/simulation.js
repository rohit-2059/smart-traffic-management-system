// JavaScript Traffic Simulation Engine
class Vehicle {
  constructor(id, emergency = false) {
    this.id = id;
    this.emergency = emergency;
    this.spawnTime = Date.now();
  }
}

class Lane {
  constructor(name) {
    this.name = name;
    this.queue = [];
    this.lastGreenTime = Date.now();
    this.waitStartTime = Date.now();
    this.isWaiting = false;
  }

  hasEmergency() {
    return this.queue.some((v) => v.emergency);
  }

  getWaitTimeMs() {
    if (!this.isWaiting || this.queue.length === 0) return 0;
    return Date.now() - this.waitStartTime;
  }

  startWaiting() {
    if (!this.isWaiting && this.queue.length > 0) {
      this.isWaiting = true;
      this.waitStartTime = Date.now();
    }
  }

  stopWaiting() {
    this.isWaiting = false;
    this.lastGreenTime = Date.now();
  }

  getNextEmergencyVehicle() {
    return this.queue.find((v) => v.emergency) || null;
  }
}

class TrafficSystem {
  constructor() {
    this.lanes = {
      north: new Lane("north"),
      south: new Lane("south"),
      east: new Lane("east"),
      west: new Lane("west"),
    };

    this.currentGreenLane = "north";
    this.lastDecisionTime = Date.now();
    this.lastVehiclePassTime = Date.now();
    this.nextVehicleId = 1;

    // Statistics
    this.totalVehiclesPassed = 0;
    this.emergencyVehiclesPassed = 0;
    this.totalWaitTime = 0;

    // Constants
    this.DECISION_CYCLE_MS = 5000; // 5 seconds
    this.VEHICLE_PASS_INTERVAL_MS = 250; // 4 vehicles/second
    this.MAX_WAIT_TIME_MS = 60000; // 60 seconds
    this.SIGNIFICANT_QUEUE_DIFF = 3; // Minimum difference to switch lanes

    // Set initial state
    this.lanes[this.currentGreenLane].stopWaiting();
    Object.keys(this.lanes).forEach((name) => {
      if (name !== this.currentGreenLane) {
        this.lanes[name].startWaiting();
      }
    });
  }

  addVehicle(laneName, emergency = false) {
    if (this.lanes[laneName]) {
      const vehicle = new Vehicle(this.nextVehicleId++, emergency);
      this.lanes[laneName].queue.push(vehicle);

      if (laneName !== this.currentGreenLane) {
        this.lanes[laneName].startWaiting();
      }

      this.logAction(
        "add_vehicle",
        laneName,
        emergency ? "emergency" : "regular"
      );
    }
  }

  clearAll() {
    Object.values(this.lanes).forEach((lane) => {
      lane.queue = [];
      lane.isWaiting = false;
    });
    this.logAction("clear_all", "all", "reset");
  }

  step() {
    const now = Date.now();

    // Check for emergency vehicles first
    const emergencyLane = this.findEmergencyLane();
    if (emergencyLane && emergencyLane !== this.currentGreenLane) {
      this.switchToLane(emergencyLane, "emergency_detected");
    }

    // Process vehicle passage (every 250ms)
    if (now - this.lastVehiclePassTime >= this.VEHICLE_PASS_INTERVAL_MS) {
      this.passVehicle();
      this.lastVehiclePassTime = now;
    }

    // Decision cycle (every 5 seconds)
    if (now - this.lastDecisionTime >= this.DECISION_CYCLE_MS) {
      this.makeDecision();
      this.lastDecisionTime = now;
    }
  }

  getState() {
    const state = {
      currentGreen: this.currentGreenLane,
      queues: {},
      emergencies: {},
      waitTimes: {},
      vehicleDetails: {}, // Add detailed vehicle information
      stats: {
        totalPassed: this.totalVehiclesPassed,
        emergencyPassed: this.emergencyVehiclesPassed,
        avgWaitTime:
          this.totalVehiclesPassed > 0
            ? Math.floor(this.totalWaitTime / this.totalVehiclesPassed)
            : 0,
      },
    };

    Object.keys(this.lanes).forEach((name) => {
      const lane = this.lanes[name];
      state.queues[name] = lane.queue.length;
      state.emergencies[name] = lane.hasEmergency();
      state.waitTimes[name] = lane.getWaitTimeMs();

      // Add detailed vehicle information for visualization
      state.vehicleDetails[name] = lane.queue.map((vehicle) => ({
        id: vehicle.id,
        emergency: vehicle.emergency,
        waitTime: Date.now() - vehicle.spawnTime,
      }));
    });

    return state;
  }

  findEmergencyLane() {
    for (const [name, lane] of Object.entries(this.lanes)) {
      if (lane.hasEmergency()) {
        return name;
      }
    }
    return null;
  }

  switchToLane(laneName, reason) {
    if (laneName === this.currentGreenLane) return;

    // Stop current green lane waiting timer
    this.lanes[this.currentGreenLane].startWaiting();

    // Switch to new lane
    this.currentGreenLane = laneName;
    this.lanes[this.currentGreenLane].stopWaiting();

    this.logAction("switch", laneName, reason);
  }

  makeDecision() {
    // Check for fairness violations (max 60s wait)
    for (const [name, lane] of Object.entries(this.lanes)) {
      if (
        name !== this.currentGreenLane &&
        lane.getWaitTimeMs() > this.MAX_WAIT_TIME_MS &&
        lane.queue.length > 0
      ) {
        this.switchToLane(name, "fairness_timeout");
        return;
      }
    }

    // If current lane is empty, switch to busiest lane
    if (this.lanes[this.currentGreenLane].queue.length === 0) {
      const busiestLane = this.findBusiestLane();
      if (busiestLane && busiestLane !== this.currentGreenLane) {
        this.switchToLane(busiestLane, "current_empty");
        return;
      }
    }

    // Check for load balancing
    const busiestLane = this.findBusiestLane();
    if (busiestLane && busiestLane !== this.currentGreenLane) {
      const currentQueueSize = this.lanes[this.currentGreenLane].queue.length;
      const busiestQueueSize = this.lanes[busiestLane].queue.length;

      if (busiestQueueSize - currentQueueSize >= this.SIGNIFICANT_QUEUE_DIFF) {
        this.switchToLane(busiestLane, "load_balancing");
        return;
      }
    }
  }

  findBusiestLane() {
    let busiest = "";
    let maxSize = 0;

    for (const [name, lane] of Object.entries(this.lanes)) {
      if (lane.queue.length > maxSize) {
        maxSize = lane.queue.length;
        busiest = name;
      }
    }

    return busiest;
  }

  passVehicle() {
    const greenLane = this.lanes[this.currentGreenLane];
    if (greenLane.queue.length === 0) return;

    // Priority to emergency vehicles
    const emergencyVehicle = greenLane.getNextEmergencyVehicle();
    if (emergencyVehicle) {
      // Calculate wait time
      const waitTime = Date.now() - emergencyVehicle.spawnTime;
      this.totalWaitTime += waitTime;

      // Remove emergency vehicle from queue
      const index = greenLane.queue.indexOf(emergencyVehicle);
      greenLane.queue.splice(index, 1);

      this.totalVehiclesPassed++;
      this.emergencyVehiclesPassed++;
      this.logAction("pass_emergency", this.currentGreenLane, "priority");
    } else if (greenLane.queue.length > 0) {
      // Pass regular vehicle (FIFO)
      const vehicle = greenLane.queue.shift();
      const waitTime = Date.now() - vehicle.spawnTime;
      this.totalWaitTime += waitTime;

      this.totalVehiclesPassed++;
      this.logAction("pass_vehicle", this.currentGreenLane, "regular");
    }
  }

  logAction(action, lane, reason) {
    const timestamp = new Date().toLocaleTimeString();
    const queues = {};
    Object.keys(this.lanes).forEach((name) => {
      queues[name] = this.lanes[name].queue.length;
    });

    console.log(
      `[${timestamp}] action=${action} lane=${lane} reason=${reason} green=${
        this.currentGreenLane
      } queues=${JSON.stringify(queues)}`
    );
  }
}

module.exports = { TrafficSystem, Vehicle, Lane };
