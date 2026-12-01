# ThermGAS — Findings-Only Presentation Revision

**Status:** review branch, not deployed.  
**Base:** `feature/presentation-12`  
**Presentation path once built/deployed:** `#/present`  
**Research date:** source register checked through 2026-12-01.

## Scope

This version reports research findings only. It makes **no management decision request, sales recommendation, 30/60/90-day plan, pilot proposal or priority-market recommendation** in the main 12-slide presentation.

The existing main research dashboard, exports and source database are retained.

## Main deck

| Slide | Speaker | Topic |
| --- | --- | --- |
| 1 | 1 | Introduction |
| 2 | 1 | Three research findings |
| 3 | 2 | Battery DMC competitive matrix |
| 4 | 2 | Vendor marketing vs public customer evidence |
| 5 | 2 | Battery monitoring is not pharma refrigerant monitoring |
| 6 | 2 | U.S. pharmaceutical establishment map |
| 7 | 2 | Census totals, employee size, and limits of inference |
| 8 | 3 | Competitors for pharma refrigerant monitoring |
| 9 | 3 | Published product-spec comparison: ThermGAS, MSA, Bacharach, Copeland |
| 10 | 3 | UK GSK / MSA application case |
| 11 | 3 | EPA regulatory scope and data limits |
| 12 | 3 | Three findings and source QR code |

## Timing

The main Presenter View is **10 minutes**:
- Speaker 1: slides 1–2, 90 seconds
- Speaker 2: slides 3–7, 240 seconds
- Speaker 3: slides 8–12, 270 seconds

An optional 7-minute short script is also available. Both are in `dashboard/src/present/notes.json`.

## Evidence guardrails

- 1,877 and 665 are **2023 Census County Business Patterns establishment counts** from NAICS 325412 and 325414; neither is a verified customer count or TAM.
- Comparison metrics on slide 9 are **vendor-published specifications**, not head-to-head tests. Reference IDs: S04, S100, S221, S228.
- The GSK case (S223) was published in **2019** and describes a **UK** research facility, not a U.S. installation or ThermGAS customer.
- EPA automatic leak detection (S238, S239) applies to **covered equipment and specified conditions**, not every pharmaceutical plant or every comfort-cooling installation.
- “No named customer found” means no case was located in the specific published sources checked; it does not mean no customers exist.

## Before presenting

1. On the review branch, run `cd dashboard && npm install && npm test && npm run build`.
2. Inspect all 12 slides in a real browser at 1920×1080 and 1366×768; check slide 9's product table and slide 12's QR in particular.
3. Test presenter synchronization, source buttons, full screen, keyboard navigation and PDF print mode.
4. Rehearse the 10-minute script with actual slide interactions.
5. Obtain explicit approval before deploying to `gh-pages` or merging changes to the production branch.

The project is an **independent Northeastern MSBA student research presentation**, not an official ThermGAS publication.
