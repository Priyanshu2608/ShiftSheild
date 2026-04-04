# 🛡️ ShiftShield: The Gig Worker Micro-Insurance Platform

Welcome to the ShiftShield Hackathon Submission! This repository contains our end-to-end prototype, merging the original Phase 1 idea with a fully functioning Phase 2 (Automation & Protection) implementation.

## ✨ Core Features (Phase 2 Completed)

1. **End-to-End Registration & Policy Management:** Gig workers can seamlessly onboard, define their delivery platform (Blinkit, Zepto, Swiggy Instamart), and purchase Parametric Insurance coverage for their weekly shifts.
2. **AI-Driven Dynamic Pricing:** Weekly premiums are not static. Our pricing engine dynamically weights premiums using hyper-local risk factors simulating an ML pipeline (Area drainage health index, live weather rainfall probabilities).
3. **Proactive Automated Triggers:** Instead of waiting for a worker to click a button, a background daemon (`oracle_triggers.js`) simulates connections to 3 essential live APIs (IMD Weather/Heatwave alerts, Downdetector platform outages).
4. **Seamless Zero-Touch Claims:** If a flash flood hits or the app server crashes, the oracle pings our backend webhook. The smart ledger validates active worker policies against the incident radius and issues an instant payout. **Zero paperwork.**

## 📦 Project Structure

1. **Frontend (Worker UI + Admin Command Center)**  
   Built with React + Vite + TailwindCSS. Contains the multi-step worker prototype (Registration -> AI Checkout -> Dashboard) and the Live Ledger Command Center.  
   Location: `frontend/app/`
2. **Backend Server (Mock DB, Webhooks, Pricing Engine)**  
   Built with Node.js and standard `http`. Handles `/api/register`, `/api/policy`, and `/webhook/disruption`.  
   Location: `backend/server.js`
3. **Disruption Oracles**  
   A background daemon script that simulates external live data polling and fires events.  
   Location: `backend/oracle_triggers.js`

## 🚀 Quick Start Guide

### 1. Start the Backend & Oracles
Open a terminal and start the server and background triggers:
```bash
cd shiftshield/backend
npm install
node server.js &
node oracle_triggers.js &
```

### 2. Start the Frontend Application
Open a new terminal and fire up the Vite dev server:
```bash
cd shiftshield/frontend/app
npm install
npm run dev
```

### 3. Open in Browser
- **Worker Prototype UX:** `http://localhost:5173/worker-prototype`
- **Admin/Command Center:** `http://localhost:5173/dashboard`

## 🧪 How to Demo the Zero-Touch Claim Flow
1. Open the **Worker Prototype** and register a new user.
2. Notice the **AI Context** snippet when paying for your Weekly Cover. Purchase the UI cover.
3. Once on the Dashboard, click on "Live Disruption" to monitor events.
4. Open the **Command Center** in a new tab. In 10-20 seconds, the background `oracle_triggers.js` will simulate an external disaster (e.g. Flash Flood).
5. The Command Center's ledger will instantly update to 'Paid', and the Worker App will transition to a confetti "Payout Successful" mode.
