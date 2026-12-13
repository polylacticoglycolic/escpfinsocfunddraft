# ESCP Finance Society Fund website

A public site for the society's paper fund. It shows who runs the fund, live results from the
Interactive Brokers paper account, a research ledger of every trade idea and a reading library.
It is modelled on the QUANTT Event Driven Trading site (event-driven.quantt.ca) but built to run for
free on GitHub Pages, with no server to look after.

```
IBKR Flex report  ─►  pipeline/ibkr_flex.py  ─►  data/history/*.csv  ─►  pipeline/build.py  ─►  site/data/site-data.js  ─►  GitHub Pages
(once a day)          (download and parse)       (kept in the repo)      (every number made here)   (the pages read only this)
```

Everything is Python standard library and plain HTML, CSS and JavaScript. No framework, no build tool.

## Try it now

```
python3 -m pipeline.sample     # made-up history, every page shows a "Sample data" banner
python3 -m pipeline.build
cd site && python3 -m http.server 8000     # then open http://localhost:8000
```

## What to edit

| File | What it controls |
|---|---|
| `config/fund.json` | Fund name, inception date, divisions and their capital, desks, process steps, contact, disclaimer |
| `config/allocations.csv` | Which desk owns each instrument and for which dates. This is how desk P&L is worked out |
| `content/ideas.json` | The research ledger. Add every idea, whatever its stage |
| `content/team.json` | Names, titles, LinkedIn links and optional photos |
| `content/library.json` | Books, papers and data sources |

P&L for a live or closed idea is never typed in. It comes from the account through the `idea_id`
column of the allocations file.

## Connecting the IBKR paper account

1. Log in to Client Portal **with the paper account selected**. Go to Performance and Reports, then Flex Queries.
2. Create an **Activity Flex Query**, format XML, period **Last Business Day**, with these sections:
   * Net Asset Value (NAV) in Base
   * Change in NAV (tick Deposits and Withdrawals)
   * Mark-to-Market Performance Summary in Base (all fields)
   * Open Positions (Summary level)
   Note the Query ID.
3. Under Flex Web Service Configuration, turn the service on and generate a token. Give it the
   longest life it allows and put a reminder in the calendar to renew it.
4. In the GitHub repo, Settings, Secrets and variables, Actions, add `IBKR_FLEX_TOKEN` and `IBKR_FLEX_QUERY_ID`.
5. Settings, Pages, set the source to GitHub Actions.
6. Rebuild the history from inception, one day at a time (about 7 seconds a day because of IBKR's limit):
   ```
   IBKR_FLEX_TOKEN=... IBKR_FLEX_QUERY_ID=... python3 -m pipeline.ibkr_flex --backfill 2026-11-02 2026-12-12
   ```
   The first real report deletes the sample history automatically. Commit `data/history`.

From then on the workflow in `.github/workflows/update.yml` runs every weekday at 06:30 UTC.

Check the first real report by hand. IBKR names some XML fields slightly differently depending on the
options ticked, so if a section comes back empty, save the XML and run
`python3 -m pipeline.ibkr_flex --file report.xml` to see what was read. `tests/test_pipeline.py`
shows the shape the parser expects.

If the society can't get Flex working on the paper account, the same CSV files in `data/history`
can be filled from a daily export or from the society's own sheet. The build does not care where they come from.

## What is public and what is not

* The pages show **aggregates only** for holdings (counts, long and short dollars, gross and net).
  Set `"show_holdings": true` in `config/fund.json` only if the board agrees to publish names.
* The raw history in `data/history` (including per-instrument P&L) sits in the repository. If the repo
  is public, so is that. To keep it private, make the repository private. Pages from a private repo
  needs GitHub Pro, which is free for students through the GitHub Student Developer Pack.
* The IBKR token is only ever a GitHub secret. It is never written to a file.

## How the numbers are made

See `pipeline/metrics.py`. In short, returns are time-weighted, ratios are annualised on 252 sessions
and hidden until there are 20 sessions, Sharpe uses no risk-free rate, and the desk P&L rows plus
"Cash, interest and fees" always add up to the fund's total.

## Tests

```
python3 -m unittest discover tests
```
