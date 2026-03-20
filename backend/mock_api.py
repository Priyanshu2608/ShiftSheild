import argparse
import json
import mimetypes
from datetime import datetime, timezone
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse


BASE_PREMIUM = 15
ZONE_MODIFIERS = {
    "hsr_layout": 10,
    "koramangala": 8,
    "yelahanka": 0,
}
WEATHER_LOADINGS = {
    "clear": 0,
    "moderate": 10,
    "heavy": 20,
}

STATE = {
    "active_policies": 42,
    "events": [],
    "ledger": [],
    "next_event_id": 1,
    "next_payout_id": 1,
}


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def compute_weekly_premium(zone: str, weather: str) -> dict:
    zone_modifier = ZONE_MODIFIERS.get(zone, 0)
    weather_loading = WEATHER_LOADINGS.get(weather, 0)
    total = BASE_PREMIUM + zone_modifier + weather_loading
    return {
        "base_premium": BASE_PREMIUM,
        "zone_modifier": zone_modifier,
        "weather_loading": weather_loading,
        "total_weekly_premium": total,
        "payout_cap_weekly": 1200,
    }


def _safe_positive_number(value, fallback: float) -> float:
    try:
        parsed = float(value)
    except (TypeError, ValueError):
        return fallback
    return parsed if parsed > 0 else fallback


def compute_payout(event: dict) -> dict:
    event_type = event.get("event_type", "unknown")
    duration_hours = _safe_positive_number(event.get("duration_hours"), 1.0)
    duration_days = _safe_positive_number(event.get("duration_days"), 1.0)
    if event_type == "flash_flood":
        covered_hours = min(duration_hours, 4.0)
        amount = int(round(125 * covered_hours))
        return {"amount": amount, "status": "paid", "logic": "Rs125/hr up to 4 hrs"}
    if event_type == "heatwave_risk":
        return {"amount": 250, "status": "paid", "logic": "Flat Rs250"}
    if event_type == "system_outage":
        amount = int(round(100 * duration_hours))
        return {"amount": amount, "status": "paid", "logic": "Rs100/hr"}
    if event_type == "civic_block":
        amount = int(round(800 * duration_days))
        if bool(event.get("admin_approved")):
            return {"amount": amount, "status": "paid", "logic": "Rs800/day"}
        return {"amount": amount, "status": "pending_review", "logic": "Admin approval required"}
    return {"amount": 0, "status": "ignored", "logic": "Unsupported trigger"}


