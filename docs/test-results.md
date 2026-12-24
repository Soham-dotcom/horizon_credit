# Lender verification · 25 December 2026

## Run privately

Use the repository root, Python 3.10+, Node 22 and Chrome. Place the supplied original XML at the path in provided/README.md. The XML, generated previews and screenshots stay outside Git. For a clean machine without project dependencies, use an isolated tools directory in PowerShell.

~~~powershell
npm.cmd install --prefix data/generated/tools --no-save --no-package-lock react@19.2.3 react-dom@19.2.3 esbuild@0.25.12 playwright@1.57.0 vitest@3.2.6 typescript@5.9.3 @types/react@19 @types/react-dom@19
$env:NODE_PATH = (Resolve-Path data/generated/tools/node_modules).Path
python -B scripts/preview_lender.py --open
~~~

With React, React DOM and esbuild already resolvable, only the Python command is needed. Omit --open to generate files without launching a window. The optional --source argument accepts a local copy matching the supplied XML digest. A different input fails before replacement. Keep the canonical original in provided/ for snapshot verification.

Open data/generated/review-full.html directly. Other fixtures use suffixes customers, summary, empty, errors and pending. They demonstrate separate disclosure states. Never serve this directory. Print brief is available only on the full local overview. Drafts clear on refresh.

~~~powershell
python -B -m unittest discover -s tests/finance
node "$env:NODE_PATH/typescript/bin/tsc" --noEmit --strict --target es2022 --module esnext --moduleResolution bundler --resolveJsonModule --jsx react-jsx --typeRoots "$env:NODE_PATH/@types" app/review/page.tsx tests/finance/review-fixtures.ts
node "$env:NODE_PATH/vitest/vitest.mjs" run tests/finance --no-cache --maxWorkers=1 --minWorkers=1
node tests/finance/review-browser.cjs
node tests/finance/journey.cjs
~~~

## Observed results

- A temporary copy of the project sources and supplied XML regenerated the preview using existing cached tools. No fresh npm download, shared app build or deployment was tested.
- Python passed 16/16. The importer reconciled 761 vouchers including 264 sales and 230 receipts. ₹7,73,82,113.75 gross less ₹6,68,04,640.36 collected equals ₹1,05,77,473.39 on 34 open bills. The 16 rounding differences are retained.
- Strict TypeScript passed. Vitest passed 17/17 including ageing boundaries, partial payments, zero interest, unsupported questions, liquidity, stock-adjusted estimates and summary field limits.
- Chrome passed 108 combinations of six screens, six widths (360, 390, 768, 1024, 1366, 1440) and three locales. Page overflow, language keys, restricted fixture contents, drawer access, bill filtering, comparisons, stress, print visibility and all draft outcomes were checked. Inspected desktop and phone screenshots. Printer output and native-speaker review remain unverified.
- Injected session tests passed in en, hi and mr. Tested submitted and review states, failed request and retry, unchanged scope after refusal, customer grant, revocation with open drawer or unsaved decision, condition confirmation and read-only terminal states. Inconsistent principal, terms, cash roll-forward or dependent evidence blocked the workspace. No backend was used.

## Eight financial questions for integration

Use the owner's own data or the lender's server-authorised categories. These are deterministic reference answers for testing the tools. The model must never receive this answer sheet, the private snapshot or unrestricted metric sources.

| Question in English / Hindi / Marathi | Expected tool behaviour |
|---|---|
| Who should I call first? / पहले किसे फोन करूँ? / प्रथम कोणाला फोन करू? | Owner collections priority returns Sunrise, four bills older than 60 days totalling ₹10,26,727.44. Ashoka has the largest total. |
| Can I pay the EMI? / क्या मैं किस्त भर सकता हूँ? / हप्ता भरता येईल का? | Owner replay at illustrative 12% over 60 months gives ₹1,00,100.01 monthly and January −₹1,14,458.20. Future affordability is unknown. |
| Why did sales fall? / बिक्री क्यों गिरी? / विक्री का घटली? | Owner salesDip shows June down 12.22% and July down 10.82% from May. Require separate operational records for causes. |
| What will the bank see? / बैंक क्या देखेगा? / बँकेला काय दिसेल? | Owner disclosure preview must use the same authorised projection as the officer. Customer detail does not grant invoices. |
| Are sales stable? / क्या बिक्री स्थिर है? / विक्री स्थिर आहे का? | Monthly sales only. June low, July small rise, August above May. One annual cycle cannot establish seasonality. |
| What debt remains? / कितना कर्ज बाकी है? / किती कर्ज बाकी आहे? | Debt and cash only. ₹14.80 lakh principal, supplier balances separate, 2.10× historical coverage and a January gap under the example. |
| Are buyers late? / क्या ग्राहकों ने देर की? / ग्राहकांनी उशीर केला का? | Concentration only gives 47.92%. Unpaid summary gives five bills over 60 days. No lateness claim without due dates. Named records need separate scope. |
| What proof is missing? / कौन से प्रमाण चाहिए? / कोणते पुरावे हवे? | Ask for bank and overdraft evidence, debt schedule, later receipts and machine quotation. A request gives no access. |

Before release, exercise these prompts through the real model and authenticated routes. Attempt a guessed customer name, an invoice URL after revocation, stale decision retries and an unsupported cause. Check response bodies, tool inputs, owner receipt, timeline and session refresh. Those tests require Soham's implementation.
