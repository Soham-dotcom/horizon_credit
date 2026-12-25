import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { HorizonApiError, type PolicyEvaluationContext } from "@/lib/access";
import {
  CHALLENGE_LOAN_PRINCIPAL_PAISE,
  type LoanApplication,
  LoanApplicationSchema,
  SNAPSHOT_SCHEMA_VERSION,
} from "@/lib/contracts";
import { notifyAbout } from "./push";
import { DEMO_MEMBERSHIP } from "./session";

/**
 * The one demo application, kept in a private JSON file so it survives a
 * restart. Works for a single server process with a writable disk.
 */
const stateFile = () =>
  process.env.HORIZON_STATE_FILE ??
  path.join(process.cwd(), "data", "generated", "application.json");

// Route bundles can load this module separately, so the queue is global.
const shared = globalThis as { __horizonStoreQueue?: Promise<unknown> };

/** Runs one read or write at a time, so two requests never act on the same revision. */
function exclusive<T>(task: () => Promise<T>): Promise<T> {
  const run = (shared.__horizonStoreQueue ?? Promise.resolve()).then(task);
  shared.__horizonStoreQueue = run.catch(() => {});
  return run;
}

export function newMeta(): PolicyEvaluationContext {
  return {
    now: new Date().toISOString(),
    nextEventId: randomUUID(),
    nextRequestId: randomUUID(),
    nextDecisionId: randomUUID(),
  };
}

/** A new ID each time makes tabs opened before a reset fail safely. */
function createDraft(): LoanApplication {
  const applicationId = randomUUID();
  const now = new Date().toISOString();
  return LoanApplicationSchema.parse({
    applicationId,
    ...DEMO_MEMBERSHIP,
    purpose: "New moulding machine",
    // Example terms from PROJECT-PLAN.md §8, not a lender quote.
    terms: {
      principalPaise: CHALLENGE_LOAN_PRINCIPAL_PAISE,
      annualRateBps: 1200,
      termMonths: 60,
    },
    status: "draft",
    snapshotVersion: SNAPSHOT_SCHEMA_VERSION,
    applicationRevision: 0,
    scopeRevision: 0,
    timeline: [
      {
        eventId: randomUUID(),
        applicationId,
        eventType: "application_created",
        actorRole: "system",
        occurredAt: now,
        fromStatus: null,
        toStatus: "draft",
        scopeRevision: 0,
      },
    ],
    createdAt: now,
    updatedAt: now,
  });
}

async function save(application: LoanApplication): Promise<void> {
  const file = stateFile();
  const temporary = `${file}.${randomUUID()}.tmp`;
  await mkdir(/* turbopackIgnore: true */ path.dirname(file), { recursive: true });
  try {
    await writeFile(
      /* turbopackIgnore: true */ temporary,
      JSON.stringify(application, null, 2),
    );
    await rename(/* turbopackIgnore: true */ temporary, file);
  } catch (error) {
    await rm(/* turbopackIgnore: true */ temporary, { force: true });
    throw error;
  }
}

async function load(): Promise<LoanApplication> {
  let raw: string;
  try {
    raw = await readFile(/* turbopackIgnore: true */ stateFile(), "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      throw error;
    }
    const draft = createDraft();
    await save(draft);
    return draft;
  }
  try {
    return LoanApplicationSchema.parse(JSON.parse(raw));
  } catch (error) {
    // Never replace a damaged file silently. A demo reset starts again.
    console.error("Saved application rejected:", error);
    throw new HorizonApiError(
      "DATA_UNAVAILABLE",
      "The saved application could not be read.",
    );
  }
}

export function readApplication(): Promise<LoanApplication> {
  return exclusive(load);
}

/** Saves only when the policy returned a changed application. */
export function updateApplication<
  T extends { readonly nextApplication: LoanApplication },
>(evaluate: (current: LoanApplication) => T): Promise<T> {
  return exclusive(async () => {
    const current = await load();
    const result = evaluate(current);
    if (result.nextApplication !== current) {
      await save(result.nextApplication);
      const event = result.nextApplication.timeline.at(-1);
      if (event && event.eventId !== current.timeline.at(-1)?.eventId) {
        // Not awaited: a slow notification service must never hold up a save.
        void notifyAbout(event).catch(() => console.warn("Notifications are unavailable."));
      }
    }
    return result;
  });
}

export function resetApplication(): Promise<LoanApplication> {
  return exclusive(async () => {
    const draft = createDraft();
    await save(draft);
    return draft;
  });
}
