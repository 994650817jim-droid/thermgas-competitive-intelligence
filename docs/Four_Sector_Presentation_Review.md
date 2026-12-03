# Four-sector, findings-only executive presentation

**Release candidate on `feature/four-market-findings-presentation`.** The published site is served from `gh-pages`.

This version refocuses the twelve-slide, 16:9 React presentation on **Data Centers, Battery Plants, Semiconductor Fabs, and Competitors**. The Pharma dashboard and source data remain available in the underlying research application, but there is no Pharma-specific presentation slide. Company strategy, management approval and 90-day plan slides have been removed from the presentation.

## Slide order and speaker assignment

| Slide | Speaker | Topic |
| --- | --- | --- |
| 01 | 1 | Research scope (four topics) |
| 02 | 1 | Three findings (brief) |
| 03 | 2 | Data center project map |
| 04 | 2 | Texas / Virginia / Georgia |
| 05 | 2 | U.S. battery cell plant map |
| 06 | 2 | Production milestones and unresolved statuses |
| 07 | 2 | TSMC, Texas Instruments, Micron, Samsung projects |
| 08 | 3 | Semiconductor process gas examples |
| 09 | 3 | Battery-DMC competitive matrix |
| 10 | 3 | Rival vendor claims vs named customer evidence |
| 11 | 3 | Documented U.S. competitor location/channel evidence |
| 12 | 3 | Four findings and Q&A / QR code |

The Presenter View's **full mode totals 10 minutes**, allocated Speaker 1 = 1:30 (1:00 cover + 0:30 summary), Speaker 2 = 4:00, Speaker 3 = 4:30. An optional short 7-minute narration is also maintained in `dashboard/src/present/notes.json`.

## Source and evidence safeguards

- The national data center tracker includes announced/planned and under-construction projects (M31). **178 construction starts** (M30) is a *separate statistic*, not a subset automatically interchangeable with the tracker.
- The **20 battery cell-plant count** represents records from the historical federal list and the selected follow-up statuses, *not 20 verified operating plants* (S130 and relevant updated sources).
- Named semiconductor projects (M10–M17) have different project scopes and horizons. Announced investment cannot be treated as completed expenditure.
- Semiconductor gas use (M18) is reported from ThermGAS's vendor documentation, *not* verified installations at TSMC, TI, Micron or Samsung.
- Battery-DMC competitor classification (S22, S52, S37) represents task overlap and published U.S. market presence; it is neither market share nor verified transactions.
- No public local distributor record **does not mean no competition**.

## How to review locally

From the `dashboard` directory:

```bash
npm install
npm test
npm run build
npm run dev
```

Open `#/present`, and verify all 12 slides at 1920×1080 and 1366×768. Check every progressive reveal, Presenter View / notes synchronisation, source links, PDF print mode, and QR. The `#/home`, `#/market`, `#/competitive`, and `#/sources` dashboard routes must remain functional.

### Validation status

- The release check on 2026-12-02 passed the TypeScript compiler, Vite production build and all 25 Vitest tests. The full script allocates 90, 240 and 270 seconds to the three speakers.
- Chrome rendered all 12 slides and 15 reveal steps at 1366×768 and 1920×1080. Checks covered the three maps, presenter-window synchronization, short notes, sources, eight Q&A dashboard links with return navigation, theme previews and a 12-page PDF.
- The complete research JSON and the values in all 19 non-presentation workbook sheets matched the previous Pages deployment. The Pharma dashboard and eight downloadable research files were checked.
- The Git tag `pages-before-four-markets-20261202` identifies the previous published site. The release command in `dashboard/` is `npm run deploy`. Pages releases retain the previous commit as their parent and refuse a concurrent update.
