# DXC ServiceNow Developer Assessment

Instance: `https://dev492505.service-now.com` (Brazil Patch 2).

| Part | Where |
| --- | --- |
| Legal Service (Request 1), Stock System and IT Hardware (Request 2) | Update set batch **DXC Release 1.0** (XML sent by email with the submission) |
| Panel feedback changes | Update set batch **DXC Release 1.1** (XML sent by email) |
| Legal Service Portal (Lux requester experience) | This repo, `src/lux` |
| End-to-end tests and demo data | `e2e/` |

## Deliverables

`deliverables/` holds the design document, AI log, demo users and status checklist (PDF).

## Install

1. **Platform:** import `DXC_Release_1.0_update_set_batch.xml` in Retrieved Update Sets, preview the batch, then commit it. Then do the same for `DXC_Release_1.1_update_set_batch.xml`.
2. **Lux portal:** `pnpm install`, `pnpm build`, then `pnpm deploy` (ServiceNow SDK `now-sdk install`).
3. **Manual step:** set a client secret on the *Stock System client* OAuth app (Machine Identity Console), and enter the same secret in the *Stock System OAuth* provider. The XML carries the secret only encrypted with the source instance's key, so it must be set again on any other instance.
4. **Demo data:** in `e2e/`, copy `.env.example` to `.env`, set the admin password, then `npm install` and `npm run demo:fresh`. It creates missing demo users, groups and roles, clears old test records, aligns stock, and creates 10 demo requests through the real flows.

## Release 1.1 (panel feedback)

- **No Do Until loops left.** Every loop has a fixed upper limit, set in a system property:
  - **Finance:** a bounded For Each. One round plus one per allowed resubmit (`x_2324809_legal.max_finance_resubmits` = 2). An approval exits the loop; the last rejection closes the request.
  - **General Counsel:** the same pattern (`x_2324809_legal.max_gc_reworks` = 2). A rejection with rounds left creates a rework task; the last rejection closes the request as Closed rejected; an approval exits the loop.
  - **Hardware Procurement:** the same pattern (`hardware.max_procurement_rounds` = 2). Each round raises a Procurement task and tries to reserve a device; a reserved device exits the loop. If none is reserved after the last round, the existing out-of-stock path runs.
  - The rounds come from one shared action, *Build loop rounds* (Legal Service scope, callable from all scopes). It takes the name of the limit property.
- **Triage:** a plain Wait For Condition (Triage decision is Accept or Reject). "Need more info" is a round trip on the record: business rule *L-12: Need more info round trip* moves the request to Awaiting requester, and back to In progress when the requester answers.
- **Stock API auth:** the outbound *Stock System* REST message uses OAuth 2.0 client credentials instead of Basic auth. The token is scoped to the Stock API only (`stock_api` auth scope), and runs as `stock.integration`.
- **Auditing:** turned on for the custom tables (Approval Follow-up, Stock item, Stock consumption).
- Release 1.0 is unchanged. Full E2E run on 8 Dec 2026: 36 pass, 0 fail, 5 manual.

## Test

In `e2e/`, run `npm test` (about 10 minutes). It writes a pass / fail / manual report per requirement ID to `e2e/reports/`. See `e2e/README.md`.
