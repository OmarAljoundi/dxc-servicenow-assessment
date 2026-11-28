# End-to-end tests

Runs every brief requirement (L-01 to S-03) against the instance over REST and
writes a pass / fail / manual report.

## How it works

- Signs in once as admin, then **impersonates** each demo user, so every step
  runs with that user's own ACLs (Sara submits, Ahmad approves, Rami triages...).
- Each test drives a real scenario end to end and waits for the flows.
- Buttons (Send to Legal, Cancel request, Mark as signed) are run the same way
  the form button runs them, so the real UI action scripts are tested.
- Lux visuals and the approval-reminder timer are listed as **manual** steps.

## Run

```bash
cd e2e
cp .env.example .env      # then set SN_PASSWORD
npm install
npm test                  # everything (~10-15 min)
npm run test:stock        # or one area: stock | legal | hardware
npm run test:interactive  # also runs the L-15 timer test (asks you to click Test)
```

The report is saved in `e2e/reports/`.

## Notes

- The tests create real records (requests, approvals, one asset `STK-E2E-*`,
  Stock System log rows `E2E-*`). Run them before the demo-data cleanup.
- Hardware tests need stock: run the demo data setup first if a model runs out.
