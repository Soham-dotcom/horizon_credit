import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { HorizonApiError } from "@/lib/access";
import type { CaseSnapshot } from "@/lib/contracts";
import { toCaseSnapshot } from "./adapter";
import { type ImporterCase, ImporterCaseSchema } from "./importer-format";

if (typeof window !== "undefined") {
  throw new Error("The private case snapshot is server-only");
}

export interface LoadedCase {
  /** Validated shared contract. Project it for the viewer before sending. */
  readonly snapshot: CaseSnapshot;
  /** Importer format used by the lib/finance functions. Never serialise it. */
  readonly source: ImporterCase;
  /** When the importer last wrote the file. */
  readonly preparedAt: string;
}

const SNAPSHOT_PATH = path.join(process.cwd(), "data", "generated", "case.json");

let cached: { mtimeMs: number; loaded: LoadedCase } | undefined;

/** `invalid` tells a rejected file apart from one that was never generated. */
export class CaseSnapshotError extends HorizonApiError {
  constructor(readonly reason: "missing" | "invalid") {
    super("DATA_UNAVAILABLE", `The financial snapshot is ${reason}.`);
  }
}

/**
 * Reads and fully validates data/generated/case.json. There is no fallback
 * data: any problem throws. Details go to the server log, never the response.
 */
export async function loadCase(file = SNAPSHOT_PATH): Promise<LoadedCase> {
  let mtimeMs: number;
  let raw: string;
  try {
    mtimeMs = (await stat(/* turbopackIgnore: true */ file)).mtimeMs;
    if (file === SNAPSHOT_PATH && cached?.mtimeMs === mtimeMs) {
      return cached.loaded;
    }
    raw = await readFile(/* turbopackIgnore: true */ file, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      console.error("Case snapshot missing. Run: python -B scripts/import_tally.py");
      throw new CaseSnapshotError("missing");
    }
    throw error;
  }

  try {
    const source = ImporterCaseSchema.parse(JSON.parse(raw));
    const loaded = {
      source,
      snapshot: toCaseSnapshot(source),
      preparedAt: new Date(mtimeMs).toISOString(),
    };
    if (file === SNAPSHOT_PATH) {
      cached = { mtimeMs, loaded };
    }
    return loaded;
  } catch (error) {
    const detail =
      error instanceof z.ZodError
        ? error.issues.slice(0, 5).map((i) => `${i.path.join(".")}: ${i.message}`)
        : error instanceof SyntaxError
          ? "not valid JSON"
          : error;
    console.error("Case snapshot rejected:", detail);
    throw new CaseSnapshotError("invalid");
  }
}
