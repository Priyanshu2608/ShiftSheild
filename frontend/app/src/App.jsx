import { useEffect, useMemo, useState } from "react";

const ZONES = [
  { value: "hsr_layout", label: "HSR Layout" },
  { value: "koramangala", label: "Koramangala" },
  { value: "yelahanka", label: "Yelahanka" }
];

const WEATHERS = [
  { value: "clear", label: "Clear" },
  { value: "moderate", label: "Moderate Rain" },
  { value: "heavy", label: "Heavy Rain" }
];

const EVENT_COLORS = {
  flash_flood: "border-rose-500/50",
  heatwave_risk: "border-amber-500/50",
  system_outage: "border-cyan-500/50",
  civic_block: "border-violet-500/50"
};

const formatINR = (value) => `Rs ${Number(value || 0).toLocaleString("en-IN")}`;

const API_BASE = import.meta.env.VITE_API_URL || '';

async function fetchJson(url, options) {
  const fullUrl = url.startsWith('http') ? url : `${API_BASE}${url}`;
  const response = await fetch(fullUrl, options);
  if (!response.ok) {
    throw new Error(`Request failed: ${fullUrl}`);
  }
  return response.json();
}

function MetricCard({ label, value, tone, subtitle }) {
  const toneMap = {
    cyan: "ring-cyan-400/25",
    violet: "ring-violet-400/25",
    amber: "ring-amber-400/25",
    rose: "ring-rose-400/25"
  };
  return (
    <article className={`rounded-2xl bg-slate-900/60 p-4 ring-1 backdrop-blur ${toneMap[tone]}`}>
      <p className="text-xs text-slate-300">{label}</p>
      <p className="mt-2 text-2xl font-extrabold text-slate-100">{value}</p>
      <p className="mt-1 text-xs text-slate-400">{subtitle}</p>
    </article>
  );
}

function EventItem({ event }) {
  return (
    <article
      className={`rounded-xl border bg-slate-950/60 p-3 ${
        EVENT_COLORS[event.event_type] || "border-slate-600/40"
      }`}
    >
      <div className="flex items-center justify-between gap-2 text-sm">
        <strong className="capitalize text-slate-100">{event.event_type.replaceAll("_", " ")}</strong>
        <span className="text-slate-300">{event.zone.replaceAll("_", " ")}</span>
      </div>
      <div className="mt-1 flex items-center justify-between gap-2 text-xs text-slate-400">
        <span>Severity: {event.severity}</span>
        <span>{event.oracle_source}</span>
      </div>
    </article>
  );
}

function LedgerItem({ row }) {
  const badge =
    row.status === "paid"
      ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
      : row.status === "pending_review"
        ? "border-amber-400/40 bg-amber-500/15 text-amber-200"
        : "border-slate-400/40 bg-slate-500/15 text-slate-200";
  return (
    <article className="rounded-xl border border-slate-600/40 bg-slate-950/60 p-3">
      <div className="flex items-center justify-between gap-2">
        <strong className="text-sm text-slate-100">Event #{row.event_id}</strong>
        <span className={`rounded-full border px-2 py-1 text-[11px] ${badge}`}>{row.status}</span>
      </div>
      <div className="mt-1 flex items-center justify-between gap-2 text-xs text-slate-400">
        <span>{formatINR(row.amount)}</span>
        <span>{row.logic}</span>
      </div>
    </article>
  );
}

