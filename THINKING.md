# Horizon: our thinking

Soham and Kartik · SPIT Product Challenge · December 2026

1. [Credit note](#1-credit-note)
2. [AI architecture](#2-ai-architecture)
3. [Who we designed for, what we left out, what we would test](#3-design-choices)

## 1. Credit note

**Would we lend Shree Ganesh Polymers ₹45 lakh? Yes, with conditions.** Prepared by Kartik from the full Tally file, for the period 1 December 2025 to 30 November 2026.

**Proposed view for the officer — conditional approval, subject to verification.** The ₹45 lakh moulding machine request appears serviceable on annual recorded cash, but the January payment would deepen a liquidity gap. Keep the case under review until the conditions below are supported. The officer owns the decision.

### Capacity and timing

| Working | Result |
|---|---:|
| Opening secured debt ₹28,00,000 less principal repaid ₹13,20,000 | ₹14,80,000 |
| Existing service, principal plus ₹2,52,426 interest | ₹15,72,426 |
| New EMI at illustrative 12% annually over 60 months | ₹1,00,100.01 |
| Cash increase ₹42,40,694.35 plus existing service | ₹58,13,120.35 |
| Existing service plus 12 new EMIs | ₹27,73,626.12 |
| Historical cash before service divided by combined payments | 2.10× |
| January close ₹85,741.82 less two new EMIs | −₹1,14,458.20 |
| November close ₹67,38,694.35 less 12 new EMIs | ₹55,37,494.23 |

The replay spends proceeds immediately and deducts one reducing-balance EMI each month-end. Existing payments are already recorded. It assumes no fees, extra sales or tax benefits. It reconstructs past timing only. Recorded bank plus cash was negative on 33 calendar closes and reached −₹13,55,433.16 on 20 January. Physical cash may not be available for a bank debit.

### Trading and collections

Net sales were ₹6,55,78,062.50. June fell 12.22% from May. July rose ₹74,547.50 from June but remained 10.82% below May. August reached ₹54,14,477. Ashoka contributed 35.43% of the June fall. Order cancellations or machine downtime cannot be inferred.

Three buyers account for 47.92% of sales. Their oldest open bills were 44, 49 and 27 days. Of ₹1,05,77,473.39 open including GST, ₹12,36,267.12 was older than 60 days, including ₹10,26,727.44 across four Sunrise bills. Terms are missing. Separately, delaying RC-0198 to 10 December cuts November cash before new EMIs to ₹62,59,794.89 without reducing sales.

### Conditions before proceeding

1. Reconcile bank statements and documented overdraft availability against the daily trough. Obtain the existing schedule, machine quotation, fees, rate and first debit date. Rerun using confirmed terms and demonstrate funds on payment dates.
2. Match subsequent receipts and agreed terms for the five older bills. Check the ₹35,12,029.28 supplier balance and payment dates separately from secured debt.
3. Resolve the ownership name discrepancy and ₹14 lakh opening ledger imbalance. Retain the 16 one-paisa voucher warnings. If liquidity or identity remains unsupported, return the case for reconsideration.

Workings are reproducible through the finance tests, sales comparison, ageing bands, cash replay and delayed-receipt scenario.

## 2. AI architecture

**The main idea: the model works out what is being asked. Code does everything else.** It checks permission, calculates, and writes the answer.

```mermaid
flowchart LR
  X[Tally XML] --> P[Python importer<br/>checks every voucher]
  P --> S[(Private case file<br/>amounts in paise)]
  S --> F[Finance functions<br/>TypeScript]
  A[(Application<br/>sharing, requests, decision)] --> G{Permission check}
  Q[Question in<br/>English, Hindi or Marathi] --> M[Gemini picks 1 of 13 actions]
  M --> G
  G -->|not shared| R[Refusal, and what to request]
  G -->|allowed| F
  F --> W[Code writes the answer<br/>figure, method, source]
  F --> UI[Owner and lender screens]
```

### Technologies

| Part | Choice | Why |
|---|---|---|
| App and server | Next.js, React, TypeScript | One app for both roles. The server filters data before a page is sent. |
| Tally import | Python `ElementTree` and `Decimal` | Exact money, no rounding from decimals. Runs once, before the app starts. |
| Model | Gemini 3.5 Flash-Lite, with Gemini 3.8 Flash and Gemini Helium as backups | Free, reads all three languages, and answered in about 0.7 seconds. Helium took 8 to 24 seconds in our tests. |
| Checking | Zod | Rejects any action, month, rate or bill number that is not in the allowed form. |
| Languages | next-intl | The same sentence exists in all three languages, with the figures filled in by code. |

### How the data is stored

The importer turns the Tally file into customers, bills, receipts, monthly sales, monthly cash and loan entries. Each receipt is linked to its bill, and each record keeps its Tally voucher number. Amounts are whole paise. We considered a knowledge graph and a vector database. This case has 761 vouchers and known questions, so linked records and tested functions are simpler and easier to check.

### How a question is answered

1. The server reads the role from a signed cookie, never from the question.
2. Gemini receives the question, the screen name and up to four earlier questions. It receives no figures, no customer names from our records and no Tally data.
3. It must choose one of 13 actions, such as "whom to call" or "effect of the loan on cash".
4. Code checks what that person may see. If something is not shared, the answer says so and names the smallest category to request.
5. Code calculates with the same functions the screens use, then writes the answer with its figure, method, limits and source.

If Gemini is slow or unavailable, word matching chooses the action, and the answer says that AI was not used.

### What we changed after testing

- **We considered** giving the model the data and letting it answer. We rejected this, because it could invent a figure or reveal something hidden.
- **We first built** a version where the model reworded answers our code had calculated, and code compared the numbers. In a live test it said Sunrise owes ₹10.27 lakh "in total". That is only the part older than 60 days. The full amount is ₹21.07 lakh. The number was real, so the check passed.
- **We then tried** letting it write one opening sentence without figures. One of those contradicted the answer below it.
- **We chose** to let the model write nothing. Answers sound less like conversation, but each figure keeps its correct meaning.

### Correct numbers

- The importer reconciles all 761 vouchers and keeps 16 differences of one paisa as visible warnings.
- We calculated the money customers owe in two separate ways, from bills and from customer accounts. Both give ₹1,05,77,473.39.
- Automated tests compare the calculations with figures worked out separately from the file.
- We asked the live model 32 questions, covering the eight questions in the brief in three languages plus rewordings, blocked requests and unclear questions. It answered 31 and chose correctly each time. One request failed because a backup model refused a setting, and word matching answered it. We have since fixed that setting.

### Keeping hidden data hidden

- Nothing is shared at the start. The owner chooses among six categories.
- One server function builds the lender's view. The owner's preview, the lender's page and Ask Horizon all use it, so they cannot disagree.
- Hidden records never reach the lender's browser or the model.
- A guess about a customer gets the same reply whether the name is real or invented.
- Permission is read again after the model replies, so a withdrawal in between takes effect.

## 3. Design choices

### Who we designed for

**Mr. Kulkarni** reads Hindi or Marathi more easily than finance terms, and uses a phone. His first screen starts with one job, which is to review four Sunrise bills. Amounts appear in lakh first, with the exact figure below.

**Ms. Iyer** has about 20 minutes. Her page shows the loan, what is missing, sales, buyers, repayment and evidence in the order she would check them.

### Choices we made

| Question | What we considered | What we chose, and why |
|---|---|---|
| Whom should he call first? | The largest balance, which is Ashoka | The most money older than 60 days, which is Sunrise. Ashoka owes more, but its bills are newer. |
| Can he afford the loan? | One yearly ratio | The ratio and the weakest month together. Yearly cash covers payments 2.10 times, yet January falls below zero. |
| Are customers late? | Calling old bills overdue | Showing only the age of each bill. The file has no agreed due dates. |
| Why did sales fall in June? | Offering a likely cause | Showing the size of the fall and which customers bought less. The file cannot show the cause. |
| How does he share? | One switch for everything | Six categories, a preview, and a plain sentence on what each one says about him. |
| If he refuses a request, what does he see later? | The officer's full reasoning | Only the reason written for him. The officer's note about the refusal stays private to her. |

Our first owner dashboard was a plain list. We compared it with our plan, found it too thin, and rebuilt it around the first action, four key amounts and charts.

### What we left out

- **Comparing several lenders or businesses.** The challenge is about one loan.
- **A live Tally connection.** A checked file shows the same idea with less risk.
- **An automatic score or decision.** A person decides, and the app shows the evidence.
- **Sending reminders.** The owner can copy a reminder, then decide whether to send it.
- **A database and real login.** The brief does not require them, so we spent the time on the case itself. The prototype saves its one application in a private file, and each person picks a role without a password. These come first in our next update, before any real business could use it.

### What we would test next

- **With an owner:** ask him to say what the lender will see before he confirms, then compare that with the preview. Ask him to explain the January warning in his own words.
- **With a credit officer:** time a full review. Check that she finds the weakest month unaided and does not read the cash replay as a forecast.
- **With Hindi and Marathi speakers:** check that "not shared", "not in this file" and "zero" are clearly different.
