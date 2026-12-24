# Horizon | Work split for Soham and Kartik

**Stage 2.** First read [the full product plan](PROJECT-PLAN.md) and compare your initial reviews. Use this document for the assignments and interfaces. If the current task is to review the handoff, explain the proposed first checkpoint and wait. Section 8 contains separate prompts to use when you want implementation to start.

**SPIT · 24–25 December 2026 · All times IST**\
**Target submission 4 PM on 25 December. Official deadline 5 PM.**

Kartik, please take the financial calculations and lender experience. I’ll build the application, owner experience and AI integration. Let’s first compare one paid invoice and the total customers still owe. Once those match, we can build in parallel without duplicating calculations.

This guide contains the working assignment and proposed file paths. Use it with the full plan, AGENTS.md and TEAM.md. It does not certify either person’s completed work. The challenge brief controls the submission rules.

## 1. The demo we are building

Shree Ganesh Polymers wants ₹45 lakh for a moulding machine. Use only the supplied fictional Tally XML. Make the following journey work in **English, Hindi and Marathi**.

1. Mr. Kulkarni opens his phone and sees whom to call first. He opens the supporting invoices and asks why June and July sales were lower.
2. He tries a loan term and rate. Show the monthly payment, the tightest month and what would have happened to the recorded cash balance. Label assumptions.
3. He applies, previews the lender’s view, shares summaries and withholds names. Both parties can follow the application timeline.
4. Ms. Iyer reviews sales stability, repayment capacity, buyer concentration and invoice ages. Her assistant can explain permitted facts. It cannot disclose unshared names.
5. She requests customer detail with a reason. The owner can allow or decline. After approval she can see the permitted detail. Revocation removes access to it.
6. The lender records yes, no or yes with conditions. The owner sees the outcome, reasons shared with him, conditions and next steps.

**Scope boundary.** One business, one lender and one application. Exclude multiple business accounts, comparison of lender offers, multi-company import, a financial knowledge graph, MCP and live Tally integration. Reading the supplied XML, checking it and linking bills to receipts remain in scope.

## 2. Start separately, meet quickly

Use Codex Desktop on your own laptops. Read the challenge PDF, JD and XML in `provided/`. If your initial review is done, reuse it. Compare the two reviews before locking shared interfaces.

| | Soham | Kartik |
|---|---|---|
| Working branch | `soham-dev` | `Kartik-dev` |
| Own progress note | `team/soham.md` | `team/teammate.md` |
| First independent check | Match each sales bill to its receipt allocations. | Add opening balances and posted movements for customer ledgers. |
| First implementation | Publish shared data types and a minimal owner screen that can display one result. | Produce the XML parser, one real matched receipt and a monthly sales summary. |
| Share back | Field names, units, sample response, locale loading and commands to run the app. | Exact amounts, source IDs, assumptions, validation warnings and command to regenerate data. |

**First meeting, within 45 minutes.** Both methods should produce ₹1,05,77,473.39 open including GST at 30 November 2026. Run one real record through the interface. If totals disagree, check signs, taxes, cutoff and duplicate allocations. Keep building unrelated components while the discrepancy is investigated.

## 3. Who owns each part

| Area | Soham · application and AI | Kartik · data and lender |
|---|---|---|
| Foundation | Next.js, TypeScript, Tailwind, shared UI, dependencies, schema, API types and setup instructions. | Python XML reader, Decimal arithmetic, source mapping and validation report. |
| Owner | Mobile home, call priority list, invoice details, sales explanation, loan controls and status timeline. | Provide ranked customers, open bills, monthly comparisons, buyer contributions, EMI and cash replay. |
| Lender | Authorised case API, request and decision endpoints, owner response and disclosure preview. | Build the review page, risk summaries, charts, request form, credit decision form and conditions. |
| AI | Integrate a real model, validate tool requests, enforce access, manage conversation state and render evidence. | Supply calculation functions and verified answers for four owner and four lender questions. Test misleading questions. |
| Languages | Language switch, saved preference, owner flow, shared labels, assistant prompts and errors. | Lender flow, financial glossary, warnings, chart labels, decision wording and financial explanations. |
| Testing | Access rules, API, role transitions, mobile layout and integrated tests. | Financial reconciliation, permission challenges, language review and clean setup on the second laptop. |
| Delivery | Integrate reviewed changes, deploy or prepare a reproducible run, README, architecture diagram and final package. | Credit note, product rationale, test results and lender segment of recording. |

**Both** own translations for everything they ship, including empty states, consent, validation errors and AI replies. Switching languages must preserve the application state, selected terms and amounts. Check all three languages on both roles. Keep customer names and original voucher IDs unchanged.

### File ownership