class ShiftShieldHandler(BaseHTTPRequestHandler):
    server_version = "ShiftShieldMock/1.0"

    def _read_json(self):
        raw_length = self.headers.get("Content-Length", "0")
        try:
            length = int(raw_length)
        except ValueError:
            self._send_json({"error": "Invalid Content-Length"}, HTTPStatus.BAD_REQUEST)
            return None
        body = self.rfile.read(length) if length > 0 else b""
        if not body:
            return {}
        try:
            return json.loads(body.decode("utf-8"))
        except json.JSONDecodeError:
            self._send_json({"error": "Invalid JSON body"}, HTTPStatus.BAD_REQUEST)
            return None

    def _send_json(self, payload: dict, status: HTTPStatus = HTTPStatus.OK):
        data = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def _send_html(self, content: str, status: HTTPStatus = HTTPStatus.OK):
        data = content.encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def _send_bytes(
        self,
        data: bytes,
        content_type: str = "application/octet-stream",
        status: HTTPStatus = HTTPStatus.OK,
    ):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def _frontend_file(self, filename: str) -> Path:
        return Path(__file__).resolve().parent.parent.joinpath("frontend", filename)

    def _serve_file(self, filename: str):
        file_path = self._frontend_file(filename)
        if not file_path.exists():
            self._send_json({"error": f"{filename} not found"}, HTTPStatus.NOT_FOUND)
            return
        self._send_html(file_path.read_text(encoding="utf-8"))

    def _vite_dist_dir(self) -> Path:
        return Path(__file__).resolve().parent.parent.joinpath("frontend", "app", "dist")

    def _serve_vite_index(self) -> bool:
        index_path = self._vite_dist_dir().joinpath("index.html")
        if not index_path.exists():
            return False
        self._send_bytes(index_path.read_bytes(), "text/html; charset=utf-8")
        return True

    def _serve_vite_asset(self, route: str) -> bool:
        dist_dir = self._vite_dist_dir()
        if not dist_dir.exists():
            return False
        relative = route.lstrip("/")
        target = dist_dir.joinpath(relative)
        try:
            resolved_target = target.resolve()
            resolved_dist = dist_dir.resolve()
        except OSError:
            return False
        if resolved_dist not in resolved_target.parents:
            return False
        if not resolved_target.exists() or not resolved_target.is_file():
            return False
        content_type, _ = mimetypes.guess_type(str(resolved_target))
        if not content_type:
            content_type = "application/octet-stream"
        if content_type.startswith("text/"):
            content_type = f"{content_type}; charset=utf-8"
        self._send_bytes(resolved_target.read_bytes(), content_type)
        return True

    def _metrics(self) -> dict:
        total_payouts = sum(item["amount"] for item in STATE["ledger"] if item["status"] == "paid")
        total_pending = sum(item["amount"] for item in STATE["ledger"] if item["status"] == "pending_review")
        live_premium = compute_weekly_premium("hsr_layout", "heavy")["total_weekly_premium"]
        total_premium_collected = STATE["active_policies"] * live_premium
        expected_loss = total_payouts + total_pending + 18000
        return {
            "active_policies": STATE["active_policies"],
            "total_premium_collected": total_premium_collected,
            "total_expected_loss": expected_loss,
            "total_payouts": total_payouts,
            "pending_reviews": sum(1 for item in STATE["ledger"] if item["status"] == "pending_review"),
            "fraud_alerts": sum(1 for item in STATE["ledger"] if item.get("fraud_flag") is True),
        }

    def do_GET(self):
        parsed = urlparse(self.path)
        route = parsed.path
        query = parse_qs(parsed.query)

        if route.startswith("/assets/") or route in ("/vite.svg", "/favicon.svg"):
            if self._serve_vite_asset(route):
                return
            self._send_json({"error": "Asset not found"}, HTTPStatus.NOT_FOUND)
            return
        if route in ("/", "/dashboard", "/worker-prototype"):
            if self._serve_vite_index():
                return
        if route in ("/", "/dashboard"):
            self._serve_file("admin_dashboard.html")
            return
        if route == "/worker-prototype":
            self._serve_file("worker_prototype.html")
            return
        if route == "/health":
            self._send_json({"status": "ok", "time": utc_now_iso()})
            return
        if route == "/api/events":
            self._send_json({"events": STATE["events"][-50:]})
            return
        if route == "/api/ledger":
            self._send_json({"ledger": STATE["ledger"][-50:]})
            return
        if route == "/api/metrics":
            self._send_json(self._metrics())
            return
        if route == "/api/pricing/preview":
            zone = query.get("zone", ["hsr_layout"])[0]
            weather = query.get("weather", ["heavy"])[0]
            self._send_json(
                {
                    "zone": zone,
                    "weather": weather,
                    "pricing": compute_weekly_premium(zone, weather),
                }
            )
            return

        self._send_json({"error": "Route not found"}, HTTPStatus.NOT_FOUND)

    def do_POST(self):
        parsed = urlparse(self.path)
        if parsed.path != "/webhook/disruption":
            self._send_json({"error": "Route not found"}, HTTPStatus.NOT_FOUND)
            return
        payload = self._read_json()
        if payload is None:
            return

        event_id = STATE["next_event_id"]
        STATE["next_event_id"] += 1

        event = {
            "id": event_id,
            "event_type": payload.get("event_type", "unknown"),
            "zone": payload.get("zone", "unknown"),
            "severity": payload.get("severity", "medium"),
            "duration_hours": _safe_positive_number(payload.get("duration_hours"), 1.0),
            "duration_days": _safe_positive_number(payload.get("duration_days"), 1.0),
            "oracle_source": payload.get("oracle_source", "simulator"),
            "created_at": utc_now_iso(),
        }
        STATE["events"].append(event)

        payout_result = compute_payout({**payload, **event})
        payout = {
            "id": STATE["next_payout_id"],
            "event_id": event_id,
            "amount": payout_result["amount"],
            "status": payout_result["status"],
            "logic": payout_result["logic"],
            "fraud_flag": bool(payload.get("fraud_flag", False)),
            "created_at": utc_now_iso(),
        }
        STATE["next_payout_id"] += 1
        STATE["ledger"].append(payout)

        self._send_json(
            {
                "message": "Disruption ingested",
                "event": event,
                "payout": payout,
            },
            HTTPStatus.CREATED,
        )

    def log_message(self, format_str, *args):
        return


def parse_args():
    parser = argparse.ArgumentParser(description="ShiftShield mock API server")
    parser.add_argument("--host", default="127.0.0.1", help="Bind host")
    parser.add_argument("--port", type=int, default=8000, help="Bind port")
    return parser.parse_args()


def main():
    args = parse_args()
    server = ThreadingHTTPServer((args.host, args.port), ShiftShieldHandler)
    print(f"ShiftShield mock API running at http://{args.host}:{args.port}")
    print("Routes: /dashboard, /worker-prototype, /api/*, /webhook/disruption")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
