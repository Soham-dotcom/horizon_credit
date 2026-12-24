# Horizon | Shared coordination

**First checkpoint** — Both participants independently inspect the original files, then compare findings. Earlier AI-assisted planning is available. The agreed tool setup is separate from the proposed task split in section 2.

## Start a new chat in two stages

1. Give both chats [the complete product plan](PROJECT-PLAN.md) after the source review. Ask for a read-only explanation. Compare the findings, including one independently checked amount. Read the full plan even if the first PDF review is already done.
2. Then give each chat [the work split](WORK-SPLIT.md), [repository instructions](AGENTS.md) and this file. Check local handoffs if present and GitHub if connected. Confirm the working branch, paths, first deliverable and shared example. Only start implementation on an explicit build request. The prompts below for source review are for chats that have not done that review yet.

## Project scope

Build one ₹45 lakh loan application for Shree Ganesh Polymers and one lender, using the supplied Tally XML. Keep file parsing, validation, invoice-to-receipt matching and permission-checked financial functions for the AI.

**Excluded from both branches and the backlog** — Multiple business accounts, lender offer comparison, importing multiple companies, a financial knowledge graph, an MCP connector and live Tally integration. This decision supersedes any broader suggestions in the earlier build plan and job description.

## Quick start on two laptops

Both people use Codex Desktop. Each opens their own copy of the same GitHub repository on their own laptop. The folders can have different names. Follow the paths in this guide relative to the repository root.

| Laptop | Branch to work on | Read the other branch | Update only this note |
|---|---|---|---|
| Soham | `soham-dev` | `origin/Kartik-dev` | [Soham’s handoff](team/soham.md) |
| Kartik | `Kartik-dev` | `origin/soham-dev` | [Kartik’s handoff](team/teammate.md) |

### One-time setup

1. Agree on one GitHub repository and grant both people write access. If starting fresh, publish the reviewed starting files on `main` once, including both instruction files and handoff templates. Keep chat exports, credentials and CVs out of the repository. If the repository already exists, use that history.
2. Each participant uses a clone of the same repository. A clone is a local copy with shared Git history. Use an empty destination for a new clone and preserve any existing local work. Copy the three supplied challenge inputs into [provided/](provided/README.md) on each laptop. They are ignored by Git.
3. Each participant works on their own branch, starting from the same `main` commit when creating new branches. Reuse a branch that already exists. Verify both remote branches with `git ls-remote --heads origin` after publishing them.
4. Start each task by fetching updates and reading the other person's latest handoff. For example, once Kartik pushes a credit review to `Kartik-dev`, Soham runs `git fetch origin` and reads `git show origin/Kartik-dev:team/teammate.md`. This leaves Soham’s files unchanged. Section 4 gives the reverse direction.

**Updates happen at checkpoints.** A push sends committed work to GitHub. A fetch refreshes the other laptop’s view. Integration is a separate decision. Private conversations and unpushed edits stay on the original laptop.

**Soham · Codex Desktop**

> I’m Soham using Codex Desktop. Follow AGENTS.md and TEAM.md. Work in my own clone on my laptop. Verify soham-dev, fetch origin if configured and review Kartik’s latest pushed changes and handoff on origin/Kartik-dev. If unavailable, say so and continue independently. Read both PDFs and the Tally XML in provided/. Explain both users’ needs, submission requirements and hiring criteria. Trace one bill to a receipt and calculate outstanding customer bills including GST using bill references. Show the calculation, cutoff, one limitation and a question for Kartik. Keep this first review brief and read-only. Leave roles open.

**Kartik · Codex Desktop**

> I’m Kartik using Codex Desktop. Follow AGENTS.md and TEAM.md. Work in my own clone on my laptop. Verify Kartik-dev, fetch origin if configured and review Soham’s latest pushed changes and handoff on origin/soham-dev. If unavailable, say so and continue independently. Read both PDFs and the Tally XML in provided/. Explain both users’ needs, submission requirements and hiring criteria. Trace one bill to a receipt and calculate outstanding customer bills including GST using customer ledger opening balances and movements. Show the calculation, cutoff, one limitation and a question for Soham. Keep this first review brief and read-only. Leave roles open.

## 1. Start from the same evidence

Both people use the same three original files, working independently first.

