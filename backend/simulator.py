import argparse
import json
import random
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone


EVENT_TEMPLATES = [
    {
        "event_type": "flash_flood",
        "zone": "hsr_layout",
        "severity": "high",
        "duration_hours": 3,
        "oracle_source": "IMD+Traffic",
    },
    {
        "event_type": "heatwave_risk",
        "zone": "koramangala",
        "severity": "high",
        "duration_hours": 2,
        "oracle_source": "OpenWeatherMap",
    },
    {
        "event_type": "system_outage",
        "zone": "hsr_layout",
        "severity": "medium",
        "duration_hours": 1,
        "oracle_source": "DowntimeMonitor",
    },
    {
        "event_type": "civic_block",
        "zone": "hsr_layout",
        "severity": "critical",
        "duration_days": 1,
        "admin_approved": False,
        "oracle_source": "StateBulletin",
    },
]


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def post_json(url: str, payload: dict, timeout: int = 10) -> dict:
    data = json.dumps(payload).encode("utf-8")
    request = urllib.request.Request(
        url=url,
        data=data,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(request, timeout=timeout) as response:
        body = response.read().decode("utf-8")
        return json.loads(body)


def build_event(force_type: str | None) -> dict:
    if force_type:
        for item in EVENT_TEMPLATES:
            if item["event_type"] == force_type:
                return {**item}
        raise ValueError(f"Unknown event type: {force_type}")
    return {**random.choice(EVENT_TEMPLATES)}


def parse_args():
    parser = argparse.ArgumentParser(description="ShiftShield disruption simulator")
    parser.add_argument(
        "--target",
        default="http://127.0.0.1:8000/webhook/disruption",
        help="Webhook endpoint",
    )
    parser.add_argument("--count", type=int, default=4, help="Number of events to emit")
    parser.add_argument("--interval", type=float, default=1.0, help="Seconds between events")
    parser.add_argument(
        "--event-type",
        choices=[item["event_type"] for item in EVENT_TEMPLATES],
        help="Emit only this event type",
    )
    return parser.parse_args()


def main():
    args = parse_args()
    print(f"Sending {args.count} simulated event(s) to {args.target}")
    for idx in range(args.count):
        event = build_event(args.event_type)
        event["simulated_at"] = now_iso()
        try:
            response = post_json(args.target, event)
            payout = response.get("payout", {})
            amount = payout.get("amount", 0)
            status = payout.get("status", "unknown")
            print(
                f"[{idx + 1}/{args.count}] {event['event_type']} -> payout Rs{amount} ({status})"
            )
        except urllib.error.URLError as exc:
            print(f"[{idx + 1}/{args.count}] failed to post event: {exc}")
            break
        except json.JSONDecodeError:
            print(f"[{idx + 1}/{args.count}] invalid JSON response from server")
            break
        if idx + 1 < args.count:
            time.sleep(max(args.interval, 0))


if __name__ == "__main__":
    main()