| Only Soham edits | Only Kartik edits |
|---|---|
| `package.json`, lockfile, project configuration, `prisma/`, `app/layout.tsx` | `scripts/`, Python dependency file, `lib/finance/` |
| `app/owner/`, `app/api/`, `components/shared/`, `lib/contracts/`, `lib/ai/`, `lib/access/` | `app/review/`, `components/review/`, financial test fixtures and `tests/finance/` |
| `messages/{en,hi,mr}/common.json` and `owner.json` | `messages/{en,hi,mr}/review.json` and `finance.json` |
| `README.md`, `.env.example`, `THINKING.md`, `docs/architecture.md`, shared plans | `docs/credit-note.md`, `docs/product-rationale.md`, `docs/test-results.md` |

Ask the owner to change a shared file. Kartik lists new JavaScript dependencies in his handoff and Soham installs them. Agree before moving ownership. Each person edits only their own progress note.

## 4. How the two halves connect

**Use a small shared data contract.** This means agreeing on exactly which values travel between the parser, server and screens. The paths and names below are proposed for the first integration.

- Kartik’s Python script reads `provided/shree_ganesh_polymers_tally.xml` and generates a server-only snapshot at `data/generated/case.json`. Include period, monthly sales, buyers, invoices, matched receipts, monthly cash and debt entries, warnings and original voucher references. Never put the complete snapshot in public web assets.
- Soham defines and validates the structure in `lib/contracts/`. Use integer paise for money, calendar dates in YYYY-MM-DD, month keys in YYYY-MM, and basis points for rates. For example 1,200 basis points means 12%. Keep zero, missing and withheld distinct.
- Kartik implements the shared calculations in `lib/finance/`. Export routines for collections, sales changes, top-three share, historical repayment replay and evidence lookup. Soham imports them on the server. Both screens and AI use the same calculations.
- Every returned figure needs a metric ID, unit, reporting date or period, method and permitted evidence. A summary may explain its calculation without exposing hidden voucher IDs.

**One real example to test together.** Invoice SGP/2512/0001 was issued on 6 December 2025. Receipt RC-0001 settled it on 14 January 2026. The amount paid was ₹4,67,110.67, so the remaining balance is zero. It belongs in December sales and January cash receipts. Use this example for the first interface test, behind the correct permission.

```json
{
  "invoiceId": "SGP/2512/0001",
  "issuedOn": "2025-12-06",
  "grossPaise": 46711067,
  "receiptId": "RC-0001",
  "paidOn": "2026-01-14",
  "paidPaise": 46711067,
  "outstandingPaise": 0
}
```

### API and status rules

| Proposed route | Caller and expected result |
|---|---|
| GET /api/case | Return only permitted facts for the current role, scope revision and reporting date. |
| POST /api/loan/replay | Calculate payment, monthly balances and weakest month for the supplied terms. |
| POST /api/application | Owner submits the case. Return application ID and first timeline event. |
| POST /api/sharing | Owner previews or confirms selected categories. Preview leaves permissions unchanged. |
| POST /api/requests | Lender requests a missing category with a reason. Avoid duplicate pending requests. |
| PATCH /api/requests/{id} | Owner allows or declines. Declining leaves existing permissions intact. |
| POST /api/decision | Lender saves an outcome, reason and any conditions against the current scope. |
| GET /api/application | Each role gets its permitted history, outstanding action and decision. |
| POST /api/ask | Authorise the requested calculation before retrieval. Return supported answers and safe sources. |

**Timeline** — Draft → Submitted → Under review → Information requested → Owner responded → Under review → Approved, Conditional or Declined. Allow direct decisions from review. Declining a sharing request does not decline the loan. Save the time, actor and visible reason for each transition.

**Sharing** — Start with nothing shared. Distinguish monthly sales, buyer concentration, invoice ageing, named customer detail, debt and cash, and individual invoice evidence. Require customer detail before invoice evidence. Never send hidden information to the browser or AI. On revocation clear stale responses, recheck links and flag affected drafts for review.

## 5. Work in parallel without losing changes

1. Use the same GitHub repository and starting history. If the project is new, Soham prepares one reviewed base on `main`. Kartik clones that repository. Each person uses their own branch. If GitHub is unavailable, continue the independent calculations and design work locally. Do not create two unrelated histories.
2. At the start, before editing and before handing off, run the checks below in your own clone. Verify the correct remote and branch first. Fetch updates the local view of pushed work without merging it.
3. Publish small, useful checkpoints when authorised. Include the progress note with the implementation. Stage only your intended files, review the staged diff, commit, then push your branch. Record the latest other-side commit checked, your changes, checks, blockers and next request.
4. Open a pull request into `main` for each working checkpoint. Review the shared contract first. Integrate the parser and one real case next, then the full flow. After a reviewed merge, bring the agreed main changes into each working branch deliberately and rerun tests. Fetching alone does not update your working files.
5. If a shared interface changes, notify the other person in the handoff, update the sample and preserve the old fields until both sides have switched. Never reset, force-push or overwrite someone else’s edits to resolve a conflict.

**Both run these checks when Git is configured**

```sh
git status -sb
git remote
git fetch origin
git branch -avv
```

**Soham checks Kartik**