function WorkerFlow({ pricing, onRunDemo, isTriggering, payoutAmount }) {
  const [step, setStep] = useState(localStorage.getItem("ss_phone") ? "home" : "register");
  const [confetti, setConfetti] = useState([]);
  const [phone, setPhone] = useState(localStorage.getItem("ss_phone") || "");
  const [name, setName] = useState("");
  const [platform, setPlatform] = useState("Blinkit");
  const [userZone, setUserZone] = useState("hsr_layout");
  const [policy, setPolicy] = useState(null);
  const [isRegistering, setIsRegistering] = useState(false);

  useEffect(() => {
    if (phone && step !== "register") {
      fetchJson(`/api/user/${phone}`).then(data => {
         setPolicy(data.policy);
         if (!data.policy && step !== "success") setStep("buy");
      }).catch(e => console.error(e));
    }
  }, [phone, step]);

  const total = pricing?.total_weekly_premium ?? 45;
  const base = pricing?.base_premium ?? 15;
  const zone = pricing?.zone_modifier ?? 10;
  const weather = pricing?.weather_loading ?? 20;
  const cap = pricing?.payout_cap_weekly ?? 1200;
  const mlFeatures = pricing?.ml_features_used;

  const trigger = async () => {
    const success = await onRunDemo();
    if (!success) return;
    setStep("success");
    setConfetti(
      Array.from({ length: 56 }).map((_, idx) => ({
        id: `${Date.now()}-${idx}`,
        left: `${Math.random() * 100}%`,
        delay: `${Math.random() * 0.4}s`,
        duration: `${1.8 + Math.random() * 1.7}s`,
        color: `hsl(${Math.floor(Math.random() * 320)} 90% 60%)`
      }))
    );
  };

  const doRegister = async () => {
     setIsRegistering(true);
     try {
       await fetchJson('/api/register', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({ phone, name, platform, zone: userZone })
       });
       localStorage.setItem("ss_phone", phone);
       setStep("buy");
     } catch (e) {
       console.error("Register err", e);
     }
     setIsRegistering(false);
  };

  const doBuy = async () => {
    setIsRegistering(true);
    try {
      await fetchJson('/api/policy/buy', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({ phone })
      });
      setStep("home");
    } catch(e) {
      console.error(e);
    }
    setIsRegistering(false);
  };

  return (
    <section className="flex flex-col gap-3">
      <header>
        <h2 className="text-base font-bold text-slate-100">Worker App Prototype</h2>
        <p className="mt-1 text-sm text-slate-400">2-minute story demo designed for pitch day.</p>
      </header>
      <div className="relative min-h-[760px] overflow-hidden rounded-[28px] border border-slate-500/40 bg-gradient-to-b from-[#090d14] via-[#111521] to-[#0f1422] p-3">
        <div className={`pointer-events-none absolute inset-0 ${step === "success" ? "opacity-100" : "opacity-0"}`}>
          {confetti.map((piece) => (
            <span
              key={piece.id}
              className="absolute top-[-18px] h-3 w-2 rounded-[2px] animate-confetti-fall"
              style={{
                left: piece.left,
                animationDelay: piece.delay,
                animationDuration: piece.duration,
                backgroundColor: piece.color
              }}
            />
          ))}
        </div>

        <div className="flex items-center justify-between">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-slate-700 text-xs text-slate-200">AK</span>
          <span className="rounded-full border border-slate-500/40 px-3 py-1 text-xs text-slate-300">EN / HI / KN</span>
        </div>

        {step === "register" && (
          <div className="mt-3 grid gap-2.5">
            <div className="rounded-2xl border border-blue-400/40 bg-gradient-to-br from-blue-400/20 to-blue-400/5 p-4 text-center">
              <h3 className="text-xl font-bold text-white">Join ShiftShield</h3>
              <p className="mt-1 text-sm text-slate-300">Protect your weekly earnings from flash floods and platform outages.</p>
            </div>
            <div className="grid gap-2 p-2">
               <input onChange={(e)=>setPhone(e.target.value)} value={phone} placeholder="Phone Number" className="rounded-xl border border-slate-500/30 bg-slate-900/80 px-3 py-3 text-sm text-white" />
               <input onChange={(e)=>setName(e.target.value)} value={name} placeholder="Full Name" className="rounded-xl border border-slate-500/30 bg-slate-900/80 px-3 py-3 text-sm text-white" />
               <select onChange={(e)=>setPlatform(e.target.value)} value={platform} className="rounded-xl border border-slate-500/30 bg-slate-900/80 px-3 py-3 text-sm text-white">
                  <option value="Blinkit">Blinkit</option>
                  <option value="Zepto">Zepto</option>
                  <option value="Swiggy Instamart">Swiggy Instamart</option>
               </select>
               <select onChange={(e)=>setUserZone(e.target.value)} value={userZone} className="rounded-xl border border-slate-500/30 bg-slate-900/80 px-3 py-3 text-sm text-white">
                  <option value="hsr_layout">HSR Layout</option>
                  <option value="koramangala">Koramangala</option>
                  <option value="yelahanka">Yelahanka</option>
               </select>
               <button disabled={isRegistering} onClick={doRegister} className="mt-4 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-4 py-3 font-semibold text-white">
                 {isRegistering ? "Verifying..." : "Register & Continue"}
               </button>
            </div>
          </div>
        )}

        {step === "home" && (
          <div className="mt-3 grid gap-2.5">
            <div className="rounded-2xl border border-cyan-400/40 bg-gradient-to-br from-cyan-400/20 to-cyan-400/5 p-3">
              <p className="text-xs text-slate-300">Status: Protected</p>
              <h3 className="mt-1 text-xl font-bold text-white">Covered till Sunday 11:59 PM</h3>
              <p className="mt-1 text-sm text-slate-300">HSR Layout shield is active and monitoring.</p>
            </div>
            <div className="rounded-2xl border border-slate-500/30 bg-slate-900/60 p-3">
              <div className="mb-1 flex items-center justify-between text-sm text-slate-300">
                <span>Rain chance today</span>
                <strong className="text-white">20%</strong>
              </div>
              <div className="mb-1 flex items-center justify-between text-sm text-slate-300">
                <span>Traffic status</span>
                <strong className="text-white">Normal</strong>
              </div>
              <p className="text-xs text-emerald-300">ShiftShield Active in {userZone.replace("_", " ")}</p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                className="rounded-xl border border-slate-500/30 bg-slate-900/60 px-2 py-3 text-sm font-medium text-slate-100"
                onClick={() => setStep("buy")}
              >
                Renew Weekly Cover
              </button>
              <button
                className="rounded-xl border border-slate-500/30 bg-slate-900/60 px-2 py-3 text-sm font-medium text-slate-100"
                onClick={() => setStep("tracking")}
              >
                Live Disruption
              </button>
            </div>
          </div>
        )}

        {step === "buy" && (
          <div className="mt-3 grid gap-2.5">
            <div className="rounded-2xl border border-violet-400/40 bg-gradient-to-br from-violet-400/20 to-violet-400/5 p-3">
              <p className="text-xs text-slate-300">Weekly Pass</p>
              <h3 className="mt-1 text-4xl font-extrabold text-white">{formatINR(total)}</h3>
              <p className="mt-1 text-sm text-slate-300">Heavy rain expected this week (+{formatINR(weather)})</p>
            </div>
            <div className="rounded-2xl border border-slate-500/30 bg-slate-900/60 p-3">
              {[
                ["Base premium", formatINR(base)],
                ["ML: Zone drainage risk", formatINR(zone)],
                ["ML: Weather loading", formatINR(weather)],
                ["Payout cap", formatINR(cap)]
              ].map(([label, val]) => (
                <div key={label} className="mb-1 flex items-center justify-between text-sm text-slate-300">
                  <span>{label}</span>
                  <strong className="text-white">{val}</strong>
                </div>
              ))}
              {mlFeatures && (
                <div className="mt-2 text-[10px] text-slate-400 italic">
                  AI Context: Area rating {mlFeatures.zone_drainage_index}, Weather certainty {mlFeatures.weather_precipitation_probability}
                </div>
              )}
            </div>
            <button
              className="rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-4 py-3 font-semibold text-white"
              onClick={doBuy}
              disabled={isRegistering}
            >
              {isRegistering ? "Processing..." : "Pay with UPI"}
            </button>
            <button
              className="rounded-xl border border-slate-500/30 bg-transparent px-4 py-3 font-semibold text-slate-200"
              onClick={() => { localStorage.removeItem("ss_phone"); setStep("register"); }}
            >
              Logout
            </button>
          </div>
        )}

        {step === "tracking" && (
          <div className="mt-3 grid gap-2.5">
            <div className="rounded-2xl border border-amber-400/50 bg-gradient-to-br from-amber-500/20 to-amber-500/5 p-3">
              <p className="text-xs text-slate-300">Event Triggered</p>
              <h3 className="mt-1 text-xl font-bold text-white">Disruption Detected</h3>
              <p className="mt-1 text-sm text-slate-300">Monitoring payout condition now.</p>
            </div>
            <div className="grid place-items-center gap-3 rounded-2xl border border-slate-500/30 bg-slate-900/60 p-4 text-sm text-slate-400">
              <div className="h-[120px] w-[120px] animate-spin-slow rounded-full border-[8px] border-amber-500/20 border-t-amber-400" />
              <span>Monitoring for payout window...</span>
            </div>
            <button
              className="rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 px-4 py-3 font-semibold text-white disabled:opacity-70"
              onClick={trigger}
              disabled={isTriggering}
            >
              {isTriggering ? "Triggering..." : "Simulate Trigger + Payout"}
            </button>
            <button
              className="rounded-xl border border-slate-500/30 bg-transparent px-4 py-3 font-semibold text-slate-200"
              onClick={() => setStep("home")}
            >
              Back
            </button>
          </div>
        )}

        {step === "success" && (
          <div className="mt-8 grid gap-3 text-center">
            <h3 className="text-4xl font-extrabold text-white">{formatINR(payoutAmount)}</h3>
            <p className="text-sm text-slate-300">Protected earnings sent to bank ****1234</p>
            <div className="rounded-2xl border border-slate-500/30 bg-slate-900/60 p-3 text-left">
              {[
                ["Trigger", "Disruption (Auto)"],
                ["Status", "Paid"]
              ].map(([label, val]) => (
                <div key={label} className="mb-1 flex items-center justify-between text-sm text-slate-300">
                  <span>{label}</span>
                  <strong className={label === "Status" ? "text-emerald-300" : "text-white"}>{val}</strong>
                </div>
              ))}
            </div>
            <button
              className="rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-4 py-3 font-semibold text-white"
              onClick={() => setStep("home")}
            >
              Back to Dashboard
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

export function App() {
  const appMode = useMemo(
    () => (window.location.pathname.toLowerCase().includes("worker-prototype") ? "worker" : "dashboard"),
    []
  );
  const [metrics, setMetrics] = useState(null);
  const [events, setEvents] = useState([]);
  const [ledger, setLedger] = useState([]);
  const [zone, setZone] = useState("hsr_layout");
  const [weather, setWeather] = useState("heavy");
  const [pricing, setPricing] = useState(null);
  const [loading, setLoading] = useState(false);
  const [triggering, setTriggering] = useState(false);
  const [payoutAmount, setPayoutAmount] = useState(375);
  const [lastRefresh, setLastRefresh] = useState("");
  const [error, setError] = useState("");

  const riskTone = useMemo(() => {
    const total = metrics?.total_expected_loss ?? 0;
    const premium = metrics?.total_premium_collected ?? 1;
    const ratio = total / premium;
    if (ratio > 0.95) return "high";
    if (ratio > 0.8) return "medium";
    return "low";
  }, [metrics]);

  const riskClass =
    riskTone === "high"
      ? "bg-rose-500/20 text-rose-200"
      : riskTone === "medium"
        ? "bg-amber-500/20 text-amber-200"
        : "bg-emerald-500/20 text-emerald-200";

  const loadPricing = async (z = zone, w = weather) => {
    const data = await fetchJson(`/api/pricing/preview?zone=${z}&weather=${w}`);
    setPricing(data.pricing);
  };

  const refresh = async () => {
    setLoading(true);
    setError("");
    try {
      const [metricsData, eventsData, ledgerData] = await Promise.all([
        fetchJson("/api/metrics"),
        fetchJson("/api/events"),
        fetchJson("/api/ledger")
      ]);
      setMetrics(metricsData);
      setEvents((eventsData.events || []).slice(-10).reverse());
      setLedger((ledgerData.ledger || []).slice(-12).reverse());
      await loadPricing();
      setLastRefresh(new Date().toLocaleTimeString());
    } catch {
      setError("Could not load live data. Start node backend and retry.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh();
    const interval = setInterval(refresh, 5000);
    return () => clearInterval(interval);
  }, [zone, weather]);

  const recalc = async () => {
    try {
      await loadPricing(zone, weather);
    } catch {
      setError("Pricing API unavailable.");
    }
  };

  const runWorkerDemoTrigger = async () => {
    setTriggering(true);
    let success = false;
    try {
      const payload = {
        event_type: "flash_flood",
        zone: "hsr_layout",
        severity: "high",
        duration_hours: 3,
        oracle_source: "ReactPrototype"
      };
      const data = await fetchJson("/webhook/disruption", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      setPayoutAmount(data?.payout?.amount || 375);
      await refresh();
      success = true;
    } catch {
      setError("Failed to trigger webhook.");
    } finally {
      setTriggering(false);
    }
    return success;
  };

  if (appMode === "worker") {
    return (
      <div className="min-h-screen bg-ss-bg bg-[radial-gradient(1300px_700px_at_10%_-10%,#18233e_0%,transparent_60%),radial-gradient(1100px_650px_at_100%_0%,#123049_0%,transparent_55%)] text-slate-100">
        <main className="mx-auto max-w-[560px] px-5 py-7">
          <header className="mb-4">
            <h1 className="text-3xl font-extrabold">ShiftShield Worker Demo</h1>
            <p className="mt-2 text-sm text-slate-400">Story-first payout journey crafted for hackathon judging.</p>
            <div className="mt-3 flex items-center gap-3">
              <a
                href="/dashboard"
                className="rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-2 text-sm font-semibold text-white"
              >
                Open Admin Dashboard
              </a>
              <span className="text-xs text-slate-400">Last sync: {lastRefresh || "--"}</span>
            </div>
          </header>
          {error && (
            <div className="mb-3 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3 py-2 text-sm text-rose-200">
              {error}
            </div>
          )}
          <WorkerFlow
            pricing={pricing}
            onRunDemo={runWorkerDemoTrigger}
            isTriggering={triggering}
            payoutAmount={payoutAmount}
          />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-ss-bg bg-[radial-gradient(1300px_700px_at_10%_-10%,#18233e_0%,transparent_60%),radial-gradient(1100px_650px_at_100%_0%,#123049_0%,transparent_55%)] text-slate-100">
      <main className="mx-auto max-w-[1320px] px-5 py-7">
        <header className="mb-5 flex flex-col justify-between gap-3 lg:flex-row lg:items-start">
          <div>
            <h1 className="text-3xl font-extrabold">ShiftShield Command Center</h1>
            <p className="mt-2 max-w-3xl text-sm text-slate-400">
              Hackathon-grade Phase 1 experience: live operations + worker wow moment.
            </p>
          </div>
          <div className="flex flex-col items-start gap-2 lg:items-end">
            <button
              onClick={refresh}
              disabled={loading}
              className="rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-70"
            >
              {loading ? "Refreshing..." : "Refresh Data"}
            </button>
            <a
              href="/worker-prototype"
              className="rounded-xl bg-gradient-to-r from-violet-500 to-indigo-600 px-4 py-2 text-sm font-semibold text-white"
            >
              Open Worker Demo
            </a>
            <span className="text-xs text-slate-400">Last sync: {lastRefresh || "--"}</span>
          </div>
        </header>

        {error && (
          <div className="mb-4 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3 py-2 text-sm text-rose-200">
            {error}
          </div>
        )}

        <section className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            label="Active Policies"
            value={metrics ? metrics.active_policies : "--"}
            tone="cyan"
            subtitle="Weekly protected workforce"
          />
          <MetricCard
            label="Premium Collected"
            value={metrics ? formatINR(metrics.total_premium_collected) : "--"}
            tone="violet"
            subtitle="Current week gross premium"
          />
          <MetricCard
            label="Expected Loss"
            value={metrics ? formatINR(metrics.total_expected_loss) : "--"}
            tone="amber"
            subtitle="Forecast with active disruptions"
          />
          <MetricCard
            label="Fraud Alerts"
            value={metrics ? metrics.fraud_alerts : "--"}
            tone="rose"
            subtitle="Anomalies flagged for review"
          />
        </section>

        <section className="mt-3 grid grid-cols-1 gap-3 xl:grid-cols-[2fr_1fr]">
          <article className="rounded-2xl border border-slate-500/30 bg-slate-900/60 p-4 backdrop-blur">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold">Live Disruption Map</h2>
              <span className={`rounded-full px-3 py-1 text-xs ${riskClass}`}>Risk {riskTone}</span>
            </div>
            <p className="mt-2 text-sm text-slate-400">
              Visual event intelligence for HSR, Koramangala, and Yelahanka zones.
            </p>
            <div className="relative mt-3 min-h-[310px] overflow-hidden rounded-2xl border border-slate-500/30 bg-gradient-to-br from-[#0b1220] via-[#10263c] to-[#1d243c]">
              <div className="absolute left-[19%] top-[34%] h-16 w-16 animate-pulse-ring rounded-full border-2 border-rose-500 shadow-[0_0_40px_rgba(244,63,94,0.34)]" />
              <div className="absolute left-[62%] top-[56%] h-10 w-10 animate-pulse-ring rounded-full border-2 border-amber-500 shadow-[0_0_36px_rgba(245,158,11,0.34)] [animation-delay:0.6s]" />
              <div className="absolute left-[73%] top-[24%] h-8 w-8 animate-pulse-ring rounded-full border-2 border-cyan-500 shadow-[0_0_34px_rgba(34,211,238,0.34)] [animation-delay:1.1s]" />
            </div>
            <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-400">
              <span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-rose-500" />critical</span>
              <span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-amber-500" />warning</span>
              <span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-cyan-500" />stable</span>
            </div>
            <div className="mt-3 grid max-h-[220px] gap-2 overflow-auto pr-1">
              {events.length ? events.map((event) => <EventItem key={event.id} event={event} />) : <p>No events yet.</p>}
            </div>
          </article>

          <aside className="rounded-2xl border border-slate-500/30 bg-slate-900/60 p-4 backdrop-blur">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold">AI Premium Engine</h2>
              <span className="rounded-full border border-slate-500/30 px-3 py-1 text-xs text-slate-300">
                Dynamic weekly pricing
              </span>
            </div>
            <div className="mt-3 grid gap-2">
              <label className="text-xs text-slate-400">Zone</label>
              <select
                value={zone}
                onChange={(e) => setZone(e.target.value)}
                className="rounded-xl border border-slate-500/30 bg-slate-950/60 px-3 py-2 text-sm"
              >
                {ZONES.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
              <label className="mt-1 text-xs text-slate-400">Weather Forecast</label>
              <select
                value={weather}
                onChange={(e) => setWeather(e.target.value)}
                className="rounded-xl border border-slate-500/30 bg-slate-950/60 px-3 py-2 text-sm"
              >
                {WEATHERS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
              <button
                onClick={recalc}
                className="mt-2 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 px-4 py-2 text-sm font-semibold text-white"
              >
                Recalculate Premium
              </button>
            </div>
            <div className="mt-3 grid gap-2 rounded-xl border border-slate-500/30 bg-slate-950/60 p-3 text-sm text-slate-300">
              <div className="flex items-center justify-between">
                <span>Base</span>
                <strong>{formatINR(pricing?.base_premium)}</strong>
              </div>
              <div className="flex items-center justify-between">
                <span>Zone</span>
                <strong>{formatINR(pricing?.zone_modifier)}</strong>
              </div>
              <div className="flex items-center justify-between">
                <span>Weather</span>
                <strong>{formatINR(pricing?.weather_loading)}</strong>
              </div>
              <div className="mt-1 flex items-center justify-between border-t border-dashed border-slate-500/40 pt-2">
                <span>Total Weekly Premium</span>
                <strong className="text-cyan-300">{formatINR(pricing?.total_weekly_premium)}</strong>
              </div>
            </div>
            <p className="mt-2 text-sm text-slate-400">
              Transparent copy for riders: Your premium is {formatINR(pricing?.total_weekly_premium)} because weather
              risk is high this week.
            </p>
          </aside>
        </section>

        <section className="mt-3 grid grid-cols-1 gap-3 xl:grid-cols-[1.5fr_1fr]">
          <article className="rounded-2xl border border-slate-500/30 bg-slate-900/60 p-4 backdrop-blur">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold">Payout Ledger</h2>
              <span className="rounded-full border border-slate-500/30 px-3 py-1 text-xs text-slate-300">
                Real-time webhook outcomes
              </span>
            </div>
            <div className="mt-3 grid max-h-[220px] gap-2 overflow-auto pr-1">
              {ledger.length ? ledger.map((row) => <LedgerItem key={row.id} row={row} />) : <p>No payouts yet.</p>}
            </div>
          </article>
          <WorkerFlow
            pricing={pricing}
            onRunDemo={runWorkerDemoTrigger}
            isTriggering={triggering}
            payoutAmount={payoutAmount}
          />
        </section>
      </main>
    </div>
  );
}
