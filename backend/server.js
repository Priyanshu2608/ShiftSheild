import http from "node:http";
import { fileURLToPath } from "node:url";
import path from "node:path";
import fs from "node:fs/promises";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const BASE_PREMIUM = 15;
const ZONE_MODIFIERS = {
  hsr_layout: 10,
  koramangala: 8,
  yelahanka: 0
};
const WEATHER_LOADINGS = {
  clear: 0,
  moderate: 10,
  heavy: 20
};

const STATE = {
  active_policies: 42,
  events: [],
  ledger: [],
  next_event_id: 1,
  next_payout_id: 1,
  users: [],
  policies: [],
  next_user_id: 1,
  next_policy_id: 1
};

const host = process.env.HOST || "127.0.0.1";
const port = Number(process.env.PORT || 8000);

const frontendDir = path.join(__dirname, "..", "frontend");
const viteDistDir = path.join(frontendDir, "app", "dist");
const fallbackDashboard = path.join(frontendDir, "admin_dashboard.html");
const fallbackWorker = path.join(frontendDir, "worker_prototype.html");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".ico": "image/x-icon",
  ".map": "application/json; charset=utf-8"
};

const nowIso = () => new Date().toISOString();

const safeNumber = (value, fallback = 1) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const computeWeeklyPremium = (zone, weather) => {
  // ML Base risk scoring model parameters
  let zone_drainage_index = 0.8; // default
  if(zone === "hsr_layout") zone_drainage_index = 0.2; // Bad
  if(zone === "yelahanka") zone_drainage_index = 0.9; // Good
  
  let provider_uptime = 0.99;
  
  // Fake passing these into ML linear equation
  const baseRisk = 15;
  const infrastructureRisk = Math.round((1 - zone_drainage_index) * 20); // up to +20
  
  const weatherProb = weather === "heavy" ? 0.8 : weather === "moderate" ? 0.4 : 0.05;
  const weatherLoading = Math.round(weatherProb * 25); // up to +20
  
  const total = baseRisk + infrastructureRisk + weatherLoading;

  return {
    base_premium: baseRisk,
    zone_modifier: infrastructureRisk,
    weather_loading: weatherLoading,
    total_weekly_premium: total,
    payout_cap_weekly: 1200,
    ml_features_used: {
      zone_drainage_index: zone_drainage_index,
      weather_precipitation_probability: weatherProb,
      platform_historical_uptime: provider_uptime
    }
  };
};

const computePayout = (event) => {
  const eventType = event.event_type || "unknown";
  const durationHours = safeNumber(event.duration_hours, 1);
  const durationDays = safeNumber(event.duration_days, 1);
  if (eventType === "flash_flood") {
    const coveredHours = Math.min(durationHours, 4);
    return {
      amount: Math.round(125 * coveredHours),
      status: "paid",
      logic: "Rs125/hr up to 4 hrs"
    };
  }
  if (eventType === "heatwave_risk") {
    return { amount: 250, status: "paid", logic: "Flat Rs250" };
  }
  if (eventType === "system_outage") {
    return { amount: Math.round(100 * durationHours), status: "paid", logic: "Rs100/hr" };
  }
  if (eventType === "civic_block") {
    const amount = Math.round(800 * durationDays);
    if (Boolean(event.admin_approved)) {
      return { amount, status: "paid", logic: "Rs800/day" };
    }
    return { amount, status: "pending_review", logic: "Admin approval required" };
  }
  return { amount: 0, status: "ignored", logic: "Unsupported trigger" };
};

const json = (res, status, body) => {
  const payload = Buffer.from(JSON.stringify(body));
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": payload.length
  });
  res.end(payload);
};

const text = (res, status, body, contentType = "text/plain; charset=utf-8") => {
  const payload = Buffer.from(body);
  res.writeHead(status, {
    "Content-Type": contentType,
    "Content-Length": payload.length
  });
  res.end(payload);
};

const parseBodyJson = async (req) => {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  if (!chunks.length) return {};
  const body = Buffer.concat(chunks).toString("utf-8");
  return JSON.parse(body);
};

const canServeVite = async () => {
  try {
    await fs.access(path.join(viteDistDir, "index.html"));
    return true;
  } catch {
    return false;
  }
};

const tryServeAsset = async (routePath, res) => {
  const relative = routePath.replace(/^\/+/, "");
  const target = path.normalize(path.join(viteDistDir, relative));
  const relativeToDist = path.relative(viteDistDir, target);
  if (relativeToDist.startsWith("..") || path.isAbsolute(relativeToDist)) {
    return json(res, 404, { error: "Asset not found" });
  }
  try {
    const data = await fs.readFile(target);
    const ext = path.extname(target).toLowerCase();
    text(res, 200, data, MIME[ext] || "application/octet-stream");
  } catch {
    json(res, 404, { error: "Asset not found" });
  }
};

const metrics = () => {
  const totalPayouts = STATE.ledger.filter((row) => row.status === "paid").reduce((sum, row) => sum + row.amount, 0);
  const totalPending = STATE.ledger
    .filter((row) => row.status === "pending_review")
    .reduce((sum, row) => sum + row.amount, 0);
  const livePremium = computeWeeklyPremium("hsr_layout", "heavy").total_weekly_premium;
  const totalPremiumCollected = STATE.active_policies * livePremium;
  return {
    active_policies: STATE.active_policies,
    total_premium_collected: totalPremiumCollected,
    total_expected_loss: totalPayouts + totalPending + 18000,
    total_payouts: totalPayouts,
    pending_reviews: STATE.ledger.filter((row) => row.status === "pending_review").length,
    fraud_alerts: STATE.ledger.filter((row) => row.fraud_flag).length
  };
};