```sh
git log -1 --oneline origin/Kartik-dev
git show origin/Kartik-dev:team/teammate.md
git diff --stat origin/main...origin/Kartik-dev
```

**Kartik checks Soham**

```sh
git log -1 --oneline origin/soham-dev
git show origin/soham-dev:team/soham.md
git diff --stat origin/main...origin/soham-dev
```

Inspect relevant changes without `--stat`. If a fetch fails or a branch is missing, report what remains unverified. A GitHub branch cannot show private AI chats or unpublished changes.

## 6. Time limits and extras

| Target, IST | Soham | Kartik | Check together |
|---|---|---|---|
| First 45 minutes | Shared types, language routing and owner page shell | Reconcile totals and produce one matched invoice | Show a real record on screen. |
| Dec 24 by 9 PM | Owner screens, tracking and case API | Importer, buyer and sales metrics, loan replay | Values agree and source details open. |
| By midnight | Consent, AI and status transitions | Lender review, requests, decision and financial tools | Run submit → request → respond → decide. |
| Dec 25 by 10:30 AM | Fix owner, AI and language defects | Check lender translations and finance. Draft credit note | Switch languages. Test refusal, grant and revoke. |
| By noon | Resolve blockers, then one small extra | Resolve blockers, then one small extra | Freeze scope. Record limitations. |
| Noon–2 PM | Deployment, README and architecture | Clean run, credit note and usability checks | Test the same release on both laptops. |
| 2–4 PM | Record owner and AI segments. Assemble submission | Record lender segment. Check files and links | Both speak. Leave the final hour for problems. |

The schedule is a stretch target. Protect the end-to-end case, working AI, tracking, three languages, permissions and submission time. If the model fails, clearly label any guided fallback. If storage is temporary, explain the reset and avoid claiming cross-device persistence.

| Priority after essentials | Soham | Kartik |
|---|---|---|
| High | PostgreSQL through Supabase and Prisma, authentication, in-app alerts, consent history, installable PWA and automated build checks | Data quality dashboard, profit and working capital estimates, receipt-delay stress test and financial regression tests |
| Optional | Payment reminder text, offline fallback, visual polish and browser push | Printable credit report and upload validation for the supplied XML |

Test each extra with a successful action and one failure. Financial accuracy, permissions and data integrity still need full checks. The PWA should open the appropriate signed-in view and avoid caching financial information offline.

## 7. Release checklist

- [ ] Reconcile 761 vouchers, 264 sales, 230 receipts, 96 purchases and 171 payments. Verify net sales of ₹6,55,78,062.50, 34 open bills and ₹14.80 lakh outstanding principal. Preserve and flag 16 one-paisa posting differences.
- [ ] Explain why Sunrise has ₹10,26,727.44 older than 60 days even though Ashoka owes the most overall. Use invoice ages because due dates are absent. Top-three sales share is 47.92%.
- [ ] Explain the May–June change and August recovery. Do not invent an operational cause. Test 12% for 60 months as an illustration. EMI is ₹1,00,100.01 and January replay closes at −₹1,14,458.20. Keep the assumptions visible.
- [ ] Verify all eight user questions, source links and access restrictions in English, Hindi and Marathi. Confirm the final outcome reaches the owner. Check phone and desktop layouts.
- [ ] Kartik drafts one page on the credit decision with workings, largest risk and evidence needed. Soham drafts one page on AI architecture with diagram, technologies, accuracy and permissions. Combine into THINKING.md or a PDF with the short product rationale and next user tests.
- [ ] Test the public GitHub repository, README setup, .env.example, prototype and three-minute recording with both voices. Keep secrets and personal files outside the public repository.
- [ ] Both provide redacted exports of all challenge-related AI chats, including planning, separate PDF CVs, accurate contributions, one prior joint project and CFA evidence if applicable. Verify access before submission to aromanan@umich.edu.

## 8. Implementation prompts for the two Codex Desktop chats

Use these after comparing the first reviews. They request implementation of the first checkpoint. They do not authorise publication.

**Soham**

> I’m Soham. Read WORK-SPLIT.md, AGENTS.md, TEAM.md and both handoffs. Check Kartik’s pushed changes first if available. Start my first checkpoint now. Own the shared types, minimal Next.js shell, three-language routing and a way to display the matched invoice from section 4. Coordinate with Kartik through that example. Keep the full dataset server-side. Test my changes and update only my handoff. Tell me exactly what Kartik needs, what passed and what is still local.

**Kartik**

> I’m Kartik. Read WORK-SPLIT.md, AGENTS.md, TEAM.md and both handoffs. Check Soham’s pushed changes first if available. Start my first checkpoint now. Parse the supplied Tally XML, reconcile the total from customer ledgers, and generate the section 4 invoice example from actual records plus a monthly sales summary. Keep working on the parser if the shared types are pending. Test the figures, document discrepancies and update only my handoff. Tell me exactly what Soham can integrate and what is still local.
