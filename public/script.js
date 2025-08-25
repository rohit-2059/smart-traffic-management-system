// Smart Traffic Management System - Frontend JavaScript
class TrafficDashboard {
  constructor() {
    this.socket = io();
    this.autoMode = false;
    this.currentState = null;
    this.logs = [];
    this.vehicleVisuals = {
      north: [],
      south: [],
      east: [],
      west: [],
    };

    this.initializeEventListeners();
    this.setupSocketHandlers();
    this.updateSystemStatus("connecting");
    this.startAmbientTraffic();
  }

  initializeEventListeners() {
    // Auto mode toggle
    document.getElementById("auto-toggle").addEventListener("click", () => {
      this.toggleAutoMode();
    });

    // Clear log button
    document
      .querySelector(".log-controls .btn")
      .addEventListener("click", () => {
        this.clearLog();
      });
  }

  setupSocketHandlers() {
    // Connection events
    this.socket.on("connect", () => {
      console.log("Connected to server");
      this.updateSystemStatus("running");
      this.addLog("Connected to traffic management server", "info");
    });

    this.socket.on("disconnect", () => {
      console.log("Disconnected from server");
      this.updateSystemStatus("stopped");
      this.addLog("Disconnected from server", "error");
    });

    // State updates
    this.socket.on("stateUpdate", (state) => {
      this.updateTrafficState(state);
    });

    // Statistics updates
    this.socket.on("stats", (stats) => {
      this.updateStatistics(stats);
    });

    // Auto mode updates
    this.socket.on("autoMode", (data) => {
      this.updateAutoModeUI(data.enabled);
    });

    // Log messages
    this.socket.on("log", (data) => {
      this.addLog(data.message, "info");
    });

    // Error messages
    this.socket.on("error", (data) => {
      this.addLog(data.message, "error");
    });
  }

  updateSystemStatus(status) {
    const indicator = document.getElementById("status-indicator");
    const text = document.getElementById("status-text");

    indicator.className = `status-${status}`;

    switch (status) {
      case "running":
        text.textContent = "System Running";
        break;
      case "stopped":
        text.textContent = "System Stopped";
        break;
      case "connecting":
        text.textContent = "Connecting...";
        break;
    }
  }

  updateTrafficState(state) {
    this.currentState = state;

    // Update traffic lights
    this.updateTrafficLights(state.currentGreen);

    // Update queue counts and visuals
    this.updateQueueCountsAndVisuals(state.queues);

    // Update wait times
    this.updateWaitTimes(state.waitTimes);

    // Update emergency indicators
    this.updateEmergencyIndicators(state.emergencies);

    // Update current green lane indicator
    this.updateCurrentGreenLane(state.currentGreen);

    // Update statistics from state
    if (state.stats) {
      this.updateStatisticsFromState(state.stats);
    }
  }

  updateTrafficLights(currentGreen) {
    const lanes = ["north", "south", "east", "west"];

    lanes.forEach((lane) => {
      const redLight = document.getElementById(`red-${lane}`);
      const greenLight = document.getElementById(`green-${lane}`);

      if (lane === currentGreen) {
        redLight.classList.remove("active");
        greenLight.classList.add("active");
      } else {
        redLight.classList.add("active");
        greenLight.classList.remove("active");
      }
    });
  }

  updateQueueCountsAndVisuals(queues) {
    Object.entries(queues).forEach(([lane, count]) => {
      const countElement = document.getElementById(`count-${lane}`);
      const visualElement = document.getElementById(`visual-${lane}`);

      if (countElement) {
        countElement.textContent = count;

        // Add visual feedback for queue size
        countElement.className = "queue-count";
        if (count > 10) {
          countElement.classList.add("high-traffic");
        } else if (count > 5) {
          countElement.classList.add("medium-traffic");
        }
      }

      // Update visual cars using detailed vehicle information
      if (
        visualElement &&
        this.currentState &&
        this.currentState.vehicleDetails
      ) {
        this.updateVisualCarsDetailed(
          lane,
          this.currentState.vehicleDetails[lane] || [],
          visualElement
        );
      } else if (visualElement) {
        // Fallback to count-based visualization
        this.updateVisualCars(lane, count, visualElement);
      }
    });
  }

  updateVisualCarsDetailed(lane, vehicles, container) {
    // Clear existing cars
    container.innerHTML = "";
    this.vehicleVisuals[lane] = [];

    // Create visual cars based on actual vehicle data
    vehicles.slice(0, 10).forEach((vehicle, index) => {
      // Limit to 10 for display
      const car = this.createVisualCarDetailed(lane, vehicle, index);
      container.appendChild(car);
      this.vehicleVisuals[lane].push(car);
    });

    // Show overflow indicator if more than 10 cars
    if (vehicles.length > 10) {
      const overflow = document.createElement("div");
      overflow.className = "car overflow";
      overflow.textContent = `+${vehicles.length - 10}`;
      overflow.style.background = "#95a5a6";
      overflow.style.fontSize = "8px";
      overflow.style.color = "white";
      container.appendChild(overflow);
    }
  }

