import http from "node:http";
import https from "node:https";

const EVENT_TEMPLATES = [
  {
    event_type: "flash_flood",
    zone: "hsr_layout",
    severity: "high",
    duration_hours: 3,
    oracle_source: "IMD+Traffic"
  },
  {
    event_type: "heatwave_risk",
    zone: "koramangala",
    severity: "high",
    duration_hours: 2,
    oracle_source: "OpenWeatherMap"
  },
  {
    event_type: "system_outage",
    zone: "hsr_layout",
    severity: "medium",
    duration_hours: 1,
    oracle_source: "DowntimeMonitor"
  },
  {
    event_type: "civic_block",
    zone: "hsr_layout",
    severity: "critical",
    duration_days: 1,
    admin_approved: false,
    oracle_source: "StateBulletin"
  }
];

function parseArgs() {
  const args = process.argv.slice(2);
  const config = {
    target: "http://127.0.0.1:8000/webhook/disruption",
    count: 4,
    interval: 1000,
    eventType: null
  };
  for (let i = 0; i < args.length; i += 1) {
    const key = args[i];
    const value = args[i + 1];
    if (!value) continue;
    if (key === "--target") {
      config.target = value;
      i += 1;
    } else if (key === "--count") {
      config.count = Math.max(1, Number(value) || 4);
      i += 1;
    } else if (key === "--interval") {
      config.interval = Math.max(0, Number(value) * 1000 || 1000);
      i += 1;
    } else if (key === "--event-type") {
      config.eventType = value;
      i += 1;
    }
  }
  return config;
}

function chooseEvent(forceType) {
  if (forceType) {
    const found = EVENT_TEMPLATES.find((item) => item.event_type === forceType);
    if (!found) {
      throw new Error(`Unknown event type: ${forceType}`);
    }
    return { ...found };
  }
  const idx = Math.floor(Math.random() * EVENT_TEMPLATES.length);
  return { ...EVENT_TEMPLATES[idx] };
}

function postJson(target, payload) {
  const url = new URL(target);
  const body = Buffer.from(JSON.stringify(payload));
  const client = url.protocol === "https:" ? https : http;
  return new Promise((resolve, reject) => {
    const req = client.request(
      {
        method: "POST",
        hostname: url.hostname,
        port: url.port || (url.protocol === "https:" ? 443 : 80),
        path: `${url.pathname}${url.search}`,
        headers: {
          "Content-Type": "application/json",
          "Content-Length": body.length
        }
      },
      (res) => {
        const chunks = [];
        res.on("data", (chunk) => chunks.push(chunk));
        res.on("end", () => {
          const raw = Buffer.concat(chunks).toString("utf-8");
          if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
            try {
              resolve(JSON.parse(raw));
            } catch {
              reject(new Error("Invalid JSON response"));
            }
          } else {
            reject(new Error(`Request failed with ${res.statusCode}: ${raw}`));
          }
        });
      }
    );
    req.on("error", reject);
    req.write(body);
    req.end();
  });
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function main() {
  const config = parseArgs();
  console.log(`Sending ${config.count} simulated event(s) to ${config.target}`);
  for (let i = 0; i < config.count; i += 1) {
    const event = chooseEvent(config.eventType);
    event.simulated_at = new Date().toISOString();
    try {
      const response = await postJson(config.target, event);
      const payout = response?.payout || {};
      console.log(
        `[${i + 1}/${config.count}] ${event.event_type} -> payout Rs${payout.amount ?? 0} (${payout.status ?? "unknown"})`
      );
    } catch (error) {
      console.error(`[${i + 1}/${config.count}] failed: ${error.message}`);
      break;
    }
    if (i + 1 < config.count) {
      await sleep(config.interval);
    }
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
