#include <iostream>
#include <deque>
#include <string>
#include <chrono>
#include <thread>
#include <map>
#include <algorithm>
#include <vector>
#include <iomanip>
#include <sstream>

using namespace std;
using namespace chrono;

// Vehicle structure
struct Vehicle
{
    long long id;
    bool emergency;
    steady_clock::time_point spawnTime;

    Vehicle(long long _id, bool _emergency = false)
        : id(_id), emergency(_emergency), spawnTime(steady_clock::now()) {}
};

// Lane structure with FIFO queue
struct Lane
{
    string name;
    deque<Vehicle> q;
    steady_clock::time_point lastGreenTime;
    steady_clock::time_point waitStartTime;
    bool isWaiting;

    Lane() : name(""), isWaiting(false)
    {
        auto now = steady_clock::now();
        lastGreenTime = now;
        waitStartTime = now;
    }

    Lane(const string &_name) : name(_name), isWaiting(false)
    {
        auto now = steady_clock::now();
        lastGreenTime = now;
        waitStartTime = now;
    }

    bool hasEmergency() const
    {
        return any_of(q.begin(), q.end(), [](const Vehicle &v)
                      { return v.emergency; });
    }

    int getWaitTimeMs() const
    {
        if (!isWaiting || q.empty())
            return 0;
        auto now = steady_clock::now();
        return duration_cast<milliseconds>(now - waitStartTime).count();
    }

    void startWaiting()
    {
        if (!isWaiting && !q.empty())
        {
            isWaiting = true;
            waitStartTime = steady_clock::now();
        }
    }

    void stopWaiting()
    {
        isWaiting = false;
        lastGreenTime = steady_clock::now();
    }

    Vehicle *getNextEmergencyVehicle()
    {
        auto it = find_if(q.begin(), q.end(), [](const Vehicle &v)
                          { return v.emergency; });
        return (it != q.end()) ? &(*it) : nullptr;
    }
};

// Traffic Management System
class TrafficSystem
{
private:
    map<string, Lane> lanes;
    string currentGreenLane;
    steady_clock::time_point lastDecisionTime;
    steady_clock::time_point lastVehiclePassTime;
    long long nextVehicleId;

    // Statistics
    int totalVehiclesPassed;
    int emergencyVehiclesPassed;
    long long totalWaitTime;

    // Constants
    static const int DECISION_CYCLE_MS = 5000;       // 5 seconds
    static const int VEHICLE_PASS_INTERVAL_MS = 250; // 4 vehicles/second
    static const int MAX_WAIT_TIME_MS = 60000;       // 60 seconds
    static const int SIGNIFICANT_QUEUE_DIFF = 3;     // Minimum difference to switch lanes

public:
    TrafficSystem() : currentGreenLane("north"), nextVehicleId(1),
                      totalVehiclesPassed(0), emergencyVehiclesPassed(0), totalWaitTime(0)
    {
        // Initialize lanes
        lanes["north"] = Lane("north");
        lanes["south"] = Lane("south");
        lanes["east"] = Lane("east");
        lanes["west"] = Lane("west");

        auto now = steady_clock::now();
        lastDecisionTime = now;
        lastVehiclePassTime = now;

        // Set initial green lane
        lanes[currentGreenLane].stopWaiting();
        for (auto &[name, lane] : lanes)
        {
            if (name != currentGreenLane)
            {
                lane.startWaiting();
            }
        }
    }

    // Add vehicle to specific lane
    void addVehicle(const string &laneName, bool emergency = false)
    {
        if (lanes.find(laneName) != lanes.end())
        {
            lanes[laneName].q.emplace_back(nextVehicleId++, emergency);
            if (laneName != currentGreenLane)
            {
                lanes[laneName].startWaiting();
            }
            logAction("add_vehicle", laneName, emergency ? "emergency" : "regular");
        }
    }

    // Clear all queues
    void clearAll()
    {
        for (auto &[name, lane] : lanes)
        {
            lane.q.clear();
            lane.isWaiting = false;
        }
        logAction("clear_all", "all", "reset");
    }

    // Main simulation step
    void step()
    {
        auto now = steady_clock::now();

        // Check for emergency vehicles first (immediate priority)
        string emergencyLane = findEmergencyLane();
        if (!emergencyLane.empty() && emergencyLane != currentGreenLane)
        {
            switchToLane(emergencyLane, "emergency_detected");
        }

        // Process vehicle passage (every 250ms)
        if (duration_cast<milliseconds>(now - lastVehiclePassTime).count() >= VEHICLE_PASS_INTERVAL_MS)
        {
            passVehicle();
            lastVehiclePassTime = now;
        }

        // Decision cycle (every 5 seconds)
        if (duration_cast<milliseconds>(now - lastDecisionTime).count() >= DECISION_CYCLE_MS)
        {
            makeDecision();
            lastDecisionTime = now;
        }
    }

    // Get current system state as JSON-like string
    string getState()
    {
        stringstream ss;
        ss << "{";
        ss << "\"currentGreen\":\"" << currentGreenLane << "\",";
        ss << "\"queues\":{";

        bool first = true;
        for (const auto &[name, lane] : lanes)
        {
            if (!first)
                ss << ",";
            ss << "\"" << name << "\":" << lane.q.size();
            first = false;
        }
        ss << "},";

        ss << "\"emergencies\":{";
        first = true;
        for (const auto &[name, lane] : lanes)
        {
            if (!first)
                ss << ",";
            ss << "\"" << name << "\":" << (lane.hasEmergency() ? "true" : "false");
            first = false;
        }
        ss << "},";

        ss << "\"waitTimes\":{";
        first = true;
        for (const auto &[name, lane] : lanes)
        {
            if (!first)
                ss << ",";
            ss << "\"" << name << "\":" << lane.getWaitTimeMs();
            first = false;
        }
        ss << "},";

        ss << "\"stats\":{";
        ss << "\"totalPassed\":" << totalVehiclesPassed << ",";
        ss << "\"emergencyPassed\":" << emergencyVehiclesPassed << ",";
        ss << "\"avgWaitTime\":" << (totalVehiclesPassed > 0 ? totalWaitTime / totalVehiclesPassed : 0);
        ss << "}";
        ss << "}";

        return ss.str();
    }

private:
    // Find lane with emergency vehicles
    string findEmergencyLane()
    {
        for (const auto &[name, lane] : lanes)
        {
            if (lane.hasEmergency())
            {
                return name;
            }
        }
        return "";
    }