  createVisualCarDetailed(lane, vehicle, index) {
    const car = document.createElement("div");
    const orientation =
      lane === "north" || lane === "south" ? "vertical" : "horizontal";

    car.className = `car ${orientation} ${
      vehicle.emergency ? "emergency" : "regular"
    }`;
    car.setAttribute("data-lane", lane);
    car.setAttribute("data-emergency", vehicle.emergency);
    car.setAttribute("data-id", vehicle.id);
    car.title = `Vehicle ${vehicle.id} - Wait: ${Math.floor(
      vehicle.waitTime / 1000
    )}s`;

    // Add entrance animation with stagger
    car.style.opacity = "0";
    car.style.transform = "scale(0.8)";

    setTimeout(() => {
      car.style.opacity = "1";
      car.style.transform = "scale(1)";
    }, index * 50 + 100);

    return car;
  }

  createVisualCar(lane, isEmergency = false) {
    const car = document.createElement("div");
    const orientation =
      lane === "north" || lane === "south" ? "vertical" : "horizontal";

    car.className = `car ${orientation} ${
      isEmergency ? "emergency" : "regular"
    }`;
    car.setAttribute("data-lane", lane);
    car.setAttribute("data-emergency", isEmergency);

    // Add subtle entrance animation
    car.style.opacity = "0";
    car.style.transform = "scale(0.8)";

    setTimeout(() => {
      car.style.opacity = "1";
      car.style.transform = "scale(1)";
    }, 100);

    return car;
  }

  simulateCarPassing(lane) {
    const visualElement = document.getElementById(`visual-${lane}`);
    if (visualElement && this.vehicleVisuals[lane].length > 0) {
      const car = this.vehicleVisuals[lane][0];

      // Add passing animation
      car.classList.add("passing");

      // Remove car after animation
      setTimeout(() => {
        if (car.parentNode) {
          car.parentNode.removeChild(car);
        }
        this.vehicleVisuals[lane].shift();
      }, 1000);
    }
  }

  updateWaitTimes(waitTimes) {
    Object.entries(waitTimes).forEach(([lane, waitTime]) => {
      const waitElement = document.getElementById(`wait-${lane}`);
      if (waitElement) {
        const seconds = Math.floor(waitTime / 1000);
        waitElement.textContent = `${seconds}s`;

        // Color coding based on wait time
        waitElement.className = "wait-time";
        if (seconds > 45) {
          waitElement.classList.add("critical-wait");
        } else if (seconds > 30) {
          waitElement.classList.add("high-wait");
        }
      }
    });
  }

  updateEmergencyIndicators(emergencies) {
    Object.entries(emergencies).forEach(([lane, hasEmergency]) => {
      const emergencyElement = document.getElementById(`emergency-${lane}`);
      if (emergencyElement) {
        if (hasEmergency === true || hasEmergency === "true") {
          emergencyElement.textContent = "🚨 EMERGENCY";
          emergencyElement.classList.add("active");
        } else {
          emergencyElement.textContent = "";
          emergencyElement.classList.remove("active");
        }
      }
    });
  }

  updateCurrentGreenLane(currentGreen) {
    const greenIndicator = document.getElementById("current-green-lane");
    if (greenIndicator) {
      greenIndicator.textContent = currentGreen.toUpperCase();
    }
  }

  updateStatistics(stats) {
    document.getElementById("total-vehicles").textContent =
      stats.totalVehicles || 0;
    document.getElementById("emergency-vehicles").textContent =
      stats.emergencyVehicles || 0;

    // Format uptime
    const uptime = stats.uptime || 0;
    const minutes = Math.floor(uptime / 60000);
    const seconds = Math.floor((uptime % 60000) / 1000);
    // We can use this for a future uptime display
  }

  updateStatisticsFromState(stats) {
    document.getElementById("total-passed").textContent =
      stats.totalPassed || 0;
    document.getElementById("avg-wait-time").textContent =
      stats.avgWaitTime || 0;
  }

  updateAutoModeUI(enabled) {
    this.autoMode = enabled;
    const toggleButton = document.getElementById("auto-toggle");

    if (enabled) {
      toggleButton.innerHTML = '<i class="fas fa-pause"></i> Disable Auto Mode';
      toggleButton.classList.add("active");
    } else {
      toggleButton.innerHTML = '<i class="fas fa-play"></i> Enable Auto Mode';
      toggleButton.classList.remove("active");
    }
  }