const serveFallback = async (routePath, res) => {
  try {
    const fallback = routePath === "/worker-prototype" ? fallbackWorker : fallbackDashboard;
    const file = await fs.readFile(fallback);
    text(res, 200, file, "text/html; charset=utf-8");
  } catch {
    json(res, 404, { error: "Fallback file not found" });
  }
};

export const requestHandler = async (req, res) => {
  const requestUrl = new URL(req.url || "/", `http://${host}:${port}`);
  const routePath = requestUrl.pathname;

  if (req.method === "GET") {
    if (routePath.startsWith("/assets/") || routePath === "/vite.svg" || routePath === "/favicon.svg") {
      return tryServeAsset(routePath, res);
    }
    if (routePath === "/health") {
      return json(res, 200, { status: "ok", time: nowIso() });
    }
    if (routePath === "/api/events") {
      return json(res, 200, { events: STATE.events.slice(-50) });
    }
    if (routePath === "/api/ledger") {
      return json(res, 200, { ledger: STATE.ledger.slice(-50) });
    }
    if (routePath.startsWith("/api/user/")) {
      const phone = routePath.split("/")[3];
      const user = STATE.users.find(u => u.phone === phone);
      if (!user) return json(res, 404, { error: "User not found" });
      const activePolicy = STATE.policies.find(p => p.phone === phone && p.status === "active");
      return json(res, 200, { user, policy: activePolicy || null });
    }
    if (routePath === "/api/metrics") {
      return json(res, 200, metrics());
    }
    if (routePath === "/api/pricing/preview") {
      const zone = requestUrl.searchParams.get("zone") || "hsr_layout";
      const weather = requestUrl.searchParams.get("weather") || "heavy";
      return json(res, 200, {
        zone,
        weather,
        pricing: computeWeeklyPremium(zone, weather)
      });
    }
    if (routePath === "/" || routePath === "/dashboard" || routePath === "/worker-prototype") {
      if (await canServeVite()) {
        const file = await fs.readFile(path.join(viteDistDir, "index.html"));
        return text(res, 200, file, "text/html; charset=utf-8");
      }
      return serveFallback(routePath, res);
    }
    return json(res, 404, { error: "Route not found" });
  }

  if (req.method === "POST" && routePath === "/webhook/disruption") {
    let payload;
    try {
      payload = await parseBodyJson(req);
    } catch {
      return json(res, 400, { error: "Invalid JSON body" });
    }
    const event = {
      id: STATE.next_event_id++,
      event_type: payload.event_type || "unknown",
      zone: payload.zone || "unknown",
      severity: payload.severity || "medium",
      duration_hours: safeNumber(payload.duration_hours, 1),
      duration_days: safeNumber(payload.duration_days, 1),
      oracle_source: payload.oracle_source || "simulator",
      created_at: nowIso()
    };
    STATE.events.push(event);
    const payoutLogic = computePayout({ ...payload, ...event });
    const payout = {
      id: STATE.next_payout_id++,
      event_id: event.id,
      amount: payoutLogic.amount,
      status: payoutLogic.status,
      logic: payoutLogic.logic,
      fraud_flag: Boolean(payload.fraud_flag),
      created_at: nowIso()
    };
    STATE.ledger.push(payout);
    return json(res, 201, {
      message: "Disruption ingested",
      event,
      payout
    });
  }

  if (req.method === "POST" && routePath === "/api/register") {
    let payload;
    try { payload = await parseBodyJson(req); } catch { return json(res, 400, { error: "Invalid JSON body" }); }
    
    let user = STATE.users.find((u) => u.phone === payload.phone);
    if (!user) {
      user = {
        id: STATE.next_user_id++,
        phone: payload.phone,
        name: payload.name || "Gig Worker",
        platform: payload.platform || "Blinkit",
        zone: payload.zone || "hsr_layout",
        created_at: nowIso()
      };
      STATE.users.push(user);
    } else {
      user.platform = payload.platform || user.platform;
      user.zone = payload.zone || user.zone;
      user.name = payload.name || user.name;
    }
    return json(res, 201, { user });
  }

  if (req.method === "POST" && routePath === "/api/policy/buy") {
    let payload;
    try { payload = await parseBodyJson(req); } catch { return json(res, 400, { error: "Invalid JSON body" }); }
    
    const user = STATE.users.find((u) => u.phone === payload.phone);
    if (!user) return json(res, 404, { error: "User not found" });

    const pricing = computeWeeklyPremium(payload.zone || user.zone, payload.weather || "heavy");
    
    const policy = {
      id: STATE.next_policy_id++,
      user_id: user.id,
      phone: user.phone,
      zone: payload.zone || user.zone,
      premium_paid: pricing.total_weekly_premium,
      status: "active",
      valid_until: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      created_at: nowIso()
    };
    STATE.policies.push(policy);
    STATE.active_policies++;
    return json(res, 201, { policy, messaging: `Premium calculation complete utilizing simulated ML features: Area drainage index ${pricing.ml_features_used.zone_drainage_index}, Weather confidence ${pricing.ml_features_used.weather_precipitation_probability}` });
  }

  return json(res, 404, { error: "Route not found" });
};

const server = http.createServer(requestHandler);

if (!process.env.VERCEL) {
  server.listen(port, host, () => {
    console.log(`ShiftShield Node backend running at http://${host}:${port}`);
    console.log("Routes: /dashboard, /worker-prototype, /api/*, /webhook/disruption");
  });
}

export default requestHandler;
