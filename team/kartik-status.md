# Kartik’s feature status

**Maintained by Soham and Codex** · [Main tracker](soham-tracker.md) · [Work split](../WORK-SPLIT.md) · [Kartik’s published handoff](https://github.com/Soham-dotcom/horizon_credit/blob/Kartik-dev/team/teammate.md)

## Public release

Checked on 2026-12-25 16:33 +0530. [Kartik’s latest commit](https://github.com/Soham-dotcom/horizon_credit/commit/6274c7940acc88a7500a251ce3216b89aec3d5e5) is included in the [deployed release](https://github.com/Soham-dotcom/horizon_credit/commit/926c21639c656fa22f3e1ce6def458149e4f9cf5). There are no outstanding Kartik commits against main.

| Area | Integrated work | Remaining checks or limits |
|---|---|---|
| Tally and financial engine | The private import reconciles the ledger and bills. The hosted replay reproduced the expected EMI and January shortfall. | Operating profit and working capital estimates are available in the engine only. |
| Lender review | Live routes, evidence, loan replay, disclosure requests, decisions and alerts are connected. The owner received the outcome without the private rationale. | The live evidence panel omits identity and opening balance warnings. Delay simulation and printing are limited to the offline preview. |
| Ask Horizon and languages | The lender panel preserves language selection and clears stale answers after revocation. The deployed test covered English, Hindi and Marathi alerts. | Hosted Ask uses the labelled fallback. Live Gemini on the final lender screen and fluent wording review remain unverified. |
| Release | Kartik reported a clean local run, reviewed the credit note and added a test for hiding the unavailable delay scenario. The hosted browser test passed that check. | Confirm both speakers and the final recording link separately. |

See [Kartik’s handoff](teammate.md), [verification instructions](../docs/test-results.md) and [the credit note](../THINKING.md).

## Earlier checkpoints

The following inventory records previous handoffs. The public release table above supersedes its pending work.

**Update 25 Dec 2026, 04:52 IST** · `origin/Kartik-dev` at `f9db552`. Type fixes (`c1d644c`) and the live `/review` connection are done and verified here with both roles. Remaining: the Ask panel on `/review`, a fluent language check, final documents. The table below is the earlier 01:55 record.

**Last checked 25 Dec 2026, 01:55 IST** · `origin/Kartik-dev` at [d654cc4](https://github.com/Soham-dotcom/horizon_credit/commit/d654cc42c2095d80c48cf3b1bd6a35be65803a48). Two commits and 37 changed paths since `fd342a9`. Soham’s implementation is on `origin/soham-dev` at [ad134f3](https://github.com/Soham-dotcom/horizon_credit/commit/ad134f34eeda6f26da1f459e278aa8c48d541a96). Main remains at `fd342a9`.

**Next handoff** · Kartik can fetch Soham’s contracts and compare `ReviewSession` and the decision form with `lib/contracts/api.ts`. Verify one invoice and one permission change together after the adapter is ready.

### First published inventory

| Feature | Published work | Remaining check |
|---|---|---|
| M0.3, M1.3, M2.1 · Tally import | XML validation, integer paise, signed postings, invoice and receipt matching, rounding warnings | Match the private `finance-2` output to the v1.0.0 contract. |
| M2.2–4 · Financial engine | Collection priorities, ageing, sales trends, buyer contributions, concentration, debt, cash flow, EMI and historical replay | Compare owner and permitted lender figures on the same case. |
| M3.3–4 · Lender dashboard | Responsive overview, charts, risk summaries, evidence drawers and loan simulation in a local preview | Connect authenticated case data and replay. |
| M3.6, M3.9 · Requests and decisions | Forms, conditions, pending states, retry and confirmation in simulated sessions | Persist requests and decisions. Verify the owner receives them. |
| M4.2 · AI reference answers | Four owner and four lender questions with expected results in three languages | Check against the live model, including misleading questions and denied access. |
| M5.2 · Languages | English, Hindi and Marathi lender screens, labels and warnings | Review wording and language switching in the combined app. |
| M6.3 · Documentation | Credit note, product rationale, test results and recording outline | Update the final version after integration. |

### High-priority and optional features

| ID | Feature | Status and remaining work |
|---|---|---|
| H07 | Data quality | Checks and selected warnings exist. Finish permitted issue details, affected metric and remedy. |
| H08–09 | Profit and working capital | Calculations exist. Verify assumptions and limitations in the owner view. Keep private inputs out of lender responses. |
| H10 | Receipt-delay stress | Calculation and preview exist. Verify access to the named receipt in the integrated app. |
| H11 | Financial regression tests | Python and Vitest suites pushed. Rerun against the combined release. |
| O02 | Printable credit report | Local preview only. Permission-aware export remains optional. |
| O03 | XML re-upload | Importer checks the original file. Optional re-upload UI and duplicate handling remain open. |

### Original work remaining at the first handoff

1. **Kartik can proceed independently.** Check decision form support for the owner’s next action and rationale after refusal. Review translations and prepare the lender recording. Confirm how settlement references match signed receipt postings.
2. **Soham supplies the integration.** Contracts are published. Map the private snapshot, connect authenticated application, sharing, replay, request and decision APIs, and supply fresh `ReviewSession` data after each write.
3. **Together after integration.** Check the real invoice and totals, then submit → request → refuse → grant → revoke → decide → owner receipt. Verify live AI permissions and all three languages. Run a clean checkout on Kartik’s laptop, update results and record both roles.

### Evidence from the first handoff

Kartik reports 16 Python tests, 17 Vitest tests and 108 Chrome layout checks passed. These cover his isolated work. A shared release, live authentication, AI and owner delivery are still unverified.

- [Financial exports](https://github.com/Soham-dotcom/horizon_credit/blob/d654cc42c2095d80c48cf3b1bd6a35be65803a48/lib/finance/index.ts) · [Lender interface](https://github.com/Soham-dotcom/horizon_credit/blob/d654cc42c2095d80c48cf3b1bd6a35be65803a48/components/review/model.ts) · [Test report](https://github.com/Soham-dotcom/horizon_credit/blob/d654cc42c2095d80c48cf3b1bd6a35be65803a48/docs/test-results.md)
- **25 Dec 2026, 01:49 IST** · Initial inventory of `16e959f` and `d654cc4`. No additional push since the previous check.
- **25 Dec 2026, 01:55 IST** · Confirmed the first implementation handoff on Soham’s branch. No additional Kartik commits.

On the next GitHub check, compare against the last verified commit. Update changed rows and dependencies, record meaningful changes here and sync the main tracker. If fetching fails, keep the last verified revision and flag the gap. Kartik maintains his own `team/teammate.md`.
