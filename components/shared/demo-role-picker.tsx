"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import type { ActorRole } from "@/lib/contracts";
import { Button } from "./button";
import { APP_ROUTES } from "./navigation";

async function post(url: string, body?: unknown): Promise<void> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (!response.ok) {
    throw new Error(`${url} returned ${response.status}`);
  }
}

export function DemoRolePicker({
  currentRole,
}: {
  readonly currentRole: ActorRole | null;
}) {
  const t = useTranslations("common.workspace");
  const router = useRouter();
  const [busy, setBusy] = useState<ActorRole | "reset" | null>(null);
  const [notice, setNotice] = useState<"resetDone" | "roleError" | null>(null);

  async function run(action: ActorRole | "reset") {
    if (action === "reset" && !window.confirm(t("resetConfirm"))) {
      return;
    }
    setBusy(action);
    setNotice(null);
    try {
      if (action === "reset") {
        await post("/api/demo/reset");
        setNotice("resetDone");
      } else {
        await post("/api/session", { role: action });
        router.push(
          action === "owner" ? APP_ROUTES.owner.home : APP_ROUTES.lender.review,
        );
        router.refresh();
      }
    } catch {
      setNotice("roleError");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section
      aria-labelledby="demo-role-heading"
      className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-2xs"
    >
      <div className="space-y-2">
        <h2 id="demo-role-heading" className="text-lg font-semibold text-slate-900">
          {t("roleTitle")}
        </h2>
        <p className="text-sm leading-6 text-slate-700">{t("roleDescription")}</p>
        {currentRole ? (
          <p className="text-sm font-medium text-slate-900">
            {t(currentRole === "owner" ? "currentOwner" : "currentLender")}
          </p>
        ) : null}
      </div>
      <div className="flex flex-col gap-2">
        <Button
          onClick={() => run("owner")}
          isLoading={busy === "owner"}
          disabled={busy !== null}
        >
          {t("ownerAction")}
        </Button>
        <Button
          variant="outline"
          onClick={() => run("lender")}
          isLoading={busy === "lender"}
          disabled={busy !== null}
        >
          {t("lenderAction")}
        </Button>
        {currentRole ? (
          <Button
            variant="ghost"
            onClick={() => run("reset")}
            isLoading={busy === "reset"}
            disabled={busy !== null}
          >
            {t("reset")}
          </Button>
        ) : null}
      </div>
      <p role="status" className="text-sm text-slate-700 empty:hidden">
        {notice ? t(notice) : null}
      </p>
    </section>
  );
}
