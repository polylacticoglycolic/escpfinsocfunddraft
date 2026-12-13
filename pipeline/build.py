"""Build site/data/site-data.js from the history files, the config and the content files.

    python3 -m pipeline.build

The site's pages read only this one file, so the build is the only place a number is made.
What is published about holdings is aggregates only (counts, long and short dollars, gross and net
exposure per book). No symbol or share count from the account reaches the page unless
"show_holdings" is set to true in config/fund.json.
"""
from __future__ import annotations

import csv
import datetime as dt
import json
import sys
from pathlib import Path

from pipeline import metrics as M

ROOT = Path(__file__).resolve().parent.parent
HIST = ROOT / "data" / "history"
OUT = ROOT / "site" / "data" / "site-data.js"


def load_json(p: Path) -> dict:
    return json.loads(p.read_text())


def read_csv(p: Path) -> list:
    if not p.exists():
        return []
    lines = [l for l in p.read_text().splitlines() if l.strip() and not l.lstrip().startswith("#")]
    return list(csv.DictReader(lines))


def allocation_lookup(rows: list):
    """symbol, date -> (book, desk, idea_id) or None."""
    by_sym: dict = {}
    for r in rows:
        by_sym.setdefault(r["symbol"].strip(), []).append(r)

    def find(sym: str, date: str):
        for r in by_sym.get(sym, []):
            if r["from"] <= date and (not r.get("to") or date <= r["to"]):
                return r["book"], r["desk"], r.get("idea_id") or None
        return None
    return find


