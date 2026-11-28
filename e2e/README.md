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

## Demo data

```bash
npm run demo:check   # shows what reset would change, changes nothing
npm run demo:reset   # removes build and test data (asks "yes" first)
npm run demo:seed    # creates missing users/groups/roles, then fresh demo requests
npm run demo:fresh   # reset, then seed (use after a test run)
```

- **Kept:** users, groups, roles, managers, models, demo devices.
- **Removed:** Legal requests and tasks, Hardware requests (REQ/RITM/SCTASK),
  their approvals, SLAs, emails, attachments, notes and flow runs, the incidents
  the Hardware flow raised, Stock System log rows and `STK-E2E-*` devices.
- **Reset to baseline:** every `STK-*` device back in stock, except Sara's laptop
  (`P1000-SARA`) and `STK-MC966LLA-1` (keeps MacBook Air out of stock). The
  Stock System quantity is set to the demo devices in stock.
- **Seed:** 7 Legal requests (one per stage, one for Ali) and 3 Hardware
  requests (delivered, in fulfilment, on hold), all driven through the real flows.
- The users, groups and roles list lives in `demo/baseline.ts`. The
  `stock.integration` password is set by hand on the instance.
