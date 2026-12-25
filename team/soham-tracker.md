# Horizon development tracker · Soham

**Resume here** · [Scope](../PROJECT-PLAN.md) · [Ownership](../WORK-SPLIT.md) · [Repository rules](../AGENTS.md) · [Coordination](../TEAM.md) · [Soham handoff](soham.md) · [Kartik handoff](teammate.md) · [Kartik feature status](kartik-status.md)

**25 December 2026, IST** · Freeze optional scope at noon. Target submission 16:00. Official deadline 17:00.

## Current checkpoint

| Item | Last verified state |
|---|---|
| Active assignment | **M4 Ask Horizon and M5 quality checks**. See the latest entry in [the handoff](soham.md). |
| Next action | README, THINKING.md and `docs/architecture.md`. Kartik mounts the Ask panel in `/review`. |
| Repository | [Soham-dotcom/horizon_credit](https://github.com/Soham-dotcom/horizon_credit) · Soham on `soham-dev`, Kartik on `Kartik-dev`, reviewed integration on `main`. |
| Git check | 25 Dec 05:38 IST. `origin/Kartik-dev` at `f9db552`, already included in `soham-dev`. Redesign and Ask Horizon published. |
| Kartik | See [implemented and pending features](kartik-status.md). Two commits, 37 changed paths. The lender preview awaits authenticated data and writes. |
| Local checks | All three original SHA-256 values match [the manifest](../provided/README.md). Node 24.11.0, npm 11.6.1, Python 3.13.9. |
| Work in progress | Lender Ask panel, documents, hosting choice and joint run. |
| Outstanding issues | Clean npm ci passed on D:. ESLint 9 deprecation and missing favicon remain nonblocking. |
| First publication | Pushed the shell, en/hi/mr infrastructure, shared components, financial and API contracts, workflow and permission policies and tests to `soham-dev`. No changes to `main` or `Kartik-dev`. |

## How to resume and review

Soham remains lead full-stack and AI engineer. Antigravity implements related submodules continuously. Codex owns this tracker, [the concise handoff](soham.md), planning, independent code and financial review, Git coordination and submission checks. Codex writes application code only on explicit takeover of a named task. The 24 Dec batch workflow supersedes earlier instructions to stop for approval and a full review after every submodule. Kartik owns his own records and workstream.

1. At session start read the guides, both notes and this tracker. Before each implementation task verify the branch, origin and working changes including staged and untracked files. Fetch origin, check Kartik's pushed handoff, commits, changed paths and dependencies against main and the last checkpoint. Recheck before edits, after long work and before handoff. Reuse unchanged context. Report unavailable sync and continue independent work. When Kartik’s push, a dependency or a joint result changes, update [Kartik feature status](kartik-status.md) and the affected rows here. Leave his handoff to him.
2. Give one focused prompt for a manageable group of related changes. Record IDs, paths, dependencies and intended proof. Continue without approval between steps unless a real blocker or material design decision requires input. Preserve other work and genuine AI conversations. Antigravity leaves plans and handoffs to Codex and does no publishing, switching, merging or deployment without authorisation.
3. Track **Pending → Ready → Implementing → Implemented (validation pending) → In review → PASS** from evidence. Record completed IDs, paths, checks run, failures, fixes and deferred checks with their trigger. Use **NEEDS FIXES** for defects and **BLOCKED** with the exact dependency. Continue unaffected work. A report alone never earns PASS.
4. Write necessary tests alongside the change. Between steps run only checks for blockers, critical dependencies, breaking changes, financial or database integrity, privacy and security. At a usable milestone or substantial group, independently review changed code and configuration together, run relevant tests, typecheck, lint, build and integration checks, and verify affected UI, accessibility, translations, permissions and XML results. Reuse still-valid results. Fix failures and retest affected behaviour. Record outstanding gaps.
5. At completion run comprehensive end-to-end, regression and quality checks across the integrated product, resolve outstanding defects and rerun affected checks before sign-off. Keep the release checklist below. At meaningful checkpoints update the rows, log and handoff. On explicit publication approval stage only intended paths, inspect the staged diff, commit and push `soham-dev`, verify the remote and report the result. Use reviewed pull requests into main. No automatic merges, branch switches, overwrites or force pushes.

### Current validation queue

| Work | Immediate proof | Deferred checks and trigger |
|---|---|---|
| M1.1 accepted | Reuse 22:43 evidence. | Recheck affected behaviour with the new shell. No repeat clean install for a documentation change. |
| M1.2 shared dependency | R2 passed. Inspect Kartik’s `lib/finance/source.ts` and `scripts/import_tally.py` from d654cc4 during integration. | Validate private format, map IDs and settlements, and preserve receipt evidence before signing off. |
| M2.5 workflow and access | Original R1 blockers cleared. Reuse policy results for unchanged code. | Verify real separate sessions, authenticated projections and revocation when connected. |
| M1.4 and M1.5 | R1 verified. Reuse results while unchanged. | Check unsaved form state when a real form exists. Include the corrected switcher in the next production build. |
| M1.6, M1.7 real record | Importer published on Kartik-dev only. Use a temporary isolated export until integration is authorised. Map invoiceExample, settlements, monthlySales and signed postings without weakening R2. | Check real totals, explicit failure on invalid data and no browser access to private records. Full CaseSnapshot and ReviewSession integration follow separately. |

## Antigravity model selection · required before every prompt

For implementation, corrections, UI improvements, testing, documentation and deployment, choose the least resource-intensive model and thinking level that can reliably handle the actual task. Reassess each correction independently. Preserve financial accuracy, privacy, security, implementation quality and all testing and review requirements.

| Recommended model | Thinking level | Starting point |
|---|---|---|
| Gemini Helium | Low | Setup, configuration, simple components, documentation and minor fixes |
| Gemini Helium | Medium | Routine implementation, data contracts, translations and standard UI components |
| Gemini Hydrogen | Choose the appropriate available level | Alternative for routine work when it fits better |
| Gemini Carbon | Medium or High | Professional UI, database integration, backend services and moderately complex workflows. Choose one level based on the dependencies and failure modes. |
| Gemini Neon | High | Complex architecture, authentication, permission enforcement, AI integration and difficult debugging |

**Before the copyable prompt**, give all eight fields in this order, using a concrete recommendation for the current task. These are Soham's selection preferences. Usage is a relative estimate, not a measured quota.

1. Milestone and task number
2. Task name
3. Recommended Antigravity model
4. Recommended thinking level
5. Task complexity (Low / Medium / High)
6. Estimated relative usage (Low / Medium / High)
7. Brief reason for model selection
8. Stronger reasoning necessary? Give a yes or no and the specific reason.

Keep one coherent objective per prompt. Combine related steps that can proceed continuously, split unrelated work and reserve stronger models for the parts that need them. Include relevant context, boundaries, dependencies, immediate checks, deferred validation and a single completion report.

## Milestones and modules

**S** = Soham. **K** = Kartik's expected interface or delivery, tracked here for integration only. **Both** = joint proof. Pending means unverified in this tracker. P0 is essential. P1 and P2 have separate registers below. Each row is a reviewable unit. Work from the dependency column, especially when waiting for another developer.

### M0 · Baseline and independent checks

| ID | Owner | State | Evidence or remaining check |
|---|---|---|---|
| M0.1 | S | PASS | Git base, branch spelling, working tree, guides, handoffs and three input fingerprints verified. |
| M0.2 | S | PASS | Source review and bill-allocation check completed. 264 bills less 230 receipts leave 34 open for ₹1,05,77,473.39. This is a reference calculation only. |
| M0.3 | K | Reported | Kartik’s published handoff reports independent ledger and source trace agreement. Recheck on integration. |

### M1 · First real record · first 45 minutes after start, stretch target

| ID | Owner | State | P0 module and proof | Needs |
|---|---|---|---|---|
| M1.1 | S | PASS | Independent install, typecheck, lint, build and live dev/production Chrome checks passed. See 24 Dec review log. | M0.1 |
| M1.2 | S | PASS | R2 verified receipt identity, bill amounts, checkpoint references and dates, split and unallocated balances. See 25 Dec log. | M1.1, compare K sample at integration |
| M1.3 | K | Pushed · unverified | Python ElementTree and Decimal extraction, source IDs, monthly sales and a matched receipt. Reproducible private snapshot command on both laptops. | Local XML, M1.2 for final shape |
| M1.4 | S | PASS | Marathi lender wording corrected. en/hi/mr switching, URL and preference persistence verified in Chrome. | M1.1 |
| M1.5 | S | PASS | Compact INR rounding and keyboard focus fixed and verified. Prior shell, controls, exact INR, date and responsive checks retained. | M1.4 |
| M1.6 | S | Implemented · see handoff | Server-only loader validates private snapshot and fails explicitly on missing or invalid input. No raw payload in browser or public assets. | M1.2, M1.3 |
| M1.7 | Both | Owner view works · Kartik to confirm | Owner record viewer reads the real Ashoka invoice and receipt. Verify December sale, January cash, zero remaining, tax warning and both independent totals. | M0.3, M1.5–6 |

### M2 · Financial engine and owner journey · 24 Dec by 21:00, stretch target

| ID | Owner | State | P0 module and proof | Needs |
|---|---|---|---|---|
| M2.1 | K | Pushed · unverified | Reconcile signed postings, both ledger formats, nested sales and inventory. Check missing dates, bad amounts, duplicate or unmatched references, partial allocations and overpayments. Repeat import safely. | M1.3 |
| M2.2 | K | Pushed · unverified | Collections, ageing, bill evidence and payment intervals. Reconcile balances and ranking. | M2.1 |
| M2.3 | K | Pushed · unverified | Monthly sales, buyer contributions, top-three share and payment comparisons. Reconcile with sales postings. | M2.1 |
| M2.4 | K | Pushed · unverified | Daily and monthly cash, debt, interest, supplier balances, EMI, historical replay and coverage. Check zero-rate and default terms. | M2.1 |
| M2.5 | S | PASS | R1 policy and contract checks passed on synthetic cases. Live authentication and integration remain separate. | M1.2 |
| M2.6 | S | Published · Kartik to check figures | Authorised case read and mobile home. Show demo period, calculation time, cash, debt, outstanding, priority and pending action. | M1.5–6, M2.2–5 |
| M2.7 | S | Published · Kartik to check figures | Customer list, priority explanation and three sorts. Bill and receipt drill-down retains filter and scroll. | M2.2, M2.6 |
| M2.8 | S | Published · redesigned locally | Sales chart with table, month change, contributions, invoices and disclosure-safe copyable bank explanation. Distinguish observations from cause. | M2.3, M2.6 |
| M2.9 | S | Published · redesigned locally | Validate replay API and connect machine-loan controls, reset, assumptions, existing payments, weakest month and balances. | M2.4–5 |
| M2.10 | S | Owner side published · lender screen to connect | Application draft, terms, actor, event, revision and status model. Persist edits within the stated demo mode and preserve values on failure. | M2.5 |

### M3 · One application from owner to lender and back · by midnight

| ID | Owner | State | P0 module and proof | Needs |
|---|---|---|---|---|
| M3.1 | S | Works with the real lender page | Share centre previews proposed versus current categories through lender filtering. Cancel preserves access. Confirm atomically with the permission revision. | M2.5, M2.10 |
| M3.2 | S | Works with the real lender page | Review and submit once, capture terms and grant version. Both roles read dated status, visible reasons and next action. | M3.1 |
| M3.3 | K | Connected to routes | Desktop and stacked mobile review with case summary, missing access, sales stability, concentration, ageing and permitted sources. | M2.5–6, M3.2 |
| M3.4 | K | Connected to routes | Repayment, liquidity risk and evidence review. Separate supplier totals, principal, interest and new EMI. Track questions for external evidence. | M2.4, M3.3 |
| M3.5 | S | Works with the real lender page | Request endpoints and owner response UI. Prevent duplicate pending requests, resolve each independently, preserve existing grants on refusal. | M3.2 |
| M3.6 | K | Connected to routes | Lender request form with category, reason and visible pending outcomes. | M3.5 |
| M3.7 | S | Works with the real lender page | Revoke grants, remove dependent invoice access, invalidate cached answers, links, summaries and affected drafts. Reject stale revisions and refresh on focus. | M3.5 |
| M3.8 | S | Works with the real lender page | Decision endpoint and timeline. Human reason, conditions when required, private notes isolated, retry-safe event, outcome and next action reach owner. | M3.2, M3.5 |
| M3.9 | K | Connected to routes | Officer records approval, refusal or conditions, or continues review. Require explicit rationale after a refused disclosure. | M3.8 |
| M3.10 | Both | Passed on one laptop · joint run pending | Run submit, review, refuse, request again, allow, revoke, decide and return to owner. Also test direct decisions, refresh and repeated actions. | M3.1–9 |

### M4 · Live Ask Horizon · same midnight target, interleave with M3 as dependencies allow

| ID | Owner | State | P0 module and proof | Needs |
|---|---|---|---|---|
| M4.1 | S | Live with `gemini-3.5-flash-lite` · backup models unproven | Server-only replaceable Gemini adapter, typed results, retry and clearly labelled deterministic fallback. Verify real provider and record exact tested model. | Provider access, M1.1 |
| M4.2 | K | References pushed | Verified financial routines, evidence and reference answers for the four owner and four lender questions, including misleading premises. | M2.2–4 |
| M4.3 | S | Published, tests pass | Zod-validated actions for collections, bill detail, sales changes, buyer risk, repayment replay, sharing and missing evidence. Reauthorise before retrieval. | M2.5, M4.2 |
| M4.4 | S | Published · live run 31 of 31 routed correctly | Ask API routes a live model to tools. Reject invented numbers, causes and references. No raw XML, free queries, consent edits or AI decisions. | M4.1, M4.3 |
| M4.5 | S | Published for both roles | Both roles get free text, two contextual suggestions per screen, short follow-ups, one supporting figure, calculation, permitted sources and next action. Reset on role, case or grant change. | M4.4, M3.7 |
| M4.6 | Both | Live test passed on the server · live run on `/review` pending | Live correct answer, blocked identity without confirmation, minimal request, subsequent authorised response and explicit unknown cause. Test unavailable provider separately. | M3.10, M4.5 |

### M5 · Integrated quality · 25 Dec by 10:30, resolve blockers and freeze extras by noon

| ID | Owner | State | P0 module and proof | Needs |
|---|---|---|---|---|
| M5.1 | S | Built · fluent reader pending | Complete en/hi/mr owner, common, assistant, errors, help and any shipped extras. Switch mid-form without losing terms, amounts or status. | Throughout S modules |
| M5.2 | K | Pushed · unverified | Complete en/hi/mr lender, glossary, warnings, explanations, chart labels and decision words. Review consequential wording with a fluent reader and disclose gaps. | Throughout K modules |
| M5.3 | Both | Pending | Run full case in all languages, owner at 360 px and officer at 1366 px plus adjacent sizes. Check Devanagari, focus, ~44 px targets, wrapping, chart alternatives and non-colour labels. | M5.1–2 |
| M5.4 | Both | Pending | Compare actual outputs with financial reference checks below. Inspect rounding warnings, date boundaries and repeat import. | M2, M3 |
| M5.5 | S | Pending | Verify permission chain and tracking across page, API, network, AI, links and exports. Test stale tabs, pending requests, role isolation and duplicate events. | M3, M4 |
| M5.6 | Both | 32 questions run live, 31 answered by the model, 31 right | Record actual AI passes and failures for 8 questions × 3 languages, four paraphrases, two blocked attempts, unsupported cause and ambiguity. Include Roman Hindi and Marathi loan terms. | M4, M5.1–2 |

### M6 · Release preparation · 25 Dec noon–14:00

| ID | Owner | State | P0 module and proof | Needs |
|---|---|---|---|---|
| M6.1 | S | Pending | Integrate reviewed revisions with approval. Recheck both branches, clean build, documented local run, private snapshot provisioning and HTTPS deployment if available. | Reviewed P0 work |
| M6.2 | K | Pending | Clean checkout on second laptop using README and original inputs. Verify same release, limitations, setup and test results in `docs/test-results.md`. | M6.1 |
| M6.3 | K | Drafts pushed | One-page credit note with decision, workings, biggest risk and follow-up evidence. Product rationale covers users, omissions, trade-offs and next real-user tests. | M5.4, start earlier |
| M6.4 | S | Drafted in THINKING.md · Soham to review | One-page AI architecture with diagram, named model/libraries, data flow, storage, retrieval, permissions, testing and rationale. Combine with K's work in THINKING.md or PDF. | M4, M6.3 |

### M7 · Submission · 25 Dec 14:00–16:00, one hour contingency

| ID | Owner | State | P0 module and proof | Needs |
|---|---|---|---|---|
| M7.1 | Both | Pending | Three-minute screen recording with both voices. Demonstrate owner evidence, loan replay, selective sharing, AI refusal, grant, risk, decision, owner receipt and limitation. | Tested release |
| M7.2 | Both | Pending | Assemble redacted private evidence, CVs and factual contribution lines. Confirm access and final checklist below. | Preserve conversations continuously |
| M7.3 | S | Pending | Verify release links signed out. Prepare package and submit only with authority. Record actual delivery confirmation and time separately. | M6, M7.1–2 |

## P1 · High-priority register

Prioritise the first integrated record and the permission-checked journey. Reassess after integration and at 10:30 on 25 Dec. Keep calculation, preview and live verification status separate.

| ID | Owner | State | Module | Verification |
|---|---|---|---|---|
| H01 | S | Moved to a future update · 25 Dec | Supabase PostgreSQL + Prisma | Draft, revision, grants and events survive restart. Same application in two sessions, atomic writes. |
| H02 | S | Moved to a future update · 25 Dec | Supabase Auth | Owner and lender sessions isolated. Server checks role and case. A simulated switch is labelled. |
| H03 | S | Built locally · lender bell to mount | In-app alerts | Request, response, status and decision visible to intended recipient only. |
| H04 | S | Built locally | Consent history | Grant and withdrawal times, actor, reason and scope revision agree with events. |
| H05 | S | Built locally · needs HTTPS on a phone | Installable web app | HTTPS, manifest, standalone, 192/512 and Apple icons, correct session launch, translated fallback instructions. No financial offline cache. |
| H06 | S | Workflow written · first GitHub run pending | Automated build and app checks | Reproducible lint, types, build, Vitest access/API and Playwright journeys where available. P0 verification still runs manually if needed. |
| H07 | K | Partial | Data-quality dashboard | Affected metric, severity, source, remedy, permitted detail only. No arbitrary score. |
| H08 | K | Calculation pushed | Profit estimates | Document purchase and inventory adjustment, separate operating costs, interest and principal, flag missing depreciation and tax. |
| H09 | K | Calculation pushed | Working capital | Label included inventory, customer and supplier balances and missing components. |
| H10 | K | Preview pushed | Receipt-delay stress test | Move RC-0198 to 10 Dec in simulation only. November cash ₹62,59,794.89 before new EMI. Sales unchanged. Restrict named evidence. |
| H11 | K | Tests pushed | Automated financial regression | Python unittest importer and Vitest calculations, boundary dates, invalid data, repeatability and replay. |

## P2 · Optional register

Check one success and one failure for each shipped extra, in all three languages. Reassess at noon. No new scope after freeze. Never stretch release time to fit extras.

| ID | Owner | State | Module and boundary |
|---|---|---|---|
| O01 | S | Published | Review and copy payment reminder text. No sending or assumed phone number. |
| O02 | K | Local preview only | Printable credit report reapplies current permissions on export. |
| O03 | K | Importer check only | Re-upload supplied XML only. Reject invalid or duplicate input safely and preserve last valid snapshot. |
| O04 | S | Built locally | Offline public instructions and branding only. No private content, credentials or reports. |
| O05 | S | Published | Visual polish without accessibility or performance regressions. |
| O06 | S | Built locally · real notification received | Opt-in browser push. Handle denial and keep private details out of previews. |

**Scope boundary** · One fictional factory, one lender, one ₹45 lakh machine application. No additional business accounts, offer comparison, multi-company import, financial knowledge graph, MCP connector or live Tally integration. No real lending or funds movement.

## Interfaces and decisions

- **Ownership** · Soham controls npm and lockfile, root configuration, Prisma, shared UI, `app/owner/`, `app/api/`, `lib/contracts/`, `lib/access/` and `lib/ai/`. Kartik controls `scripts/`, Python dependencies, `lib/finance/`, `app/review/`, `components/review/` and financial tests and fixtures. Shared JS dependency requests go through Soham. For each locale, Soham owns common and owner messages, Kartik review and finance messages. Only the respective participant updates their own handoff.
- **Money and dates** · Python Decimal to integer paise. Annual rates in basis points (1,200 = 12%), integer months. Dates YYYY-MM-DD and months YYYY-MM. Reporting window 2025-12-01 through 2026-11-30, independent of device time. Last voucher 29 Nov. Preserve identifiers, including slashes. Distinguish zero, missing, withheld and invalid.
- **Data** · Original XML → Kartik's repeatable private `data/generated/case.json` → server-only validation → shared TypeScript finance routines → permitted fields for UI and AI. Agree version, digest, period, accounts, signed postings, vouchers, customers, invoices, receipt allocations, inventory, debt, monthly figures and warnings. Every metric carries ID, unit, period, method, assumptions and permitted sources. Update samples and migration notes before retiring a field.
- **First interface** · [Work split §4](../WORK-SPLIT.md) defines invoiceId, issuedOn, grossPaise, receiptId, paidOn, paidPaise and outstandingPaise. Retain separate allocations for partial settlements. Confirm actual snapshot shape and financial function signatures with Kartik.
- **API** · GET case, POST loan/replay, GET and POST application, POST sharing (preview or confirm), POST requests, PATCH requests/{id}, POST decision and POST ask, all under `/api/`. Define validation, retry and stale-revision errors. Keep keys, stacks, private notes and raw data off clients.
- **Disclosure** · No financial categories initially. Monthly sales, combined buyer concentration, unpaid bills by age, customer details, debt and cash, invoice evidence. Require customer details for invoice evidence. Never disclose hidden buyers through warning text, summaries, links or AI. Recheck grants before sensitive actions and on focus. Explain that revocation cannot recall existing copies.
- **Tracking** · Draft → submitted → under review → information requested → owner responded → review → approved, conditional or declined. Allow direct decision from review. Track individual pending requests independently. Atomically record actor, time, visible reason, old/new states, application ID, event ID and scope revision. Never infer a credit refusal from a disclosure refusal.

## Financial reference checks

Calculated during the earlier source review and checked against the plan. These are acceptance targets for tests, never application constants. M5.4 requires independently rerunning checks on actual implementation output.

| Check | Expected result |
|---|---|
| Records | 34 ledgers, 11 stock items, 761 vouchers comprising 264 sales, 230 receipts, 96 purchases and 171 payments. |
| First trace | SGP/2512/0001 on 6 Dec, net ₹3,95,856.50, gross 46711067 paise. RC-0001 on 14 Jan settles 46711067 paise in 39 days. Zero balance. Retain one-paisa tax warning. |
| Revenue and open bills | Net sales ₹6,55,78,062.50 excluding GST. Gross ₹7,73,82,113.75 less ₹6,68,04,640.36 received = ₹1,05,77,473.39 including GST. Match by customer and bill reference. |
| Age boundaries | 0–30 days 21 bills ₹64,51,075.34, 31–60 days 8 ₹28,90,130.93, 61–90 days 2 ₹5,01,511.80, 91+ days 3 ₹7,34,755.32. Explicitly test 30/31, 60/61 and 90/91. No contractual due dates. |
| Collections | 12 customers, 11 with balances. Sunrise has four bills over 60 days totalling ₹10,26,727.44. Ashoka owes most overall, Bharat Rail has the oldest open bill at 119 days. Rank by older amount, oldest bill, total, name. |
| Buyer risk | Top three 47.92% of net sales. Median settlement intervals 43, 45 and 36 days. Oldest open 44, 49 and 27 days respectively. |
| Sales trend | June down 12.22% from May, July 10.82% below May but up from June, August ₹54,14,477. Ashoka contributed 35.43% of May–June decline. No evidence of operational cause or seasonality. |
| Debt and liquidity | Principal ₹28 lakh less ₹13.20 lakh = ₹14.80 lakh. Interest ₹2,52,426. Suppliers ₹35,12,029.28 separately. Cash plus bank closes ₹67,38,694.35. Daily low −₹13,55,433.16 on 20 Jan needs verification. |
| Replay | 12% for 60 months gives ₹1,00,100.01 monthly, 0% gives ₹75,000. Subtract each rounded new EMI cumulatively once. January only negative month-end, −₹1,14,458.20. November ₹55,37,494.23. Historical coverage ≈2.10×, illustrative only. |
| Limitations | Preserve 16 one-paisa discrepancies, investigate larger ones. Flag capital-name discrepancy and incomplete opening statement. Never invent a balancing entry, due date, overdraft facility or external document. |

## Open dependencies

| Dependency | Affected modules | Resolution and owner |
|---|---|---|
| Kartik's independent checks and generated data | M0.3, M1.3, M1.6–7 | K reports local hashes, customer ledger result, generation command, sample and revision. S can proceed with setup without them. |
| Snapshot delivery | M1.6, M6.1–2 | Git ignores original inputs and generated data. K documents regeneration. S verifies controlled provisioning for judges and deployment. No public raw snapshot. |
| Service access | H01–02, M4.1, M6.1 | S verifies available model, free access, separate sessions and shared database before claiming live or persistent behaviour. No spending without permission. |
| Schedule and release | M5–7 | S reassesses at every handoff. Capture exclusions and unmet requirements honestly. Public code release needs separate permission and secret/history review. |

## Final submission checklist

- [ ] Verify the same release on both laptops, documented commands, README, secret-free `.env.example`, and signed-out access to public code and prototype.
- [ ] Confirm number, evidence, privacy, tracking and three-language checks. Record actual results, outstanding issues and fallback behaviour.
- [ ] Assemble PDF or THINKING.md with one-page credit decision and workings, one-page AI architecture diagram and technologies, users, design choices, omissions and proposed user tests.
- [ ] Record three minutes with both speakers. Verify unlisted YouTube, Loom or Drive playback signed out.
- [ ] Collect genuine challenge conversations from both people, including earlier planning, Codex, Antigravity and any other AI tool actually used. Redact personal information and secrets. Keep outside public Git.
- [ ] Collect both PDF CVs, accurate one-line contributions each, one previous joint project and CFA evidence if applicable.
- [ ] Check links and files, obtain submission authority, email aromanan@umich.edu by 17:00 IST on 25 Dec. Target 16:00. Record confirmed delivery.

## Review and publication log

Append a row per independent review or corrective attempt. Keep prior failures visible. Include revision or local state, exact tests, skipped checks, defects, owner and next action. Distinguish approval from actual publication.

| Time IST | Module and result | Evidence, issues and next action |
|---|---|---|
| 24 Dec 2026 19:38 | M0.1 PASS, local planning | Remote heads and Kartik's published note checked, no divergence from fd342a9. All three input hashes match. M1.1 ready. No build or publication. |
| 24 Dec 2026 22:39–22:42 | M1.1 environment retries | Sandbox blocked Turbopack loopback and cached the failure. A fresh build cache with local access passed. Temporary clean install and first browser launch ran out of space on C:. Repeated successfully with temporary files on D: and removed the review copies. No source workaround. |
| 24 Dec 2026 22:43 | M1.1 PASS · local on fd342a9 | Inspected the root manifests, configs, all three app files and the next-env.d.ts ignore rule. Next 16.5.3, React 19.3.1, Tailwind 4.3.5 and strict TS 5.9.3. npm ls --all clean, npm audit reported 0 vulnerabilities. npm run typecheck, lint and build passed in the workspace and after isolated npm ci --offline. No unit suite in this module. Original input hashes and shared guides unchanged. |
| 24 Dec 2026 22:43 | M1.1 browser evidence | Headless Chrome, next dev and next start, 360×800 and 1366×768. Root HTTP 200, one heading, responsive Tailwind grid, no overflow, external requests, hydration or JS errors. Only favicon.ico returned a console 404. XML, snapshot URL and handoff returned 404 as expected. Snapshot file does not yet exist. Both review servers stopped. M1.2 next, publication pending explicit approval. |
| 24 Dec 2026 23:42 | M1.2 / M1.4 / M1.5 · local NEEDS FIXES | Antigravity implemented app, components/shared, lib/contracts, lib/i18n, lib/format, messages, tests, Next and Vitest configs and package manifests. Codex ran typecheck, lint, 22 tests in three files and production build successfully. npm ls --depth=0 showed @emnapi/runtime, @img/sharp-wasm32 and tslib extraneous locally. No reinstall. No publication. |
| 24 Dec 2026 23:42 | M1.2 · source evidence | XML hash matched. Read all 761 vouchers. SGP/2512/0001 net 39585650 + two taxes of 3562709 less gross 46711067 gives +1 paisa. RC-0001 settles the gross. Fixture uses 3562708 twice and −1. May sales 532764000 paise across 22 sales, not 24. SGP/2608/0186 is Sunrise Agro Equipment, gross 26059592 paise, no matched receipt. Separate invented partial examples from real IDs. Annual cash must not be presented as November. |
| 24 Dec 2026 23:42 | M1.2 · independent negative cases | Valid control accepted and wrong paid amount rejected. Wrong customer, incorrect tax, absent rounding warning, inconsistent settlement, post-cutoff receipt, repeated and out-of-period months all accepted. CaseSnapshotSchema accepted empty arrays with 761 vouchers declared. Correct before handoff. Preserve a partial checkpoint for M1.3. |
| 24 Dec 2026 23:42 | M1.4 / M1.5 · production | Switcher changed during checks. Earlier browser attempts timed out or hit loopback restrictions. Retried on the 23:37 build after the edit. Chrome at 360×800 and 1366×768 passed skip link, owner navigation, keyboard en → hi → mr → en, URL with query and hash, Marathi reload and no horizontal overflow. No JS errors or external requests observed. Raw XML, snapshot URL and note returned 404. 53 matching nonempty message keys per language. Marathi uses कर्जदार for lender. Compact INR renders 10050000 paise as ₹1 lakh instead of ₹1.01 lakh under half-up rounding. Exact INR passed. No integrated data or real form yet. |
| 25 Dec 2026 00:02 | R1 · local on fd342a9 | Reviewed Antigravity changes to lib/contracts/{primitives,invoices,ledger,snapshot}.ts, lib/format/currency.ts, components/shared/language-switcher.tsx, messages/mr/owner.json and tests under contracts, i18n, ui. All 26 targeted Vitest cases, tsc --noEmit and ESLint on nine changed TS/TSX files passed. No repeat production build or install. |
| 25 Dec 2026 00:02 | M1.4 and M1.5 PASS | Chrome against current development source, 360×800 and 1366×768. Enter restored focus to hi, mr and en. Owner route, query, fragment and Marathi reload preserved. No overflow or JS errors observed. Verified कर्जदाता and signed BigInt rounding near lakh and crore boundaries, including ₹1,00,500 → ₹1.01 lakh. |
| 25 Dec 2026 00:02 | M1.2 R1 · original checks passed | XML digest matched. Verified Ashoka taxes, +1 paisa warning, RC-0001, unpaid Sunrise bill, all 12 May buyer totals across 22 sales and Jan/Nov cash against source. Valid controls accepted. Rejected incorrect party, bill, tax, warning, settlement, cutoff, monthly range, duplicates, empty arrays and count mismatches. |
| 25 Dec 2026 00:02 | M1.2 R2 · NEEDS FIXES | Independent in-memory mutations accepted by snapshot.ts. Checkpoint sample receiptId or paidOn can contradict the sole allocation. Complete snapshots accept an absent receipt, an explicit voucherId pointing to a sale when receiptId resolves, and a balanced 1-paisa receipt backing a 46711067-paise allocation. Require unambiguous receipt lookup and reconciliation by receipt, customer and bill. Keep partial checkpoints usable. No publication or importer integration. |
| 25 Dec 2026 00:12 | M1.2 R2 PASS · local on fd342a9 | Reviewed Antigravity's lib/contracts/snapshot.ts and tests/contracts/financial-contracts.test.ts. Financial Vitest 16/16, tsc --noEmit and ESLint on both files passed. Root package declarations match lockfile. Reused R1 UI results, no rebuild or install. |
| 25 Dec 2026 00:12 | Independent receipt checks | Rejected all five earlier failures including a one-paisa receipt for a 46711067-paise claim. Accepted partial, multiple and split receipts, explicit remainder, number-only references and reordered input. Rejected inconsistent voucher IDs, repeated claims, wrong dates, moved bill amounts and missing or duplicate remainders. |
| 25 Dec 2026 00:12 | XML and integration | SHA-256 matched. Checked 230 unique receipt references against positive customer postings, Agst Ref allocations and 264 sales by customer and bill. ₹6,68,04,640.36 credited, 34 bills open for ₹1,05,77,473.39. Source verification independent of importer. No Kartik changes since fd342a9. M2.5 can proceed. |
| 25 Dec 2026 01:13 | M2.5 · NEEDS FIXES | Antigravity implemented lib/access, lib/contracts/{api,workflow,index}.ts and tests/access. Codex ran 26 Vitest cases across access and contracts, tsc --noEmit and affected ESLint. All passed. Independent synthetic checks confirmed 64 section combinations, parity for 48 valid previews and revocation. No repeat build or UI run. |
| 25 Dec 2026 01:13 | Disclosure failures | Monthly-sales-only output retained an invoice ID in affectedMetric and bank suffix in remedy despite restricted flag. Concentration alone includes monetary sales and customer count. Unpaid alone includes historical billing and collections. Require explicit safe fields, controlled warning text and server-resolved evidence. A made-up derived source and amount were accepted in a decision. |
| 25 Dec 2026 01:13 | Workflow failures | Approved directly from submitted and from information_requested with a pending request left unresolved. Submission accepted principalPaise 1 instead of 450000000. Enforce review state, no pending requests and fixed case principal including replay. Regression checks required. |
| 25 Dec 2026 01:13 | Kartik coordination | Fetched 16e959f and d654cc4. Inspected changed paths, handoff, importer format, finance summaries and components/review/model.ts. Future adapter maps categories to sales, concentration, unpaid, buyers, cash and bills, plus status, revision and missing/hidden states. Use Kartik’s finance functions as the source for aggregates. No merge or independent run of his preview. |
| 25 Dec 2026 01:25 | M2.5 R1 PASS · local on fd342a9 | Reviewed lib/access/{projection,workflow}.ts, lib/contracts/{api,workflow}.ts and tests/access. 14 access tests and tsc --noEmit passed. Independent synthetic replay passed all 64 section checks and 48 valid preview comparisons. Restricted warning data removed, aggregate fields narrowed and revocation withheld evidence. Rejected invented evidence, early and pending decisions and incorrect principal on submission and replay. Valid review and ₹45 lakh replay accepted. No broad build or live sessions. |
| 25 Dec 2026 01:25 | Integration next | Fetched origin/Kartik-dev d654cc4 unchanged. Its importer uses the original XML and finance-2. No branch integration performed. Use settlements for bill references and check against receipt-side signed ledger amounts. M1.6 ready. |
| 25 Dec 2026 01:55 | Published ad134f3 on soham-dev | GitHub head matched the implementation after push. A fresh staged copy passed npm ci, 41 tests across five files, typecheck, ESLint and production build. Next.js detected the enclosing workspace lockfile in the temporary copy. Excluded private inputs, secrets, generated data and caches. Next, validate the finance-2 adapter with Kartik. |
| 25 Dec 2026 04:52 | Owner redesign, Ask Horizon and f9db552 · local | Typecheck, lint, 129 Vitest, 16 Python tests and production build passed. Chrome: full two-role story on `/review`, Ask Horizon on six owner screens in three languages at 360 px and one desktop run. Found and fixed a real bill number in shared wording. Live model, fluent review and Kartik's Node browser script not run. |
| 25 Dec 2026 05:38 | Ask Horizon live test · published | Model limited to choosing the action after it misstated a real figure in the first live run. Final design: 31 of 32 answered by the model, 31 right, no leaks. Backup model setting fixed afterwards. 125 Vitest, 16 Python, build and Chrome journeys passed. Backup models and fluent language review still unproven. |
| 25 Dec 2026 11:37 | Alerts, sharing history, install, offline page, push, documents · local | 134 Vitest, 16 Python, typecheck, lint, clean `npm ci` and production build passed. Chrome: 27 checks including a real notification through Google's service, plus the Ask Horizon and full two-role journeys. npm had dropped the Mac and Linux parts of a test tool from the lock file. Restored before sharing. Install on a real phone and iPhone not tested. |
| 25 Dec 2026 11:49 | Kartik `be65265` merged into soham-dev | Lender Ask panel, shared language and clearing of old answers reviewed. 134 Vitest, 16 Python, typecheck, lint, build and both Chrome journeys passed without a key. Live model on `/review` and second-laptop install pending. |
