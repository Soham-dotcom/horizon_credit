import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  isHorizonApiError,
  projectApplicationForViewer,
  type VerifiedViewerContext,
} from "@/lib/access";
import type { ProjectedApplicationView } from "@/lib/contracts";
import { CaseSnapshotError, type LoadedCase, loadCase } from "@/lib/case/load";
import { readApplication } from "./application-store";
import { readSessionToken, SESSION_COOKIE } from "./session";

/** Sends anyone who is not the owner back to the role choice. */
export async function requireOwnerPage(): Promise<VerifiedViewerContext> {
  const viewer = readSessionToken((await cookies()).get(SESSION_COOKIE)?.value);
  if (viewer?.role !== "owner") {
    redirect("/");
  }
  return viewer;
}

/** Null means the saved application could not be read. */
export async function loadOwnerApplication(
  viewer: VerifiedViewerContext,
): Promise<ProjectedApplicationView | null> {
  try {
    return projectApplicationForViewer(viewer, await readApplication());
  } catch (error) {
    if (isHorizonApiError(error)) {
      return null;
    }
    throw error;
  }
}

/** Returns the reason instead of figures when the snapshot cannot be used. */
export async function loadOwnerCase(): Promise<
  LoadedCase | CaseSnapshotError["reason"]
> {
  try {
    return await loadCase();
  } catch (error) {
    if (error instanceof CaseSnapshotError) {
      return error.reason;
    }
    throw error;
  }
}
