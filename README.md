# DXC ServiceNow Developer Assessment

Instance: `https://dev492505.service-now.com` (Brazil Patch 2).

| Part | Where |
| --- | --- |
| Legal Service (Request 1), Stock System and IT Hardware (Request 2) | Update set batch **DXC Release 1.0** (XML sent by email with the submission) |
| Legal Service Portal (Lux requester experience) | This repo, `src/lux` |
| End-to-end tests and demo data | `e2e/` |

## Deliverables

`deliverables/` holds the design document, AI log, demo users and status checklist (PDF).

## Install

1. **Platform:** import `DXC_Release_1.0_update_set_batch.xml` in Retrieved Update Sets, preview the batch, then commit it.
2. **Lux portal:** `pnpm install`, `pnpm build`, then `pnpm deploy` (ServiceNow SDK `now-sdk install`).
3. **Manual step:** set the `stock.integration` user's password, and enter the same password in the *Stock System integration* basic auth profile. The XML carries that password only encrypted with the source instance's key, so it must be set again on any other instance.
4. **Demo data:** in `e2e/`, copy `.env.example` to `.env`, set the admin password, then `npm install` and `npm run demo:fresh`. It creates missing demo users, groups and roles, clears old test records, aligns stock, and creates 10 demo requests through the real flows.

## Test

In `e2e/`, run `npm test` (about 10 minutes). It writes a pass / fail / manual report per requirement ID to `e2e/reports/`. See `e2e/README.md`.
