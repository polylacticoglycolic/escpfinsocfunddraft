"""Fetch the fund's records from Interactive Brokers' Flex Web Service and add them to data/history.

    IBKR_FLEX_TOKEN=... IBKR_FLEX_QUERY_ID=... python3 -m pipeline.ibkr_flex
    python3 -m pipeline.ibkr_flex --backfill 2026-11-02 2026-12-11
    python3 -m pipeline.ibkr_flex --file statement.xml      (parse a report saved by hand)

The Flex query (set up once in Client Portal, see README) must be an Activity Flex Query in XML with
these sections, everything in base currency:
  * Net Asset Value (NAV) in Base       -> one NAV per report date
  * Change in NAV                       -> deposits and withdrawals, so returns are time-weighted
  * Mark-to-Market Performance Summary  -> P&L per instrument, which is how each desk is scored
  * Open Positions                      -> what is held, reduced to counts and exposure on the site

Run it once a day with the query's period set to "Last Business Day". Per-instrument P&L is only
recorded from one-day reports, because a multi-day report gives one total per instrument and the
site needs it per session. --backfill asks for one day at a time to rebuild that history.

Standard library only. The token is read from the environment and never written anywhere.
"""
from __future__ import annotations

import argparse
import csv
import datetime as dt
import os
import re
import sys
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

BASE = "https://ndcdyn.interactivebrokers.com/AccountManagement/FlexWebService"
HIST = Path(__file__).resolve().parent.parent / "data" / "history"
UA = {"User-Agent": "finsoc-fund-site/1.0"}

NAV_CSV = HIST / "nav.csv"
PNL_CSV = HIST / "symbol_pnl.csv"
POS_CSV = HIST / "positions_latest.csv"


class FlexError(RuntimeError):
    pass


