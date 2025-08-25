const express = require("express");
const http = require("http");
const socketIo = require("socket.io");
const path = require("path");
const cors = require("cors");
const { TrafficSystem } = require("./simulation");

class TrafficServer {
  constructor() {
    this.app = express();
    this.server = http.createServer(this.app);
    this.io = socketIo(this.server, {
      cors: {
        origin: "*",
        methods: ["GET", "POST"],
      },
    });

    // Use JavaScript simulation instead of C++ process
    this.trafficSystem = new TrafficSystem();
    this.simulationInterval = null;

    this.setupMiddleware();
    this.setupRoutes();
    this.setupSocketHandlers();
    this.startSimulation();

    // Auto vehicle generation
    this.autoMode = false;
    this.autoInterval = null;

    // System statistics
    this.stats = {
      totalVehicles: 0,
      emergencyVehicles: 0,
      systemStartTime: Date.now(),
      uptime: 0,
    };
  }

  setupMiddleware() {
    this.app.use(cors());
    this.app.use(express.json());
    this.app.use(express.static(path.join(__dirname, "../public")));
  }

  setupRoutes() {
    // Health check
    this.app.get("/api/health", (req, res) => {
      res.json({
        status: "healthy",
        simulation: this.simProcess ? "running" : "stopped",
        uptime: Date.now() - this.stats.systemStartTime,
        timestamp: new Date().toISOString(),
      });
    });

    // Get system statistics
    this.app.get("/api/stats", (req, res) => {
      this.stats.uptime = Date.now() - this.stats.systemStartTime;
      res.json(this.stats);
    });

    // Add emergency vehicle to specific lane
    this.app.post("/api/emergency/:lane", (req, res) => {
      const { lane } = req.params;
      const validLanes = ["north", "south", "east", "west"];

      if (!validLanes.includes(lane)) {
        return res
          .status(400)
          .json({ error: "Invalid lane. Use: north, south, east, west" });
      }

      this.trafficSystem.addVehicle(lane, true);
      this.stats.emergencyVehicles++;
      this.stats.totalVehicles++;

      res.json({
        success: true,
        message: `Emergency vehicle added to ${lane} lane`,
        stats: this.stats,
      });
    });

    // Spawn vehicles in specific lane
    this.app.post("/api/spawn/:lane/:count", (req, res) => {
      const { lane, count } = req.params;
      const validLanes = ["north", "south", "east", "west"];
      const vehicleCount = parseInt(count);

      if (!validLanes.includes(lane)) {
        return res
          .status(400)
          .json({ error: "Invalid lane. Use: north, south, east, west" });
      }

      if (isNaN(vehicleCount) || vehicleCount < 1 || vehicleCount > 20) {
        return res
          .status(400)
          .json({ error: "Count must be between 1 and 20" });
      }

      // Add vehicles one by one
      for (let i = 0; i < vehicleCount; i++) {
        this.trafficSystem.addVehicle(lane, false);
        this.stats.totalVehicles++;
      }

      res.json({
        success: true,
        message: `${vehicleCount} vehicles added to ${lane} lane`,
        stats: this.stats,
      });
    });

    // Clear all queues
    this.app.post("/api/clear-all", (req, res) => {
      this.trafficSystem.clearAll();
      res.json({
        success: true,
        message: "All queues cleared",
        stats: this.stats,
      });
    });

    // Toggle auto mode
    this.app.post("/api/auto-mode", (req, res) => {
      const { enabled } = req.body;
      this.toggleAutoMode(enabled);
      res.json({
        success: true,
        autoMode: this.autoMode,
        message: `Auto mode ${this.autoMode ? "enabled" : "disabled"}`,
      });
    });

    // Get current system state
    this.app.get("/api/state", (req, res) => {
      const state = this.trafficSystem.getState();
      res.json(state);
    });
  }

  setupSocketHandlers() {
    this.io.on("connection", (socket) => {
      console.log("Client connected:", socket.id);

      // Send current stats to new client
      socket.emit("stats", this.stats);
      socket.emit("autoMode", { enabled: this.autoMode });

      // Handle manual vehicle addition
      socket.on("addVehicle", (data) => {
        const { lane, emergency = false, count = 1 } = data;

        for (let i = 0; i < count; i++) {
          this.trafficSystem.addVehicle(lane, emergency);
          if (emergency) {
            this.stats.emergencyVehicles++;
          }
          this.stats.totalVehicles++;
        }

        this.io.emit("stats", this.stats);
      });

      // Handle clear all
      socket.on("clearAll", () => {
        this.trafficSystem.clearAll();
      });

      // Handle auto mode toggle
      socket.on("toggleAutoMode", (data) => {
        this.toggleAutoMode(data.enabled);
        this.io.emit("autoMode", { enabled: this.autoMode });
      });

      socket.on("disconnect", () => {
        console.log("Client disconnected:", socket.id);
      });
    });
  }

  startSimulation() {
    console.log("Starting JavaScript-based traffic simulation...");

    // Run simulation step every 50ms for smooth operation
    this.simulationInterval = setInterval(() => {
      this.trafficSystem.step();
    }, 50);

    // Broadcast state updates every second
    setInterval(() => {
      const state = this.trafficSystem.getState();
      this.io.emit("stateUpdate", state);
    }, 1000);

    console.log("Traffic simulation started successfully");
  }

  toggleAutoMode(enabled) {
    this.autoMode = enabled;

    if (this.autoMode && !this.autoInterval) {
      // Add random vehicles every 2-5 seconds
      this.autoInterval = setInterval(() => {
        const lanes = ["north", "south", "east", "west"];
        const randomLane = lanes[Math.floor(Math.random() * lanes.length)];
        const isEmergency = Math.random() < 0.05; // 5% chance of emergency
        const count =
          Math.random() < 0.7 ? 1 : Math.floor(Math.random() * 3) + 2; // Mostly 1, sometimes 2-4

        for (let i = 0; i < count; i++) {
          if (isEmergency && i === 0) {
            // Only first vehicle can be emergency
            this.trafficSystem.addVehicle(randomLane, true);
            this.stats.emergencyVehicles++;
          } else {
            this.trafficSystem.addVehicle(randomLane, false);
          }
          this.stats.totalVehicles++;
        }

        this.io.emit("stats", this.stats);
      }, Math.random() * 3000 + 2000); // 2-5 seconds
    } else if (!this.autoMode && this.autoInterval) {
      clearInterval(this.autoInterval);
      this.autoInterval = null;
    }
  }

  start(port = 3000) {
    this.server.listen(port, () => {
      console.log(`🚦 Smart Traffic Management System running on port ${port}`);
      console.log(`📊 Dashboard: http://localhost:${port}`);
      console.log(`🔗 API: http://localhost:${port}/api/health`);
    });
  }

  stop() {
    if (this.simulationInterval) {
      clearInterval(this.simulationInterval);
    }
    if (this.autoInterval) {
      clearInterval(this.autoInterval);
    }
    this.server.close();
  }
}

// Handle graceful shutdown
process.on("SIGINT", () => {
  console.log("\nShutting down gracefully...");
  if (global.trafficServer) {
    global.trafficServer.stop();
  }
  process.exit(0);
});

// Start the server
const trafficServer = new TrafficServer();
global.trafficServer = trafficServer;
trafficServer.start(process.env.PORT || 3000);