  addLog(message, type = "info") {
    const logContainer = document.getElementById("decision-log");
    const timestamp = new Date().toLocaleTimeString();

    const logEntry = document.createElement("div");
    logEntry.className = "log-entry";
    logEntry.innerHTML = `
            <span class="log-time">[${timestamp}]</span>
            <span class="log-message">${message}</span>
        `;

    // Add to beginning of log
    logContainer.insertBefore(logEntry, logContainer.firstChild);

    // Show crossing animation for pass events
    if (
      message.includes("pass_vehicle") ||
      message.includes("pass_emergency")
    ) {
      const laneMatch = message.match(/lane=(\w+)/);
      const isEmergency = message.includes("pass_emergency");
      if (laneMatch) {
        this.showCrossingVehicle(laneMatch[1], isEmergency);
      }
    }

    // Limit log entries to 50
    const entries = logContainer.querySelectorAll(".log-entry");
    if (entries.length > 50) {
      entries[entries.length - 1].remove();
    }

    // Store in memory
    this.logs.unshift({ timestamp, message, type });
    if (this.logs.length > 50) {
      this.logs = this.logs.slice(0, 50);
    }
  }

  showCrossingVehicle(lane, isEmergency = false) {
    const crossingContainer = document.getElementById("crossing-vehicles");
    if (!crossingContainer) return;

    // Create crossing vehicle
    const crossingCar = document.createElement("div");
    const orientation =
      lane === "north" || lane === "south" ? "vertical" : "horizontal";

    crossingCar.className = `crossing-car ${orientation} ${
      isEmergency ? "emergency" : "regular"
    } from-${lane}`;

    // Add to crossing container
    crossingContainer.appendChild(crossingCar);

    // Remove after animation completes
    setTimeout(() => {
      if (crossingCar.parentNode) {
        crossingCar.parentNode.removeChild(crossingCar);
      }
    }, 2000);

    // Show vehicle moving on the road
    this.showMovingVehicle(lane, isEmergency);

    // Also animate queue car passing
    this.simulateCarPassing(lane);
  }

  showMovingVehicle(lane, isEmergency = false) {
    const movingContainer = document.getElementById(`moving-${lane}`);
    if (!movingContainer) return;

    // Create moving vehicle on road
    const movingCar = document.createElement("div");
    const orientation =
      lane === "north" || lane === "south" ? "vertical" : "horizontal";

    movingCar.className = `moving-vehicle ${orientation} ${
      isEmergency ? "emergency" : "regular"
    } move-${lane}`;

    // Add to road
    movingContainer.appendChild(movingCar);

    // Remove after animation completes
    setTimeout(() => {
      if (movingCar.parentNode) {
        movingCar.parentNode.removeChild(movingCar);
      }
    }, 3000);
  }

  updateVisualCars(lane, count, container) {
    // Get current car count in visual
    const currentCars = container.querySelectorAll(
      ".car:not(.overflow)"
    ).length;

    // If count increased, add new cars
    if (count > currentCars) {
      for (let i = currentCars; i < Math.min(count, 10); i++) {
        const hasEmergency =
          this.currentState && this.currentState.emergencies[lane];
        const car = this.createVisualCar(lane, i === 0 && hasEmergency);
        container.appendChild(car);
      }
    }
    // If count decreased, remove cars (simulate passing)
    else if (count < currentCars) {
      const carsToRemove = currentCars - count;
      for (let i = 0; i < carsToRemove; i++) {
        const firstCar = container.querySelector(".car:not(.overflow)");
        if (firstCar) {
          this.animateCarPassing(firstCar);
        }
      }
    }

    // Update overflow indicator
    const existingOverflow = container.querySelector(".overflow");
    if (existingOverflow) {
      existingOverflow.remove();
    }

    if (count > 10) {
      const overflow = document.createElement("div");
      overflow.className = "car overflow";
      overflow.textContent = `+${count - 10}`;
      overflow.style.background = "#95a5a6";
      overflow.style.fontSize = "8px";
      overflow.style.color = "white";
      container.appendChild(overflow);
    }
  }

  animateCarPassing(car) {
    if (!car) return;

    car.classList.add("passing");

    // Remove car after animation
    setTimeout(() => {
      if (car.parentNode) {
        car.parentNode.removeChild(car);
      }
    }, 1000);
  }

  clearLog() {
    document.getElementById("decision-log").innerHTML = "";
    this.logs = [];
    this.addLog("Log cleared by user", "info");
  }

  toggleAutoMode() {
    this.socket.emit("toggleAutoMode", { enabled: !this.autoMode });
  }