def build() -> dict:
    cfg = load_json(ROOT / "config" / "fund.json")
    team = load_json(ROOT / "content" / "team.json")
    ideas = load_json(ROOT / "content" / "ideas.json")["ideas"]
    library = load_json(ROOT / "content" / "library.json")
    find = allocation_lookup(read_csv(ROOT / "config" / "allocations.csv"))

    nav = [r for r in read_csv(HIST / "nav.csv") if r["date"] >= cfg["inception"]]
    nav.sort(key=lambda r: r["date"])
    if len(nav) < 2:
        raise SystemExit("need at least two NAV rows in data/history/nav.csv (run pipeline.ibkr_flex or pipeline.sample)")

    dates, f_ret, f_pnl = [], [], []
    for prev, cur in zip(nav, nav[1:]):
        p = float(cur["nav"]) - float(prev["nav"]) - float(cur.get("flows") or 0)
        dates.append(cur["date"])
        f_pnl.append(p)
        f_ret.append(p / float(prev["nav"]))

    # per-instrument P&L, grouped by book and desk
    sym_rows = read_csv(HIST / "symbol_pnl.csv")
    by_day: dict = {}
    for r in sym_rows:
        by_day.setdefault(r["date"], []).append(r)

    book_ids = [b["id"] for b in cfg["books"]]
    book_pnl = {b: [] for b in book_ids}
    desk_tot: dict = {}
    desk_names: dict = {}
    idea_pnl: dict = {}
    residual, unallocated, unalloc_syms = 0.0, 0.0, set()
    for d, fp in zip(dates, f_pnl):
        rows = by_day.get(d)
        if rows is None:
            for b in book_ids:
                book_pnl[b].append(None)
            continue
        day = {b: 0.0 for b in book_ids}
        tot = 0.0
        for r in rows:
            p = float(r["pnl"])
            tot += p
            hit = find(r["symbol"], d)
            if not hit or hit[0] not in day:
                unallocated += p
                unalloc_syms.add(r["symbol"])
                continue
            b, desk, idea = hit
            day[b] += p
            desk_tot[(b, desk)] = desk_tot.get((b, desk), 0.0) + p
            desk_names.setdefault((b, desk), set()).add(r["symbol"])
            if idea:
                idea_pnl[idea] = idea_pnl.get(idea, 0.0) + p
        residual += fp - tot
        for b in book_ids:
            book_pnl[b].append(day[b])

    series = {"dates": dates, "portfolio": {"growth": M.growth(f_ret), "dd": M.drawdown_series(f_ret), "pnl": f_pnl}, "books": {}}
    stats = {"portfolio": M.profile(dates, f_ret, f_pnl), "books": {}}
    book_rets = {}
    latest_equity = {}
    for b in cfg["books"]:
        eq = float(b["capital"])
        g, dd, rets_k, dts_k, pnl_k, gr, ddr = [], [], [], [], [], 1.0, 0.0
        peak = 1.0
        for d, p in zip(dates, book_pnl[b["id"]]):
            if p is None:
                g.append(None); dd.append(None)
                continue
            r = p / eq
            eq += p
            gr *= 1 + r
            peak = max(peak, gr)
            g.append(gr - 1); dd.append(gr / peak - 1)
            rets_k.append(r); dts_k.append(d); pnl_k.append(p)
        series["books"][b["id"]] = {"growth": g, "dd": dd, "pnl": book_pnl[b["id"]]}
        stats["books"][b["id"]] = M.profile(dts_k, rets_k, pnl_k)
        book_rets[b["id"]] = dict(zip(dts_k, rets_k))
        latest_equity[b["id"]] = eq

    corr = []
    for i, x in enumerate(book_ids):
        for y in book_ids[i + 1:]:
            common = sorted(set(book_rets[x]) & set(book_rets[y]))
            corr.append({"a": x, "b": y, "sessions": len(common),
                         "value": M.correlation([book_rets[x][d] for d in common], [book_rets[y][d] for d in common])})

    # positioning, aggregates only
    pos = read_csv(HIST / "positions_latest.csv")
    pos_date = max((r["date"] for r in pos), default=None)
    agg = {b: {"n_long": 0, "n_short": 0, "long": 0.0, "short": 0.0} for b in book_ids + ["unallocated"]}
    holdings = []
    for r in pos:
        hit = find(r["symbol"], r["date"])
        b = hit[0] if hit and hit[0] in agg else "unallocated"
        v = float(r["value"])
        a = agg[b]
        if v >= 0:
            a["n_long"] += 1; a["long"] += v
        else:
            a["n_short"] += 1; a["short"] += -v
        holdings.append({"book": b, "desk": hit[1] if hit else None, "symbol": r["symbol"], "value": v})
    pos_rows = []
    aum = float(nav[-1]["nav"])
    for b in cfg["books"]:
        a, eq = agg[b["id"]], latest_equity[b["id"]]
        pos_rows.append({"book": b["id"], "equity": eq, **a,
                         "gross": (a["long"] + a["short"]) / eq if eq else None,
                         "net": (a["long"] - a["short"]) / eq if eq else None})
    tl = sum(a["long"] for a in agg.values()); ts = sum(a["short"] for a in agg.values())
    pos_total = {"equity": aum, "n_long": sum(a["n_long"] for a in agg.values()),
                 "n_short": sum(a["n_short"] for a in agg.values()), "long": tl, "short": ts,
                 "gross": (tl + ts) / aum, "net": (tl - ts) / aum}

    desks = []
    for b in cfg["books"]:
        for d in b["desks"]:
            k = (b["id"], d["id"])
            desks.append({"book": b["id"], "desk": d["id"], "name": d["name"], "pnl": desk_tot.get(k, 0.0),
                          "names": len(desk_names.get(k, ()))})

    for i in ideas:
        i["pnl"] = idea_pnl.get(i["id"]) if i.get("status") in ("live", "closed") else None

    data = {
        "generated_at": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "synthetic": (HIST / "SAMPLE").exists(),
        "fund": {k: v for k, v in cfg.items() if k not in ("books", "_note")},
        "books": [{k: v for k, v in b.items()} for b in cfg["books"]],
        "series": series,
        "stats": stats,
        "correlation": corr,
        "latest": {"date": dates[-1], "aum": aum, "pnl_day": f_pnl[-1],
                   "books_day": {b: book_pnl[b][-1] for b in book_ids},
                   "first": nav[0]["date"]},
        "positioning": {"date": pos_date, "rows": pos_rows, "total": pos_total,
                        "unallocated": agg["unallocated"]},
        "desks": desks,
        "residual_pnl": residual,
        "unallocated_pnl": unallocated,
        "unallocated_symbols": len(unalloc_syms),
        "ideas": ideas,
        "team": team["groups"],
        "library": library["groups"],
    }
    if cfg.get("show_holdings"):
        data["holdings"] = holdings
    return data


def main() -> int:
    data = build()
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text("window.FUND = " + json.dumps(data, separators=(",", ":")) + ";\n")
    s = data["stats"]["portfolio"]
    print(f"built {OUT.relative_to(ROOT)}: {s['sessions']} sessions to {data['latest']['date']}, "
          f"AUM {data['latest']['aum']:,.0f}, TWR {s['twr']:+.2%}" + ("  [SAMPLE DATA]" if data["synthetic"] else ""))
    return 0


if __name__ == "__main__":
    sys.exit(main())
