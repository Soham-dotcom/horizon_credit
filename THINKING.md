# Horizon: our thinking

Soham and Kartik · SPIT Product Challenge · December 2026

1. [Credit note](#1-credit-note)
2. [AI architecture](#2-ai-architecture)
3. [Who we designed for, what we left out, what we would test](#3-design-choices)

## 1. Credit note

**Would we lend Shree Ganesh Polymers ₹45 lakh? Yes, with conditions.**

The business makes enough cash in a year to pay for this loan. The problem is one month. In January it has very little cash left, and two new payments would push it below zero. So we would lend only after the owner shows how January will be covered.

Prepared by Kartik from the Tally file, for 1 December 2025 to 30 November 2026.

### The numbers

| What we checked | How we got it | Result |
|---|---|---:|
| Loan still unpaid on 30 November | ₹28,00,000 at the start − ₹13,20,000 repaid | ₹14,80,000 |
| Loan payments made this year | ₹13,20,000 + ₹2,52,426 interest | ₹15,72,426 |
| New monthly payment | ₹45 lakh at 12% a year for 60 months | ₹1,00,100.01 |
| Cash before any loan payment | ₹42,40,694.35 cash increase + ₹15,72,426 | ₹58,13,120.35 |
| Old and new payments for a year | ₹15,72,426 + 12 new payments | ₹27,73,626.12 |
| **How well the year is covered** | ₹58,13,120.35 ÷ ₹27,73,626.12 | **2.10 times** |
| **Cash at the end of January** | ₹85,741.82 − 2 new payments | **−₹1,14,458.20** |
| Cash at the end of November | ₹67,38,694.35 − 12 new payments | ₹55,37,494.23 |

The 12% and 60 months are our assumption, because the brief gives no terms. We replayed the past year with one extra payment at each month-end. January is the only month that closes below zero. This is a test on past cash, not a forecast. It leaves out fees, tax benefits and any extra sales from the new machine.

### What the file tells us

- **Sales:** ₹6,55,78,062.50 for the year, without GST. June was 12.22% below May. July was still 10.82% below May, and August recovered to ₹54,14,477. Ashoka buying less explains 35.43% of the June fall. The file does not say why.
- **Money to collect:** customers owe ₹1,05,77,473.39 with GST. Of this, ₹12,36,267.12 is older than 60 days, and four Sunrise bills make up ₹10,26,727.44 of that.
- **Top three customers:** Ashoka, Deccan and Meridian bring 47.92% of sales. They usually pay in 36 to 45 days, and none has an open bill older than 49 days. We say "old" and not "late", because the file has no agreed due dates.

### The biggest risk

**Having no cash on the day a payment is due.** Bank and cash together ended below zero on 33 days this year. The lowest was −₹13,55,433.16 on 20 January. A good yearly total hides this.

### What we would ask for before deciding

1. Bank statements and the overdraft limit, to see how he got through January.
2. The current loan schedule, the machine quotation, and the final rate, fees and first payment date. We would then run the numbers again.
3. Payments received after November and the agreed terms for the five bills older than 60 days.
4. Payment dates for the ₹35,12,029.28 he owes suppliers.
5. An explanation of two things in the file. The capital account is in the name of Rajesh Mehta, not Mr. Kulkarni, and the opening balances do not match by ₹14 lakh.

If the January gap or the ownership question stays open, we would not go ahead on these terms. The final decision belongs to the credit officer.

## 2. AI architecture

**Our main idea: the AI understands the question, and our code gives the answer.** A wrong number is worse than a plain sentence, so the AI never writes one.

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

| Part | What we use | Why |
|---|---|---|
| App and server | Next.js, React, TypeScript | One app for both sides. The server removes hidden data before sending a page. |
| Tally import | Python `ElementTree`, `Decimal` | Exact money, with no decimal errors |
| Model | Gemini 3.5 Flash-Lite, with two Gemini backups | Free, understands all three languages, about 0.7 seconds in our tests |
| Checks and languages | Zod, next-intl | Rejects anything the AI should not return. Same answer in every language. |

**Data model.** We store linked records: customers, bills, receipts, monthly sales, monthly cash and loan payments. Each receipt points to its bill, and each record keeps its Tally voucher number. We considered a knowledge graph and a vector database. With 761 vouchers and known questions, simple linked records are easier to check.

**Answering a question.** The server reads the role from a signed cookie. Gemini gets the question, the screen name and up to four earlier questions, but no figures or Tally data. It picks one of 13 actions, such as "whom to call first". Then code checks permission, calculates, and writes the answer with its method and source. If Gemini is down, simple word matching picks the action, and the answer says AI was not used.

**What went wrong first.** Our first version let the AI reword answers that our code had calculated. In a live test it said Sunrise owes ₹10.27 lakh "in total". That is only the part older than 60 days, and the full amount is ₹21.07 lakh. The number was real, so our check passed it. We then let it write only an opening line, and one of those contradicted the answer below it. So we stopped the AI from writing at all. Answers sound less like a chat, but they stay correct.

**Correct numbers.** The importer checks all 761 vouchers. We calculated what customers owe in two ways, from bills and from customer accounts, and both match. Automated tests compare the results with figures worked out separately. We also asked the live AI 32 questions in three languages. It answered 31 and picked the right action each time. The other one failed on a backup model's setting, which we fixed, and word matching answered it.

**Keeping private data private.** Nothing is shared at the start. One server function builds the lender's view, and the preview, the lender's page and the AI panel all use it. Hidden records never reach the lender's browser or the AI. If the lender guesses a customer's name, the reply is the same whether the name is real or not. Permission is checked again after the AI replies, in case the owner has just withdrawn it.

## 3. Design choices

### Who we designed for

**Mr. Kulkarni** is not an accountant and is more comfortable in Hindi or Marathi. So we made all three languages a must from the start, and built his side for a phone. His home screen starts with one job: review four old Sunrise bills.

**Ms. Iyer** has about 20 minutes. Her page puts the loan, the missing information, sales, customers, repayment and proof in the order she would check them.

### What we considered and chose

| Question | What we considered | What we chose, and why |
|---|---|---|
| Whom should he call first? | Ashoka, who owes the most | Sunrise, who has the most money stuck for over 60 days. Ashoka's bills are newer. |
| Can he afford the loan? | One yearly number | The yearly number and the weakest month together. The year looks fine, but January does not. |
| Why did sales drop? | Guessing a reason | Showing how much, and who bought less. The file cannot tell us why. |
| How does he share? | One on/off switch | Six categories, with a preview of what the lender will see. |
| If he refuses a request? | Showing him all the lender's notes | He sees the decision, the reason and the next step. Her note about the refusal stays private. |

Our first owner dashboard was too simple. It was a plain list and did not match what we had planned, so we rebuilt it around the first job, four key amounts and charts.

### What we left out, and why

- **Many businesses or lenders:** the challenge is about one loan, so we did that one properly.
- **Live Tally connection and a knowledge graph:** we planned both early on, then dropped them. A checked file is enough for this case.
- **An automatic yes or no:** a person should decide. We show the proof.
- **Sending reminders:** he can copy a reminder, but he decides whether to send it.
- **Database and real login:** the brief does not need them, so we used the time on the case. Today, anyone can pick a role without a password. We would add these first before a real business uses Horizon.

### What we would test next

- **With an owner:** before he shares, can he tell us what the lender will see? Can he explain the January warning in his own words?
- **With a credit officer:** can she finish in 20 minutes and find the weak month herself? Does she understand that our cash test is not a forecast?
- **With Hindi and Marathi speakers:** are "not shared", "not in this file" and "zero" clearly different?
