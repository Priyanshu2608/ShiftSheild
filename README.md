# ShiftShield Phase 1 Demo Pack

This folder implements the Phase 1 build scope from `PHASE1_IDEA_DOCUMENT.md`.

## Deliverables Included

1. **Worker App Clickable Prototype (React + Vite build)**  
   `phase1\frontend\app\src\App.jsx`
2. **Core Backend Simulation (Mock API + Webhook Receiver)**  
   `phase1\backend\server.js`
3. **Weather/Disruption Simulator Script**  
   `phase1\backend\simulator.js`
4. **Admin Dashboard UI Mock (React + Vite build)**  
   `phase1\frontend\app\src\App.jsx`

## Quick Start

1. Build the React frontend:

   ```bash
   cd phase1\frontend\app
   npm install
   npm run build
   cd ..\..\..
   ```

2. Install/start the Node.js backend:

   ```bash
   cd phase1\backend
   npm install
   npm run start
   ```

3. Open in browser:
   - Admin dashboard: `http://127.0.0.1:8000/dashboard`
   - Worker prototype: `http://127.0.0.1:8000/worker-prototype`

4. Trigger live mock events:

   ```bash
   cd phase1\backend
   npm run simulate -- --target http://127.0.0.1:8000/webhook/disruption
   ```

## Pricing Logic Used

`Weekly Premium = Base Risk Coverage + Dynamic Zone Risk + Predictive Weather Loading`

- Base premium: `Rs 15`
- Zone modifier: based on city zone risk
- Weather loading: runtime input from admin calculator

## Notes

- If React assets are not built yet, fallback HTML pages will prompt build steps.
- Node backend auto-serves `phase1\frontend\app\dist` when present.
- For Vite dev mode, run `npm run dev` in `phase1\frontend\app` (API/webhook routes are proxied to `127.0.0.1:8000`).

