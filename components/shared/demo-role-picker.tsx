"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { sendJson } from "@/lib/client/api";
import type { ActorRole } from "@/lib/contracts";
import { Button } from "./button";
import { Icon } from "./icon";
import { APP_ROUTES } from "./navigation";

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
        await sendJson("POST", "/api/demo/reset");
        setNotice("resetDone");
      } else {
        await sendJson("POST", "/api/session", { role: action });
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

  const card = (role: ActorRole) => (
    <article className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-700">
        <Icon name={role === "owner" ? "loan" : "bank"} className="h-6 w-6" />
      </span>
      <div>
        <h3 className="text-lg font-semibold text-slate-950">{t(`${role}Name`)}</h3>
        <p className="text-sm font-medium text-brand-700">{t(`${role}Role`)}</p>
      </div>
      <p className="grow text-sm leading-6 text-slate-700">{t(`${role}Text`)}</p>
      <Button
        variant={role === "owner" ? "primary" : "outline"}
        onClick={() => run(role)}
        isLoading={busy === role}
        disabled={busy !== null}
      >
        {t(`${role}Action`)}
      </Button>
    </article>
  );

  return (
    <section aria-labelledby="demo-role-heading" className="space-y-4">
      <h2 id="demo-role-heading" className="text-lg font-semibold text-slate-950">
        {t("choose")}
      </h2>
      <div className="grid gap-4 sm:grid-cols-2">
        {card("owner")}
        {card("lender")}
      </div>
      <p className="text-sm leading-6 text-slate-600">{t("both")}</p>
      {currentRole ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-700">
          {t(currentRole === "owner" ? "currentOwner" : "currentLender")}
          <Button
            variant="ghost"
            onClick={() => run("reset")}
            isLoading={busy === "reset"}
            disabled={busy !== null}
          >
            {t("reset")}
          </Button>
        </div>
      ) : null}
      <p role="status" className="text-sm text-slate-700 empty:hidden">
        {notice ? t(notice) : null}
      </p>
    </section>
  );
}
