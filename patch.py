import sys

file_path = r"c:\workhub\guidewire\shiftshield\frontend\app\src\App.jsx"

with open(file_path, "r", encoding="utf-8") as f:
    content = f.read()

new_worker_flow = """function WorkerFlow({ pricing, onRunDemo, isTriggering, payoutAmount }) {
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
}"""

import re
pattern = re.compile(r"function WorkerFlow\(\{ pricing, onRunDemo, isTriggering, payoutAmount \}\) \{.*?\n\}\n\nexport function App", re.DOTALL)

if pattern.search(content):
    new_content = pattern.sub(new_worker_flow + "\n\nexport function App", content)
    with open(file_path, "w", encoding="utf-8") as f:
        f.write(new_content)
    print("Patched successfully")
else:
    print("Could not find pattern in App.jsx")
