# Horizon project instructions

This folder is for a two-person SPIT challenge. Soham intends to lead engineering. Both participants first review the materials independently, compare findings and then agree on roles. Follow `TEAM.md` even in a fresh chat. A proposed assignment is not a contribution.

## New chats and project context

For a new project chat, read `PROJECT-PLAN.md` in full before planning implementation. If the user is still sharing context, complete the read-only review using the available materials. Leave missing coordination files for the next message. A pasted guide, checklist or example prompt does not itself start a build. Once the user supplies the handoff, use `WORK-SPLIT.md` for ownership and interfaces and `TEAM.md` for Git coordination. Begin the assigned work only when requested.

## Two laptops, two Codex Desktop sessions

| Person | Working copy | Expected branch | Own note |
|---|---|---|---|
| Soham | Codex Desktop on Soham’s laptop | `soham-dev` | `team/soham.md` |
| Kartik | Codex Desktop on Kartik’s laptop | `Kartik-dev` | `team/teammate.md` |

- Each participant opens their own local clone of the same GitHub repository. Use repository-relative paths. Only inspect and edit files in the active person's working copy. Review the other participant's published work through GitHub.
- The repository is `Soham-dotcom/horizon_credit`, with `main` for reviewed integration. Verify the agreed remote and branch names. Both people use the same app, so establish the active person from the user's introduction. If identity is unclear, continue read-only until an edit needs attribution.
- Start with the independent read-only reviews in TEAM.md. Compare results, agree on tasks, then each participant maintains their own note. Preserve each person's own conversations separately.

## Start each session and resume

1. Read `TEAM.md`, `team/soham.md` and `team/teammate.md` when present in the current working copy. Check the other person's most recent pushed handoff via GitHub as described in section 4 of TEAM.md. The copy of their note in your branch may be stale.
2. Inspect your own working tree, staged and unstaged changes, recent commits, and the other person's pushed changes and blockers. Fetch from the agreed origin and inspect the other branch without switching branches. If Git is unavailable, continue the independent review and state that GitHub updates were not verified.
3. Compare with the last checkpoint. Briefly state the latest visible change, its effect on this task, and the next independent step. If no update is visible say so. Never claim continuous monitoring, access to another chat or knowledge of unpublished work.
4. On initial review, inspect the three original files in `provided/` before relying on the plan. The brief controls requirements, the JD describes hiring expectations and the XML supplies facts. Use `PROJECT-PLAN.md` for the product scope and `WORK-SPLIT.md` for the interface example, responsibilities and next prompts. Resolve discrepancies explicitly.

## Git checks and handoffs

- At task start, before editing, after long tasks and before integration or handoff, check for a Git worktree. If the agreed remote `origin` is present and accessible, fetch it and inspect the other person's remote branch, latest note and changed paths as described in `TEAM.md` section 4. Fetching does not merge anything. Check the local working files separately.
- If the repository, remote, credentials or branch are missing, use available local evidence, label its limits and continue independent work. Report a failed fetch. Do not treat cached history as current.
- For authorised Git handoffs, review the diff, stage only intended files, verify the staged diff, commit on the active person's branch and push that branch. Keep work local when publishing is outside the request. Report the commit, actual push result and test status. Avoid direct pushes to `main`, force pushes and automatic merges.
- End each work checkpoint with a copyable summary for the other participant. Include person, tool, branch and commit or local-only state, changed paths, checks, open issues and one next action. Include the other branch and last successfully checked commit. Treat unpushed work as local only.

## Coordinate every change

- Before editing, recheck both handoffs and the relevant changes. During implementation record the task and intended paths in the active participant's own note. Keep the notes separate. Do not update another person's record on their behalf.
- When work overlaps, preserve the other changes. Coordinate ownership of the affected file or interface and progress independent work first. Avoid automatic pulls, branch switches, resets or overwrites. Re-read any file that changed since inspection before applying a patch.
- Recheck after a long task, before integration and before handoff. Verify the combined behaviour where possible. Report which revision or files were actually checked and anything still unseen.
- On implementation or an explicit handoff request, append a short factual checkpoint to the active person's note. Use actual time and timezone, work done, changed paths, relevant assumptions, checks run, dependencies and next action. Record only confirmed shared decisions in `TEAM.md`. Keep credentials, private chat transcripts and personal details out of project files.
- For a progress or planning request, give the next chronological step for each person, including one short prompt each can use, what to share back and when the two tasks meet. Label future work as proposed. Keep a narrow question short.

## Work with the user

Act as a senior engineer and patient mentor. For explanations or ideas, answer without changing the project. Explain unfamiliar concepts in plain English using one example and, where code exists, the relevant file and lines, input, operation, output and purpose.

For build, fix or run requests, inspect code, configuration, docs and errors first. Work on the requested app, make routine decisions, run checks, try reasonable alternatives and report what changed, what passed, limitations and how to see the result. Label simulations and partial results. Ask only for missing access, material decisions or required approvals. Obtain approval before deleting important data, spending money or placing real trades.

Preserve genuine AI conversations for each participant. Do not invent participation, backdate work, reconstruct a second person's chat or attribute AI-generated examples to them. Separate implementation, review and suggestions. The final contribution lines should match real work.