  startAmbientTraffic() {
    // Add subtle ambient traffic every 8-15 seconds
    const createAmbientVehicle = () => {
      const lanes = ["north", "south", "east", "west"];
      const randomLane = lanes[Math.floor(Math.random() * lanes.length)];
      const isEmergency = Math.random() < 0.05; // 5% chance of emergency

      // Only show if not currently green (to simulate background traffic)
      if (this.currentState && this.currentState.currentGreen !== randomLane) {
        this.showMovingVehicle(randomLane, isEmergency);
      }

      // Schedule next ambient vehicle
      const nextDelay = 8000 + Math.random() * 7000; // 8-15 seconds
      setTimeout(createAmbientVehicle, nextDelay);
    };

    // Start ambient traffic after initial delay
    setTimeout(createAmbientVehicle, 5000);
  }
}

// Global functions for button interactions
function addVehicle(lane, count) {
  if (window.dashboard && window.dashboard.socket) {
    window.dashboard.socket.emit("addVehicle", {
      lane: lane,
      count: count,
      emergency: false,
    });
    window.dashboard.addLog(
      `Added ${count} vehicle(s) to ${lane} lane`,
      "info"
    );
  }
}

function addEmergency(lane) {
  if (window.dashboard && window.dashboard.socket) {
    window.dashboard.socket.emit("addVehicle", {
      lane: lane,
      count: 1,
      emergency: true,
    });
    window.dashboard.addLog(
      `🚨 Emergency vehicle added to ${lane} lane`,
      "emergency"
    );
  }
}

function clearAll() {
  if (window.dashboard && window.dashboard.socket) {
    window.dashboard.socket.emit("clearAll");
    window.dashboard.addLog("All queues cleared", "info");
  }
}

function toggleAutoMode() {
  if (window.dashboard) {
    window.dashboard.toggleAutoMode();
  }
}

function clearLog() {
  if (window.dashboard) {
    window.dashboard.clearLog();
  }
}

// Add CSS for additional styling
const additionalCSS = `
.queue-count.high-traffic {
    background: #e74c3c !important;
    color: white !important;
}

.queue-count.medium-traffic {
    background: #f39c12 !important;
    color: white !important;
}

.wait-time.critical-wait {
    color: #e74c3c !important;
    font-weight: bold !important;
}

.wait-time.high-wait {
    color: #f39c12 !important;
    font-weight: bold !important;
}

.log-entry:nth-child(1) {
    border-left-color: #3498db !important;
    animation: slideIn 0.3s ease-out;
}

@keyframes slideIn {
    from {
        opacity: 0;
        transform: translateX(-20px);
    }
    to {
        opacity: 1;
        transform: translateX(0);
    }
}

.intersection-container .lane:hover {
    transform: scale(1.02);
    transition: transform 0.2s ease;
}

.btn:active {
    transform: translateY(0) !important;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.1) !important;
}

/* Vehicle animation effect */
.road {
    position: relative;
    overflow: hidden;
}

.road::after {
    content: '';
    position: absolute;
    background: rgba(255, 255, 255, 0.3);
    border-radius: 50%;
    animation: vehicle-pass 2s linear infinite;
    opacity: 0;
}

.road.vertical::after {
    width: 8px;
    height: 12px;
    left: 50%;
    transform: translateX(-50%);
    top: -12px;
}

.road.horizontal::after {
    width: 12px;
    height: 8px;
    top: 50%;
    transform: translateY(-50%);
    left: -12px;
}

@keyframes vehicle-pass {
    0% {
        opacity: 0;
    }
    20% {
        opacity: 1;
    }
    80% {
        opacity: 1;
    }
    100% {
        opacity: 0;
        top: calc(100% + 12px);
    }
}

.road.horizontal::after {
    animation: vehicle-pass-horizontal 2s linear infinite;
}

@keyframes vehicle-pass-horizontal {
    0% {
        opacity: 0;
        left: -12px;
    }
    20% {
        opacity: 1;
    }
    80% {
        opacity: 1;
    }
    100% {
        opacity: 0;
        left: calc(100% + 12px);
    }
}
`;

// Add the additional CSS to the page
function addAdditionalCSS() {
  const style = document.createElement("style");
  style.textContent = additionalCSS;
  document.head.appendChild(style);
}

// Initialize the dashboard when the page loads
document.addEventListener("DOMContentLoaded", () => {
  addAdditionalCSS();
  window.dashboard = new TrafficDashboard();

  // Add some initial demo data
  setTimeout(() => {
    window.dashboard.addLog("Traffic management system initialized", "info");
    window.dashboard.addLog("All systems operational", "info");
    window.dashboard.addLog("Ready for traffic control", "info");
  }, 1000);
});

// Handle page visibility changes to maintain connection
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && window.dashboard && window.dashboard.socket) {
    // Reconnect if necessary when page becomes visible
    if (!window.dashboard.socket.connected) {
      window.dashboard.socket.connect();
    }
  }
});

// Error handling for uncaught errors
window.addEventListener("error", (event) => {
  console.error("Frontend error:", event.error);
  if (window.dashboard) {
    window.dashboard.addLog(`Frontend error: ${event.error.message}`, "error");
  }
});