def _get(url: str, params: dict, timeout: int = 60) -> str:
    q = urllib.parse.urlencode(params)
    req = urllib.request.Request(f"{url}?{q}", headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read().decode("utf-8", "replace")


def fetch(token: str, query_id: str, fd: str | None = None, td: str | None = None,
          wait: float = 5.0, tries: int = 12) -> str:
    """One report as XML text. fd and td (yyyymmdd) override the query's own period."""
    params = {"t": token, "q": query_id, "v": "3"}
    if fd and td:
        params.update({"fd": fd, "td": td})
    resp = ET.fromstring(_get(f"{BASE}/SendRequest", params))
    if resp.findtext("Status") != "Success":
        raise FlexError(f"SendRequest failed: {resp.findtext('ErrorCode')} {resp.findtext('ErrorMessage')}")
    ref = resp.findtext("ReferenceCode")
    for _ in range(tries):
        time.sleep(wait)
        text = _get(f"{BASE}/GetStatement", {"t": token, "q": ref, "v": "3"})
        if "<FlexQueryResponse" in text:
            return text
        # 1019 = statement generation in progress, try again
        m = re.search(r"<ErrorCode>(\d+)</ErrorCode>", text)
        if not m or m.group(1) not in ("1019", "1018"):
            raise FlexError(f"GetStatement failed: {text[:300]}")
    raise FlexError("statement was not ready in time")


def iso(d: str) -> str:
    """IBKR dates come as 20261211, 2026-12-11 or 12/11/2026 depending on the query's settings."""
    digits = re.sub(r"\D", "", d or "")
    if len(digits) == 8 and "/" in (d or ""):
        mm, dd, yyyy = digits[:2], digits[2:4], digits[4:]
        return f"{yyyy}-{mm}-{dd}"
    if len(digits) >= 8:
        return f"{digits[:4]}-{digits[4:6]}-{digits[6:8]}"
    raise ValueError(f"unreadable date {d!r}")


def num(x) -> float:
    try:
        return float(str(x).replace(",", ""))
    except (TypeError, ValueError):
        return 0.0


def parse(xml_text: str) -> dict:
    """{'nav': {date: nav}, 'flows': {date: amount}, 'pnl': [(date, symbol, cat, pnl)],
        'positions': [...], 'one_day': bool, 'to': date}"""
    root = ET.fromstring(xml_text)
    out = {"nav": {}, "flows": {}, "pnl": [], "positions": [], "one_day": False, "to": None}
    for st in root.iter("FlexStatement"):
        fd, td = iso(st.get("fromDate")), iso(st.get("toDate"))
        out["to"] = td
        out["one_day"] = fd == td
        for row in st.iter("EquitySummaryByReportDateInBase"):
            if row.get("reportDate"):
                out["nav"][iso(row.get("reportDate"))] = num(row.get("total"))
        for row in st.iter("ChangeInNAV"):
            flows = num(row.get("depositsWithdrawals")) + num(row.get("internalCashTransfers"))
            if flows and out["one_day"]:
                out["flows"][td] = out["flows"].get(td, 0.0) + flows
            if out["one_day"] and td not in out["nav"] and row.get("endingValue"):
                out["nav"][td] = num(row.get("endingValue"))
        if out["one_day"]:
            for row in st.iter("MTMPerformanceSummaryUnderlying"):
                sym = (row.get("symbol") or "").strip()
                if not sym or row.get("levelOfDetail", "").upper() == "SUMMARY":
                    continue
                pnl = num(row.get("total"))
                out["pnl"].append((td, sym, row.get("assetCategory", ""), pnl))
        for row in st.iter("OpenPosition"):
            sym = (row.get("symbol") or "").strip()
            if not sym or row.get("levelOfDetail", "SUMMARY").upper() not in ("SUMMARY", ""):
                continue
            out["positions"].append({
                "date": iso(row.get("reportDate") or st.get("toDate")),
                "symbol": sym,
                "asset_category": row.get("assetCategory", ""),
                "position": num(row.get("position")),
                "mark": num(row.get("markPrice")),
                "value": num(row.get("positionValue")),
            })
    return out


# ---- history files -------------------------------------------------------------------------

def read_csv(path: Path) -> list:
    if not path.exists():
        return []
    with path.open(newline="") as f:
        return [r for r in csv.DictReader(f)]


def write_csv(path: Path, fields: list, rows: list) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".tmp")
    with tmp.open("w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=fields)
        w.writeheader()
        w.writerows(rows)
    tmp.replace(path)


def merge(rep: dict) -> dict:
    """Add one parsed report to the history. Re-running a day replaces that day, never doubles it.
    The first real report clears any sample history, so made-up rows are never joined to real ones."""
    if (HIST / "SAMPLE").exists():
        for p in (NAV_CSV, PNL_CSV, POS_CSV, HIST / "SAMPLE"):
            p.unlink(missing_ok=True)
    nav ={r["date"]: r for r in read_csv(NAV_CSV)}
    for d, v in rep["nav"].items():
        nav[d] = {"date": d, "nav": f"{v:.2f}", "flows": nav.get(d, {}).get("flows", "0")}
    for d, v in rep["flows"].items():
        if d in nav:
            nav[d]["flows"] = f"{v:.2f}"
    write_csv(NAV_CSV, ["date", "nav", "flows"], [nav[d] for d in sorted(nav)])

    if rep["pnl"]:
        day = rep["to"]
        rows = [r for r in read_csv(PNL_CSV) if r["date"] != day]
        rows += [{"date": d, "symbol": s, "asset_category": c, "pnl": f"{p:.2f}"} for d, s, c, p in rep["pnl"]]
        rows.sort(key=lambda r: (r["date"], r["symbol"]))
        write_csv(PNL_CSV, ["date", "symbol", "asset_category", "pnl"], rows)

    if rep["positions"]:
        write_csv(POS_CSV, ["date", "symbol", "asset_category", "position", "mark", "value"], rep["positions"])
    return {"nav_days": len(rep["nav"]), "pnl_rows": len(rep["pnl"]), "positions": len(rep["positions"])}


def main(argv=None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--file", help="parse a saved Flex XML instead of calling IBKR")
    ap.add_argument("--backfill", nargs=2, metavar=("FROM", "TO"), help="one report per weekday, yyyy-mm-dd")
    a = ap.parse_args(argv)

    if a.file:
        print(merge(parse(Path(a.file).read_text())))
        return 0

    token, qid = os.environ.get("IBKR_FLEX_TOKEN"), os.environ.get("IBKR_FLEX_QUERY_ID")
    if not token or not qid:
        print("IBKR_FLEX_TOKEN and IBKR_FLEX_QUERY_ID must be set", file=sys.stderr)
        return 2

    if a.backfill:
        d, end = dt.date.fromisoformat(a.backfill[0]), dt.date.fromisoformat(a.backfill[1])
        while d <= end:
            if d.weekday() < 5:
                s = d.strftime("%Y%m%d")
                try:
                    print(d, merge(parse(fetch(token, qid, s, s))))
                except FlexError as e:
                    print(d, "skipped:", e, file=sys.stderr)
                time.sleep(7)  # IBKR allows 10 SendRequest calls a minute per token
            d += dt.timedelta(days=1)
        return 0

    print(merge(parse(fetch(token, qid))))
    return 0


if __name__ == "__main__":
    sys.exit(main())
