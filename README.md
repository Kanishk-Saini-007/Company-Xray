# Company X-Ray

Pick a listed company (US, India or global). Compare reported revenue changes with the cited filing, keep a company-specific research thesis and export a source-linked note. Price charts and the older acquisition-pitch exercise remain as supporting learning tools.

**Live site:** https://kanishk-saini-007.github.io/Company-Xray/

I started this as a Power BI idea, then rebuilt it as a web page so anyone can open it with no software. It is a learning project: I wanted to see how far public data can go.

## Front page
The page opens on a terminal-style front page rather than an empty search box.

1. **In discussion today** - the four biggest gainers and four biggest fallers on the day across every covered company, each with its price, the size of the move and a 60-session sparkline. Computed in the browser from the two latest closes in the daily price snapshot, so it moves when that snapshot is rebuilt, not tick by tick.
2. **Market indices** - index and commodity levels with the change, saved by the news job roughly hourly.
3. **Company list** - every covered company with its price, day change and a sparkline. Rows you scroll to also try a live quote, one request at a time; if the browser cannot reach a quote source it stops trying and the badge reads SNAPSHOT. The list renders a page at a time so a 1,200-row list still scrolls smoothly.
4. **Stat strip** - previous close, 52-week high and low with the distance from each, the one-year return and where the price sits inside its 52-week range.
5. **Research table** - the reported-line comparison in a monospace terminal frame: prior, current, change, growth, and a bar showing the size of each move. Missing values print as an em dash instead of a number.

## Research workflow
1. Open a company and read its reporting period and units. Most records are annual, not quarterly.
2. Use the reported-line comparison to see current revenue, prior revenue, absolute change and growth. Totals include only lines with both values present. Zero and missing are different; a zero prior value has no percentage growth.
3. Open the filing and check segment definitions before interpreting the arithmetic. Changes are not causal explanations.
4. Record a thesis, assumptions, evidence that would weaken it, and the next source to check. Notes are separate for each company and saved only in this browser, with no cloud sync.
5. Export a plain-text copy before clearing browser data. Clear requires confirmation and affects only the selected company's notes.

## Supporting tools
1. **Share price** - 1 year chart, 52-week range, day change. Tries a live Yahoo Finance quote in the browser every minute and falls back to a saved snapshot (the badge says LIVE or SNAPSHOT).
2. **Product ranking** - each company's revenue by product or segment, sorted by growth (or by size). The slowest-growing line with at least 3% of revenue is flagged as the weak spot.
3. **Pitch** - a written case for why a buyer should look at the company, using only the numbers on the page: weak spot, size of the prize if it grew at the company's pace, price timing, and risks.

## Companies (1,237)
- 1,237 listed companies carry a price series and a 52-week range.
- 136 of them also carry a product or segment split from a filing, which is what the research table, the weak-spot screener and the pitch need: **US (93)** read automatically from SEC EDGAR 10-K filings (Apple, Microsoft, Amazon, Alphabet, Tesla, NVIDIA, Meta, Disney, Nike, Walmart, Coca-Cola and more), **India (42)** typed in from official results (Reliance Industries, Hindustan Unilever, TCS, Infosys, ICICI Bank, DLF and others), **Global (1)**: Nestle.
- The other 1,101 show total revenue only: the total comes straight from the filing, and the page says so instead of inventing a split.

## What is really live
| Part | How fresh |
|---|---|
| Share price | Live when the browser can reach Yahoo (often blocked by CORS), otherwise the last GitHub Actions snapshot (every 6 hours). The company you open is re-quoted every minute; list rows are quoted as they come into view |
| US product revenue | From the latest 10-K on EDGAR, re-checked every 6 hours. A 10-K only comes out once a year, so it cannot be "live" |
| India / global product revenue | Copied by hand from the company's results release |
| Pitch | Numbers computed, wording is a template. It finds the weak spot but cannot say why it is weak |
| In discussion today | The latest saved closes, recomputed in the browser on each load. It follows the price snapshot, not intraday ticks |

For truly live US prices, paste a free [Twelve Data](https://twelvedata.com) key in "Live price settings". It stays in your browser only.

## How the data is built
`scripts/edgar_segments.mjs` downloads a company's latest 10-K, reads the inline XBRL tags and collects revenue facts that have a product or segment dimension. `scripts/config.mjs` says which tagged lines to use per company (parent totals would double count). `scripts/build_data.mjs` writes `data/companies.json` and `data/prices.json`.

```bash
node scripts/build_data.mjs      # Node 18+
python -m http.server            # then open http://localhost:8000
```

Add a US company: one entry in `scripts/config.mjs` (pick the axis and member names that `node scripts/edgar_segments.mjs TICKER` prints).

## Limits I know about
- Segment definitions change between years, so growth for a renamed line can be off.
- Reliance is one quarter (Q1 FY27) with YoY growth as reported; the others are full years.
- Large companies are not really bought whole. The pitch is a thinking framework.
- Not investment advice.

Data: SEC EDGAR, Yahoo Finance, company results releases. Built by Kanishk Saini.

## Testing the research module
Run `node tests/research.test.cjs`. The calculation tests cover growth, decline, offsets, zero baselines, missing values and empty input. Manual browser checks should cover company switching, note persistence, export, clear/cancel, keyboard entry and small-screen table scrolling. No framework or build step is needed.
