# Macro Release Tape

[Open the interactive research demo](https://rpate2000.github.io/Bloomberg-Terminal-Analytics-Project/) · [Original Power BI starter files](./PowerBI.zip) · [Original sample visuals](./Sample%20Visuals.pdf)

An advanced, Bloomberg-inspired **synthetic** event study. What did market participants know at the moment of a scheduled macro release, and how different was its price path from quiet windows at the same time of day?

The portfolio does not use Bloomberg software, proprietary data or branding. It is not affiliated with Bloomberg. The native assets in the archive at the bottom are starter materials, not a live Power BI report; the current research edition is an interactive browser app.

## Executive readout

At +5 minutes, the two-year yield moved **+1.83 bp** in the direction of the initial inflation surprise, relative to the mean of four earlier placebo windows. This is the mean across **24 synthetic inflation releases** (release-level bootstrap interval **+1.21 to +2.42 bp**). The observed difference is a property of the simulated signal and noise, not a result about real-world monetary policy.

## Market replay

![Market replay dashboard](market-replay.png)

Choose a release and use Replay or drag the time slider. The chart advances one minute per half second at 1×. Figures above the chart and in What changed always refer to the selected study horizon. This retrospective visualization displays the complete study results even during playback.

- **Line** compares cumulative moves with the range and median of four quiet windows.
- **Candles** displays 60 one-minute bars per instrument. Each bar ends at its labeled minute and includes the previous twelve five-second observations, including the close and excluding the prior close. Values are changes in basis points relative to T−5 seconds.
- **P&L** multiplies the signed move from T−5 seconds by a hypothetical USD amount per basis point. Long means positive exposure to the selected measure, including yield. This illustration omits transaction costs and does not model a bond price or a trading strategy.

Regenerate the candle snapshot with `python candles.py` and check it with `python -m unittest test_bars`. The static interface uses native SVG and JavaScript, with no external market feed.

## Explore it

1. Select a **release family**, **asset** and **horizon**. For the headline example select Inflation, Two-year yield, +5 minutes.
2. Select a release. Read the gold event line against the blue min–max band and dashed placebo median. The dotted marker is the selected horizon; the individual dispatch comparison uses the placebo **mean**, not the median.
3. Inspect **Release history**. Confirm the consensus precedes T, the first print is known at T, and the later revision is explicitly excluded from the surprise signal.
4. Compare all four horizons in **Matched inference**, which aligns effects to first-print surprise direction. Export selected event-window evidence as a 61-row CSV.

## Data and methodology

- **1,038,240 reproducible synthetic observations:** 96 release clocks × 5 windows × 3 instruments × 721 five-second ticks. The browser uses a compact one-minute rendering slice; inference targets are computed from the five-second series.
- Each release has four windows at the same UTC clock time, before the first print. The generator controls the latent price drift, noise and effect size. Calendar or concurrent-event filtering would be needed for real data; generated windows are not exchange session records.
- Use the last quote at **T−5 seconds**, rather than the quote at T. Yield is measured in basis-point changes; index/FX are measured in simple basis-point returns relative to that quote.
- Compute the release move minus the mean of its four controls, multiply by the sign of first print minus consensus, then average **across releases**, not ticks. A negative effect means moves were opposite the surprise label on average.
- The 95% percentile interval resamples matched release groups. The separate two-sided benchmark randomizes the treated label within each quintet; it assumes those windows are exchangeable under the synthetic null. Neither replaces causal design in live markets. Horizon p-values are unadjusted and exploratory. First prints are in normalized synthetic release units.

## Technical skills and reproducibility

| Skill | Evidence |
| --- | --- |
| Market microstructure and analytics | Bespoke release-time, pre-quote baseline, vintage alignment, matched controls, and cross-asset unit definitions. |
| Python / quantitative methods | `macro_tape.py` generates raw quotes, computes statistics, resamples release groups, and builds the compact browser snapshot. |
| SQL / data validation | `audit.sql` joins raw pre and post prices, reconstructs matched windows and verifies independent cohort-summary parity with `audit_raw.py`. |
| Dashboard design | Responsive dispatch list, reaction envelope and vintage audit, keyboard-accessible filters, horizon detail and CSV export. |
| Test design | `test_tape.py` tests chronological access, deterministic projection, pairing, raw return units, placebo statistics and independent point-estimate recomputation. |

```bash
python macro_tape.py
python -m unittest -v test_tape.py
python macro_tape.py --raw /tmp/macro-quotes.csv.gz
python audit_raw.py /tmp/macro-quotes.csv.gz
python -m http.server 8000
```

Open http://localhost:8000. Python 3.10+; no package install or credentials. The generated raw file is deliberately excluded from GitHub.

---

## Original portfolio archive (preserved)

The project below remains as originally documented. Its assets are [Datasets.zip](./Datasets.zip), [SQL.zip](./SQL.zip), [PowerBI.zip](./PowerBI.zip), [Sample Visuals.pdf](./Sample%20Visuals.pdf), and [Outcome and Learning](./Outcome%20and%20Learning).

# Bloomberg Terminal Analytics Dashboard – Power BI Case Study

**Author:** Rydham Patel | Financial Analyst  
**LinkedIn:** [linkedin.com/in/rydham-patel92](https://www.linkedin.com/in/rydham-patel92)

## Overview
This project simulates Bloomberg Terminal-style analytics using synthetic financial datasets. 
It demonstrates end-to-end capabilities in **SQL, Power BI, DAX, and Excel**.

### Key Features
- Market overview with daily stock trends
- Portfolio tracker with ROI, sector exposure, and P&L analysis
- Company fundamentals dashboard
- Macro & FX analytics
- Fully reproducible Power BI skeleton (.pbix plan) with sample charts

## Folder Structure
- `/datasets/` – Market, portfolio, and macroeconomic CSVs
- `/sql/` – Database schema, views, and scripts
- `/powerbi/` – DAX measures, Power Query snippets, and skeleton instructions
- `/charts/` – Example visuals
- `/docs/` – Corporate Word Research Study

## Usage
1. Load datasets into SQL Server or Power BI.
2. Follow `/powerbi/pbix_instructions.md` to build dashboards.
3. Review the corporate report in `/docs/` for methodology and insights.
