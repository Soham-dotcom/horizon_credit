# Horizon · Designing for a twenty-minute review

The officer needs to see how annual performance and payment timing can point in different directions. The overview places the weakest simulated close beside annual coverage and shows the evidence still required. The officer can inspect the calculation before opening a decision. No model or score selects an outcome.

## Why the workspace is organised this way

- Start with the company, purpose, amount, period, terms and shared categories. Keep actions available beside the evidence on desktop and at the bottom on phones.
- Compare June and July to the same May baseline. Show month-on-month movement separately. Net sales exclude GST. Gross invoice collections answer a different question.
- Show older unpaid balances next to the largest customers. Collection priority follows the amount older than 60 days, then the oldest bill. Without terms, age alone cannot establish default.
- Keep the cash replay separate from the receipt-delay test. One adds monthly instalments. The other moves a real receipt while holding sales fixed. Rate edits do not change submitted terms.
- When information is withheld, show a request path. A missing record, invalid data and a measured zero have different meanings. Retire drawers and drafts when the application revision changes. Server checks must happen before sending a response.
- Keep the static exercise note and full preview outside the live application. Profit estimates remain private because the agreed lender categories do not authorise inventory and expense details. No live Tally connection, multiple borrowers, competing offers or automatic decisions.

## Lender demo script · Kartik · 72 seconds

Start around 01:30 in the joint recording. Use a summary-only application already under review. Coordinate the grant with Soham before recording. Use only information visible on screen.

| Time | Screen action | Spoken line |
|---|---|---|
| 00–09 | Overview → cash coverage | “Ms. Iyer has twenty minutes to review a ₹45 lakh machine loan. Annual cash covers combined payments 2.10 times. Can the business pay on time?” |
| 09–21 | Repayment → point to January and the zero line | “At an illustrative twelve percent over sixty months, each EMI is about one lakh. Two payments turn January’s ₹85,742 into a ₹1.14 lakh shortfall.” |
| 21–30 | Revenue → June, July and August | “June sales fell 12.22 percent from May. July improved slightly and August recovered. We cannot establish the cause from invoices.” |
| 30–42 | Buyers → request customer details. Enter the reason below. | “Three buyers account for almost half of sales. Their names are withheld. I’ll ask only for customer details to check whether the same buyers drive older dues.” |
| 42–51 | Soham grants customer details only. Refresh and sort by oldest open bill. | “Now I can see the customers. The oldest open bills are outside the top three. Individual invoices are still withheld.” |
| 51–61 | Evidence → data quality | “Five bills are older than sixty days. Without agreed due dates I cannot call them late. I also need bank statements and the overdraft limit.” |
| 61–72 | Review decision → conditional approval → review. Hand back to Soham. | “I’ll require verification of cash availability, debt payments and collections. The owner gets a clear next step. The officer makes the decision.” |

**Form copy for the fictional demonstration**

- Request reason — Compare major buyers with older open balances. Customer totals and payment intervals are sufficient.
- Owner-visible reason — Annual cash coverage is positive, but the January replay goes below zero. Available funds on payment dates remain unverified.
- Conditions — Verify bank and overdraft capacity, check the existing repayment schedule, and reconcile later receipts on older bills before proceeding.
- Next action — Provide bank statements, overdraft confirmation, the loan schedule and evidence of subsequent collections to the credit officer.
- Refusal branch — If the owner declines customer details, skip the named view. Explain “The aggregate ageing still supports asking about older receipts. I cannot assess individual buyer exposure, so I require independent collection evidence before proceeding.” Never present a refusal as evidence of poor credit.
- Pending branch — Leave the application under review until each request has a response. Do not simulate delivery by clicking through a disabled decision.

**Rehearsal without authenticated APIs.** Announce “These are separate local previews. No request or decision is sent.” Use review-summary.html and review-customers.html in separate tabs. Say “In the customer-only example” instead of claiming an actual grant. End on Review draft. Reserve owner receipt and the AI refusal demonstration for the integrated build. Use review-full.html only for a separately labelled invoice drill-down.

## Next user checks

Ask a credit officer to explain the 2.10× figure and find the month that goes negative without prompting. Measure time and whether they mistake a replay for a forecast. Ask an owner to predict what customer-only access reveals before confirming. Have Hindi and Marathi speakers explain the distinction between withheld, unavailable and zero, then review a conditional decision. Record misunderstandings and retest revised labels. These are proposed studies.
