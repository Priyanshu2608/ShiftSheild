import http from "node:http";

const TARGET_URL = "http://127.0.0.1:8000/webhook/disruption";

const ORACLES = [
  {
    name: "OpenWeatherMap Heavy Rain",
    intervalMs: 15000,
    check: () => Math.random() > 0.7, // 30% chance to trigger
    payload: {
      event_type: "flash_flood",
      zone: "hsr_layout",
      severity: "high",
      duration_hours: 3.5,
      oracle_source: "OpenWeatherMap API"
    }
  },
  {
    name: "Downdetector System Outage",
    intervalMs: 25000,
    check: () => Math.random() > 0.8, // 20% chance to trigger
    payload: {
      event_type: "system_outage",
      zone: "hsr_layout",
      severity: "medium",
      duration_hours: 1.5,
      oracle_source: "Downdetector API"
    }
  },
  {
    name: "IMD Heatwave Alert",
    intervalMs: 35000,
    check: () => Math.random() > 0.6, // 40% chance to trigger
    payload: {
      event_type: "heatwave_risk",
      zone: "hsr_layout",
      severity: "high",
      duration_hours: 4,
      oracle_source: "IMD Bulletin"
    }
  }
];

function triggerDisruption(payload) {
  const body = Buffer.from(JSON.stringify(payload));
  const req = http.request(
    TARGET_URL,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Content-Length": body.length
      }
    },
    (res) => {
      let data = "";
      res.on("data", chunk => data += chunk);
      res.on("end", () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          console.log(`[Oracle Trigger] SUCCESS triggering ${payload.event_type}: ${data}`);
        } else {
          console.error(`[Oracle Trigger] FAILED (${res.statusCode}): ${data}`);
        }
      });
    }
  );
  req.on("error", (err) => console.error(`[Oracle Trigger] ERROR: ${err.message}`));
  req.write(body);
  req.end();
}

console.log("ShiftShield Oracle Triggers Started.");
console.log("Monitoring public mock APIs for real-time risk disruptions...");

ORACLES.forEach(oracle => {
  setInterval(() => {
    console.log(`[Scanner] Checking ${oracle.name}...`);
    if (oracle.check()) {
      console.log(`[Scanner] ${oracle.name} condition met! Triggering payout...`);
      triggerDisruption(oracle.payload);
    } else {
      console.log(`[Scanner] ${oracle.name} stable.`);
    }
  }, oracle.intervalMs);
});