| File | What each person should bring back |
|---|---|
| [Product challenge](provided/README.md) | The four owner questions, four lender questions, sharing rules, required outputs and deadline. |
| [Job description](provided/README.md) | What the company values in engineers and which items apply to the internship versus the prototype. |
| [Tally export](provided/README.md) | One invoice traced to a receipt, one independently checked total, one data limitation and one question to compare. |

**Compare together** — Check that both methods give the same outstanding amount to the paisa at the same cutoff. If they differ, inspect opening balances, tax, signs, unmatched bills and receipts. Compare against [the implementation guide](WORK-SPLIT.md) only after calculating independently. Agree on responsibilities, then save each handoff in its owner’s branch. A local commit becomes visible to the other session only after a push and fetch.

**Follow-up for each person** — “Append the results I actually checked, unresolved questions and my agreed tasks to my own handoff only. Include the time and the latest other-side update you saw.” Choose one editor to record the agreed split here.

## 2. Sprint responsibilities

Use [the work split and release checklist](WORK-SPLIT.md) for the proposed ownership, file boundaries, language coverage and schedule. Soham leads application engineering and AI. Kartik leads financial data and the lender review. Compare the two independent checks before confirming the split. Record any agreed changes here. Completion must come from each person's own record.

## 3. Implementation prompts after the plan and work split are confirmed

**Soham**

> Follow AGENTS.md, TEAM.md and WORK-SPLIT.md. Check Kartik’s pushed changes first. Start my first checkpoint with shared types, the app shell and three-language routing. Share the interfaces and one example request that Kartik needs. Report tests, dependencies and what is actually pushed.

**Kartik**

> Follow AGENTS.md, TEAM.md and WORK-SPLIT.md. Check Soham’s pushed changes first. Start my first checkpoint by reconciling the XML and preparing one real invoice, matched receipt and monthly summary for the shared types. Report evidence, discrepancies and what is actually pushed.

**Meet at the first checkpoint** — Compare outstanding totals and run the example through the agreed interface before expanding to the dashboards.

## 4. Keep both sessions current

Update your own handoff in your current branch. Read the other handoff from the fetched GitHub branch. Append updates in order. Record the most recent other-side commit ID you verified, or mark it unavailable. Name a file, function or test when asking for review.

### GitHub branch checks

Repository [Soham-dotcom/horizon_credit](https://github.com/Soham-dotcom/horizon_credit) is private during development. Use `main` for reviewed integration.

First verify the folder is a Git working copy with `git rev-parse --show-toplevel`. If it is not, use the local handoffs until the repository is set up. When Git is available, check `git status -sb`, `git diff --stat`, `git diff --cached --stat`, `git remote`, `git branch -avv` and `git log -4 --oneline` where history exists.

At the start, before editing, after long tasks and before handoff, verify the agreed `origin` remote and run `git fetch origin`. This updates the local view of pushed commits while leaving open files alone. If successful, check that the relevant references exist. When a branch is missing or a cached reference may be stale, confirm the current remote heads with `git ls-remote --heads origin`. Never access the other folder as a fallback. Use these read-only comparisons from the relevant side once `origin/main` and the two shared branches exist.

| Checking from | Read the other handoff | See their branch changes since the common base |
|---|---|---|
| Soham | `git show origin/Kartik-dev:team/teammate.md` | `git diff --stat origin/main...origin/Kartik-dev` |
| Kartik | `git show origin/soham-dev:team/soham.md` | `git diff --stat origin/main...origin/soham-dev` |

Read the relevant changes with the same diff command without `--stat`. Check `git log -1 --oneline` followed by the other branch reference. Compare that commit with the last observed one and also inspect recent changes to `origin/main`. A missing branch or failed fetch means remote progress is unknown.

For a requested Git handoff, review the changed files, stage only the intended paths, inspect `git diff --cached`, commit and push the active person's branch. Review a pull request (a proposed merge) into `main` together. Never include secrets, private transcripts or CVs. Preserve each person's genuine challenge conversations, including earlier planning and both Codex sessions. Redact personal information and secrets before submitting exports separately.

### Copyable handoff

> Person and tool — …\
> Branch and commit, or local snapshot time — …\
> Latest other-side update actually checked — …\
> Paths changed and findings — …\
> Checks passed, failed or still pending — …\
> Blockers, overlaps and next action — …

Only pushed commits and notes are shared through GitHub. Fetching updates the local view of those commits without merging them. Neither session sees private chats, unsaved edits or unpushed commits from the other person.
