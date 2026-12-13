"""python3 -m unittest discover tests"""
import math
import unittest

from pipeline import ibkr_flex as F
from pipeline import metrics as M

ONE_DAY = """<FlexQueryResponse queryName="finsoc" type="AF"><FlexStatements count="1">
<FlexStatement accountId="DU123" fromDate="20261211" toDate="20261211" period="LastBusinessDay">
<EquitySummaryInBase><EquitySummaryByReportDateInBase reportDate="20261211" total="1004210.55"/></EquitySummaryInBase>
<ChangeInNAV fromDate="20261211" toDate="20261211" startingValue="1003000" endingValue="1004210.55" depositsWithdrawals="0"/>
<MTMPerformanceSummaryInBase>
<MTMPerformanceSummaryUnderlying symbol="IEF" assetCategory="STK" total="350.10"/>
<MTMPerformanceSummaryUnderlying symbol="" assetCategory="" total="1210.55" description="Total"/>
<MTMPerformanceSummaryUnderlying symbol="NVDA" assetCategory="STK" total="-120.00"/>
</MTMPerformanceSummaryInBase>
<OpenPositions><OpenPosition symbol="IEF" assetCategory="STK" position="1500" markPrice="96.2" positionValue="144300" reportDate="20261211" levelOfDetail="SUMMARY"/>
<OpenPosition symbol="LLY" assetCategory="STK" position="-70" markPrice="850" positionValue="-59500" reportDate="20261211" levelOfDetail="SUMMARY"/></OpenPositions>
</FlexStatement></FlexStatements></FlexQueryResponse>"""


class TestFlex(unittest.TestCase):
    def test_parse_one_day(self):
        r = F.parse(ONE_DAY)
        self.assertTrue(r["one_day"])
        self.assertEqual(r["nav"], {"2026-12-11": 1004210.55})
        self.assertEqual([(s, p) for _, s, _, p in r["pnl"]], [("IEF", 350.10), ("NVDA", -120.0)])
        self.assertEqual(len(r["positions"]), 2)
        self.assertEqual(r["positions"][1]["value"], -59500)

    def test_dates(self):
        for raw in ("20261211", "2026-12-11", "12/11/2026"):
            self.assertEqual(F.iso(raw), "2026-12-11")


class TestMetrics(unittest.TestCase):
    def test_ratios_gated(self):
        p = M.profile(["d"] * 5, [0.01, -0.005, 0.002, 0.0, 0.003], [1, -1, 1, 0, 1])
        self.assertIsNone(p["sharpe"])
        self.assertAlmostEqual(p["hit_rate"], 0.75)

    def test_drawdown(self):
        dd = M.drawdown_series([0.10, -0.10, 0.05])
        self.assertAlmostEqual(dd[1], -0.10)
        self.assertAlmostEqual(dd[2], 1.1 * 0.9 * 1.05 / 1.1 - 1)

    def test_sharpe(self):
        rets = [0.01, -0.01] * 15
        p = M.profile(["d"] * 30, rets, rets)
        self.assertAlmostEqual(p["sharpe"], 0.0)
        self.assertTrue(math.isfinite(p["vol"]))


if __name__ == "__main__":
    unittest.main()