    // Switch traffic light to specific lane
    void switchToLane(const string &laneName, const string &reason)
    {
        if (laneName == currentGreenLane)
            return;

        // Stop current green lane waiting timer
        lanes[currentGreenLane].startWaiting();

        // Switch to new lane
        currentGreenLane = laneName;
        lanes[currentGreenLane].stopWaiting();

        logAction("switch", laneName, reason);
    }

    // Main decision making logic
    void makeDecision()
    {
        // Check for fairness violations (max 60s wait)
        for (const auto &[name, lane] : lanes)
        {
            if (name != currentGreenLane && lane.getWaitTimeMs() > MAX_WAIT_TIME_MS && !lane.q.empty())
            {
                switchToLane(name, "fairness_timeout");
                return;
            }
        }

        // If current lane is empty, switch to busiest lane
        if (lanes[currentGreenLane].q.empty())
        {
            string busiestLane = findBusiestLane();
            if (!busiestLane.empty() && busiestLane != currentGreenLane)
            {
                switchToLane(busiestLane, "current_empty");
                return;
            }
        }

        // Check for load balancing (switch if another lane has significantly more traffic)
        string busiestLane = findBusiestLane();
        if (!busiestLane.empty() && busiestLane != currentGreenLane)
        {
            int currentQueueSize = lanes[currentGreenLane].q.size();
            int busiestQueueSize = lanes[busiestLane].q.size();

            if (busiestQueueSize - currentQueueSize >= SIGNIFICANT_QUEUE_DIFF)
            {
                switchToLane(busiestLane, "load_balancing");
                return;
            }
        }
    }

    // Find lane with most vehicles
    string findBusiestLane()
    {
        string busiest = "";
        int maxSize = 0;

        for (const auto &[name, lane] : lanes)
        {
            if (lane.q.size() > maxSize)
            {
                maxSize = lane.q.size();
                busiest = name;
            }
        }

        return busiest;
    }

    // Process vehicle passage
    void passVehicle()
    {
        Lane &greenLane = lanes[currentGreenLane];
        if (greenLane.q.empty())
            return;

        // Priority to emergency vehicles
        Vehicle *emergencyVehicle = greenLane.getNextEmergencyVehicle();
        if (emergencyVehicle)
        {
            // Calculate wait time
            auto waitTime = duration_cast<milliseconds>(steady_clock::now() - emergencyVehicle->spawnTime).count();
            totalWaitTime += waitTime;

            // Remove emergency vehicle from queue
            greenLane.q.erase(find_if(greenLane.q.begin(), greenLane.q.end(),
                                      [emergencyVehicle](const Vehicle &v)
                                      { return v.id == emergencyVehicle->id; }));

            totalVehiclesPassed++;
            emergencyVehiclesPassed++;
            logAction("pass_emergency", currentGreenLane, "priority");
        }
        else if (!greenLane.q.empty())
        {
            // Pass regular vehicle (FIFO)
            Vehicle vehicle = greenLane.q.front();
            greenLane.q.pop_front();

            auto waitTime = duration_cast<milliseconds>(steady_clock::now() - vehicle.spawnTime).count();
            totalWaitTime += waitTime;

            totalVehiclesPassed++;
            logAction("pass_vehicle", currentGreenLane, "regular");
        }
    }

    // Log system actions
    void logAction(const string &action, const string &lane, const string &reason)
    {
        auto now = system_clock::now();
        auto time_t = system_clock::to_time_t(now);
        auto ms = duration_cast<milliseconds>(now.time_since_epoch()) % 1000;

        cout << "[" << put_time(localtime(&time_t), "%H:%M:%S") << "."
             << setfill('0') << setw(3) << ms.count() << "] "
             << "action=" << action << " lane=" << lane << " reason=" << reason
             << " green=" << currentGreenLane << " queues=";

        cout << "{";
        bool first = true;
        for (const auto &[name, l] : lanes)
        {
            if (!first)
                cout << ",";
            cout << "\"" << name << "\":" << l.q.size();
            first = false;
        }
        cout << "}" << endl;
    }
};

int main()
{
    TrafficSystem system;

    cout << "Smart Traffic Management System Started" << endl;
    cout.flush();

    string command;

    while (cin)
    {
        // Process system step
        system.step();

        // Non-blocking input check
        if (cin.peek() != EOF)
        {
            if (getline(cin, command))
            {
                if (command == "quit" || command == "exit")
                {
                    break;
                }
                else if (command == "clear")
                {
                    system.clearAll();
                }
                else if (command == "state")
                {
                    cout << system.getState() << endl;
                    cout.flush();
                }
                else if (command.substr(0, 3) == "add")
                {
                    stringstream ss(command);
                    string cmd, lane, type;
                    ss >> cmd >> lane >> type;

                    if (!lane.empty())
                    {
                        bool emergency = (type == "emergency");
                        system.addVehicle(lane, emergency);
                    }
                }
                command.clear();
            }
        }

        // Small delay to prevent excessive CPU usage
        this_thread::sleep_for(milliseconds(50));
    }

    return 0;
}
