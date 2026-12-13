"""Write made-up history so the site can be previewed before the IBKR connection is live.

    python3 -m pipeline.sample          (writes data/history/*.csv and a SAMPLE marker)

The marker makes every page carry a "Sample data" banner. Delete data/history/ before going live,
or simply run pipeline.ibkr_flex, which removes the marker on its first real write.
"""
from __future__ import annotations

import datetime as dt
import random
from pathlib import Path

from pipeline.build import read_csv, load_json
from pipeline.ibkr_flex import HIST, write_csv

ROOT = Path(__file__).resolve().parent.parent

# symbol: (target position value in USD, daily vol of the instrument)
SIZES = {
    "IEF": (150000, 0.004), "HYG": (110000, 0.004), "LQD": (70000, 0.005), "FXE": (-90000, 0.004),
    "CPER": (60000, 0.014), "EWZ": (50000, 0.016), "BIL": (120000, 0.0002),
    "NVDA": (40000, 0.028), "MSFT": (35000, 0.015), "NKE": (28000, 0.02), "LLY": (-30000, 0.02),
    "CAT": (30000, 0.017), "XOM": (28000, 0.014),
    "GLD": (60000, 0.011), "ARKK": (-35000, 0.03), "DBMF": (70000, 0.008), "MNA": (60000, 0.003),
}


def main() -> None:
    cfg = load_json(ROOT / "config" / "fund.json")
    alloc = read_csv(ROOT / "config" / "allocations.csv")
    start = {r["symbol"]: r["from"] for r in alloc}
    rnd = random.Random(7)
    d = dt.date.fromisoformat(cfg["inception"])
    end = dt.date(2026, 12, 11)
    nav = float(cfg["starting_capital"])
    nav_rows = [{"date": d.isoformat(), "nav": f"{nav:.2f}", "flows": "0"}]
    pnl_rows, values = [], {s: 0.0 for s in SIZES}
    market = 0.0
    d += dt.timedelta(days=1)
    while d <= end:
        if d.weekday() < 5:
            iso = d.isoformat()
            market = rnd.gauss(0.0004, 0.008)
            day_total = 0.0
            for s, (size, vol) in SIZES.items():
                if iso < start[s]:
                    continue
                if values[s] == 0.0:
                    values[s] = float(size)
                beta = 1.0 if vol > 0.01 else 0.2
                r = beta * market + rnd.gauss(0.0003 if size > 0 else -0.0002, vol)
                p = values[s] * r
                values[s] += p
                day_total += p
                pnl_rows.append({"date": iso, "symbol": s, "asset_category": "STK", "pnl": f"{p:.2f}"})
            interest = nav * 0.035 / 360 * 0.5
            nav += day_total + interest
            nav_rows.append({"date": iso, "nav": f"{nav:.2f}", "flows": "0"})
        d += dt.timedelta(days=1)
    write_csv(HIST / "nav.csv", ["date", "nav", "flows"], nav_rows)
    write_csv(HIST / "symbol_pnl.csv", ["date", "symbol", "asset_category", "pnl"], pnl_rows)
    write_csv(HIST / "positions_latest.csv", ["date", "symbol", "asset_category", "position", "mark", "value"],
              [{"date": end.isoformat(), "symbol": s, "asset_category": "STK", "position": "0", "mark": "0",
                "value": f"{v:.2f}"} for s, v in values.items() if v])
    (HIST / "SAMPLE").write_text("This history is made up. Delete this folder before going live.\n")
    print(f"sample history written: {len(nav_rows)} NAV rows, {len(pnl_rows)} instrument rows")


if __name__ == "__main__":
    main()
