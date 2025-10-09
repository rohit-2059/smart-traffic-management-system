# 🚦 Smart Traffic Management System

An intelligent traffic light control system with real-time visualization, emergency vehicle priority, and adaptive signal control algorithms.

## ✨ Features

### Core Traffic Management
- **4-Way Intersection Control**: Complete North, South, East, West traffic management
- **FIFO Queue System**: First-In-First-Out vehicle processing using deque data structures
- **Adaptive Signal Control**: Dynamic traffic light switching based on real-time conditions
- **Emergency Vehicle Priority**: Instant override system for emergency vehicles
- **Anti-Starvation Algorithm**: Prevents any lane from waiting more than 60 seconds

### Real-Time Web Interface
- **Interactive Traffic Visualization**: Live 4-way intersection with animated vehicles
- **Manual Controls**: Add vehicles (1 or 5 at a time) and emergency vehicles to any lane
- **Auto Traffic Mode**: Automatic random vehicle generation for realistic simulation
- **Live Statistics**: Real-time metrics and performance tracking
- **Decision Log**: Complete audit trail of all system decisions with timestamps

### Smart Algorithms
- **Load Balancing**: Automatically switches to lanes with 3+ more vehicles
- **Fairness System**: Guarantees service within 60 seconds for all lanes
- **Emergency Detection**: Continuous monitoring with instant priority switching
- **High Throughput**: Processes 4 vehicles per second when lane is active

## 🏗️ Tech Stack

- **Backend**: Node.js + Express.js
- **Real-Time Communication**: Socket.IO WebSockets
- **Frontend**: HTML5, CSS3, Vanilla JavaScript
- **Simulation Engine**: JavaScript (with optional C++ version)
- **Data Structures**: Deque for FIFO queues, Hash maps for lane management

## 🚀 Quick Start

### Prerequisites
- Node.js 16+
- Modern web browser

### Installation
```bash
# Clone the repository
git clone https://github.com/rohit-2059/smart-traffic-management-system
cd smart-traffic-management

# Install dependencies
npm install

# Start the system
npm start

# Access the dashboard
open http://localhost:3000
```

## 🎮 How to Use

### Manual Testing
1. **Add Vehicles**: Click "+1" or "+5" buttons to add vehicles to any lane
2. **Emergency Test**: Click "🚑" to add emergency vehicles and see instant priority
3. **Watch Algorithm**: Observe automatic switching based on queue lengths
4. **Monitor Stats**: View real-time performance metrics and decision logs

### Auto Mode
1. Enable "Auto Mode" for continuous random traffic generation
2. System generates 1-4 vehicles every 2-5 seconds
3. 5% chance of emergency vehicles
4. Perfect for long-term algorithm testing

## 📊 Key Algorithms

### Decision Priority Order
1. **Emergency Detection** → Instant switch to emergency lane
2. **Fairness Check** → Switch if any lane waits >60 seconds  
3. **Empty Lane** → Switch to busiest lane if current is empty
4. **Load Balancing** → Switch if another lane has 3+ more vehicles

### Data Structures Used
- **Deque**: O(1) vehicle insertion/removal for FIFO processing
- **Hash Map**: O(1) lane lookup and management
- **Priority Queue Logic**: Emergency vehicles bypass normal order

## 📈 Performance Metrics

- **Processing Rate**: 4 vehicles/second throughput
- **Emergency Response**: <1 second override time
- **Fairness Guarantee**: No lane waits >60 seconds
- **Decision Frequency**: Every 5 seconds evaluation cycle

## 🔧 API Endpoints

```bash
# Add emergency vehicle
POST /api/emergency/{lane}

# Add regular vehicles  
POST /api/spawn/{lane}/{count}

# Clear all queues
POST /api/clear-all

# Get system stats
GET /api/stats
```

## 📱 Screenshots

- Interactive crossroad with real-time traffic lights
- Vehicle queue counters and wait times
- Emergency vehicle indicators with flashing alerts
- Live decision log with detailed reasoning
- Performance statistics dashboard

## 🧪 Testing Scenarios

1. **Basic Flow**: Add vehicles to different lanes, watch automatic switching
2. **Emergency Priority**: Add emergency vehicle during heavy traffic
3. **Fairness Test**: Create traffic imbalance, verify 60-second guarantee
4. **Load Balancing**: Test 3-vehicle threshold for lane switching

## 🛠️ Development

```bash
# Development mode with auto-reload
npm run dev

# Build C++ simulation (optional)
npm run build

# Windows build
npm run build:windows
```

## 📄 License

MIT License - Feel free to use for educational and commercial projects.

---

**Perfect for learning traffic engineering, data structures, real-time systems, and algorithm design!**
