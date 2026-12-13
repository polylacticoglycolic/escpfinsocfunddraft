"""Performance statistics on a daily series. Standard library only.

Definitions (shown on the site's methodology note, keep them in step):
  * daily return r_t = P&L_t / equity_{t-1}, where P&L excludes deposits and withdrawals
  * time-weighted return = product of (1 + r_t) - 1
  * annualised volatility = sample standard deviation of r_t x sqrt(252)
  * Sharpe = mean(r) / sd(r) x sqrt(252), no risk-free rate subtracted (a paper account earns
    little or nothing on cash, and the comparison stays simple)
  * Sortino = mean(r) / sqrt(mean(min(r, 0)^2)) x sqrt(252), target 0
  * drawdown is measured on the growth of 1 unit from its running peak

No fallbacks. A ratio that needs more sessions than the series has is None, and the page says why.
"""
from __future__ import annotations

import math

TRADING_DAYS = 252
MIN_SESSIONS_FOR_RATIOS = 20


def growth(rets: list) -> list:
    g, out = 1.0, []
    for r in rets:
        g *= 1.0 + r
        out.append(g - 1.0)
    return out


def drawdown_series(rets: list) -> list:
    g, peak, out = 1.0, 1.0, []
    for r in rets:
        g *= 1.0 + r
        peak = max(peak, g)
        out.append(g / peak - 1.0)
    return out


def _sd(xs: list) -> float:
    m = sum(xs) / len(xs)
    return math.sqrt(sum((x - m) ** 2 for x in xs) / (len(xs) - 1))


def profile(dates: list, rets: list, pnls: list) -> dict:
    """Every figure the site prints for one series."""
    n = len(rets)
    out = {"sessions": n, "needs": MIN_SESSIONS_FOR_RATIOS}
    if n == 0:
        return out
    dd = drawdown_series(rets)
    i_min = min(range(n), key=lambda i: dd[i])
    moving = [p for p in pnls if abs(p) >= 0.005]
    out.update({
        "twr": growth(rets)[-1],
        "pnl": sum(pnls),
        "hit_rate": (sum(1 for p in moving if p > 0) / len(moving)) if moving else None,
        "max_dd": dd[i_min] if dd[i_min] < 0 else 0.0,
        "max_dd_date": dates[i_min] if dd[i_min] < 0 else None,
        "current_dd": dd[-1],
        "best_day": max(pnls),
        "worst_day": min(pnls),
        "ann_return": None, "vol": None, "sharpe": None, "sortino": None,
    })
    if n >= MIN_SESSIONS_FOR_RATIOS:
        mean = sum(rets) / n
        sd = _sd(rets)
        down = math.sqrt(sum(min(r, 0.0) ** 2 for r in rets) / n)
        out["ann_return"] = (1.0 + out["twr"]) ** (TRADING_DAYS / n) - 1.0
        out["vol"] = sd * math.sqrt(TRADING_DAYS)
        out["sharpe"] = mean / sd * math.sqrt(TRADING_DAYS) if sd > 0 else None
        out["sortino"] = mean / down * math.sqrt(TRADING_DAYS) if down > 0 else None
    return out


def correlation(a: list, b: list) -> float | None:
    if len(a) < MIN_SESSIONS_FOR_RATIOS or len(a) != len(b):
        return None
    ma, mb = sum(a) / len(a), sum(b) / len(b)
    cov = sum((x - ma) * (y - mb) for x, y in zip(a, b))
    va = math.sqrt(sum((x - ma) ** 2 for x in a))
    vb = math.sqrt(sum((y - mb) ** 2 for y in b))
    return cov / (va * vb) if va and vb else None
