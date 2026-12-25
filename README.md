# Horizon

**[Open the live demo](https://horizon-credit-spit.onrender.com/)** · [Try the owner and lender workflow](#try-the-story) · [Credit note and AI architecture](THINKING.md)

Horizon connects a factory owner who needs a loan with the credit officer who decides on it. This prototype covers one made-up case: Shree Ganesh Polymers, a plastic parts factory in Chakan, wants ₹45 lakh for a moulding machine.

- **Mr. Kulkarni, the owner,** sees whom to call first, what a new monthly payment would do to his cash, and exactly what the lender would see. His side is built for a phone.
- **Ms. Iyer, the credit officer,** sees only what he shared, can ask for more, and records a decision.
- **Ask Horizon** answers both of them in English, Hindi or Marathi, from the same calculations the screens use.

## Public demo

[Preview the lender dashboard](https://horizon-credit-spit.onrender.com/review) without signing in. A fresh demo illustrates four summaries using the supplied fictional Tally case and example terms. Saved drafts hide the summaries until submission. After submission the preview shows only permitted summaries. It never shows customer names or invoices and cannot send requests or record decisions.

For the Shree Ganesh Polymers challenge, open the demo in two separate browser sessions, one normal and one private. Choose the owner in one and the lender in the other. The lender's preview switches to the permitted application after the owner submits. Use Refresh to check immediately.

- **Shared demo.** Everyone uses one application. Use fictional information only. Resetting clears progress for both roles and anyone else using the demo.
- **Ask Horizon.** The public demo uses labelled keyword matching to select a calculation. The same financial engine supplies the figures with or without Gemini. [Enable Gemini locally](#turn-on-the-live-ai-optional) to try model-based question routing.
- **Hosting.** The free Render service may take a minute to wake up. Its saved progress can disappear after sleep, restart or redeployment. [Render free service limits](https://render.com/docs/free)

## Run locally

You need Node.js 22, Python 3.10 or newer, and the Tally file that came with the challenge.

1. Clone the repository and copy `shree_ganesh_polymers_tally.xml` into the `provided` folder. The file is not in the repository.
2. Run these commands from the project folder:

```sh
npm ci
npm run data
npm run build
npm start
```

3. Open http://localhost:3000.

`npm run data` reads the Tally file, checks it and writes the private figures to `data/generated/case.json`. It uses only Python's standard library. If your computer has `python3` but not `python`, run `python3 -B scripts/import_tally.py` instead.

### Turn on the live AI (optional)

Copy `.env.example` to `.env.local` and add a free key from [Google AI Studio](https://aistudio.google.com/apikey) as `GEMINI_API_KEY`. Then restart the app. Without a key, Ask Horizon matches words in the question to choose an answer and says so under each one. The figures are the same either way.

## Try the story

The two roles need separate sessions. Open the owner in one browser and the lender in another browser or a private window.

1. **Owner:** choose Mr. Kulkarni. Open the four Sunrise bills from Home, then try a different rate under Machine loan.
2. **Owner:** in Share, tick the four suggested summaries, preview the lender's view and confirm. Then submit under Application.
3. **Lender:** choose Ms. Iyer and start the review. Customer names are not shown.
4. **Lender:** request customer details and give a reason.
5. **Owner:** allow or decline the request under Application.
6. **Lender:** continue the review and record a decision. The owner sees the outcome, the reason and the next step.

To start over, choose **Start the demo again** on the first page. Check with anyone using the same demo before confirming.

## Install it and get notifications (optional)

Open the [HTTPS demo](https://horizon-credit-spit.onrender.com/) on your phone and follow the installation instructions on the first page. The dashboards need a connection. Offline, the app shows instructions and keeps financial figures out of the offline cache.

The owner and lender can open the bell to see actions by the other person and turn on browser notifications. Closing the list marks the alerts as read on that device. Both work on `localhost`. On another device, the browser requires an HTTPS address.

## Check it

```sh
npm run typecheck
npm run lint
npm test
python -m unittest discover -s tests/finance
```

`npm test` needs the figures from `npm run data`. To also test the live model with 32 questions, set `HORIZON_LIVE_AI=1` and run `npx vitest run tests/ai/live.test.ts`. This uses your free Gemini quota. GitHub runs only the checks that do not need the Tally file.

## Where things are

| Folder | Contents |
|---|---|
| `scripts` | Reads and checks the Tally file |
| `lib/finance` | Every financial calculation |
| `lib/access` | Sharing rules, and the filter that builds the lender's view |
| `lib/ai` | Ask Horizon |
| `app/owner`, `app/review` | The two sides of the app |
| `app/api` | Server routes |
| `messages` | English, Hindi and Marathi wording |

## Known limits

- There is no password. Anyone who opens the app can choose either role.
- Run one copy of the server, on a machine where it can write to `data/generated`.
- The Hindi and Marathi wording still needs a check by a fluent reader.
- The loan figures replay last year's cash. They are not a forecast or a lender's offer.
