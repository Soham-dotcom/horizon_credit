"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { ApiRequestError } from "@/lib/client/api";
import type { ApiErrorCode } from "@/lib/contracts";

export type OwnerErrorKey = "changed" | "unavailable" | "general";

const CHANGED: readonly (ApiErrorCode | "NETWORK")[] = [
  "STALE_REVISION",
  "DUPLICATE_SUBMISSION",
  "INVALID_STATE_TRANSITION",
  "NOT_FOUND",
];

/** Loads the latest state again whenever the owner returns to this tab. */
export function useRefreshOnFocus(): void {
  const router = useRouter();
  useEffect(() => {
    const refresh = () => router.refresh();
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [router]);
}

/**
 * Runs one action at a time and turns failures into a message key. Stays busy
 * until refreshed data has arrived, so a second click never uses old revisions.
 */
export function useOwnerAction<TName extends string>() {
  const router = useRouter();
  const [action, setAction] = useState<TName | null>(null);
  const [refreshing, startRefresh] = useTransition();
  const busy: TName | "refresh" | null = action ?? (refreshing ? "refresh" : null);
  const refresh = () => startRefresh(() => router.refresh());
  const [error, setError] = useState<OwnerErrorKey | null>(null);

  async function run(name: TName, task: () => Promise<void>): Promise<void> {
    if (busy) {
      return;
    }
    setAction(name);
    setError(null);
    try {
      await task();
    } catch (caught) {
      const code = caught instanceof ApiRequestError ? caught.code : null;
      if (code === "UNAUTHORIZED" || code === "FORBIDDEN") {
        router.push("/");
      } else if (code && CHANGED.includes(code)) {
        setError("changed");
        refresh();
      } else {
        setError(
          code === "DATA_UNAVAILABLE" || code === "NETWORK"
            ? "unavailable"
            : "general",
        );
      }
    } finally {
      setAction(null);
    }
  }

  return { busy, error, run, refresh };
}
