"use client";

import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { Button, TextareaField } from "@/components/shared";
import { Notice } from "./ui";

/** Copy only. Nothing is sent, and the owner can edit the text first. */
export function CopyText({
  label,
  hint,
  message,
}: {
  readonly label: string;
  readonly hint: string;
  readonly message: string;
}) {
  const t = useTranslations("owner.collections");
  const box = useRef<HTMLDivElement>(null);
  const [text, setText] = useState(message);
  const [result, setResult] = useState<"copied" | "copyFailed" | null>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setResult("copied");
    } catch {
      // Plain http on a phone has no clipboard access, so select the text instead.
      const field = box.current?.querySelector("textarea");
      field?.focus();
      field?.select();
      setResult("copyFailed");
    }
  }

  return (
    <div ref={box} className="space-y-3">
      <TextareaField
        label={label}
        hint={hint}
        rows={11}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setResult(null);
        }}
      />
      <Button variant="outline" onClick={copy}>
        {t("copy")}
      </Button>
      {result ? (
        <Notice tone={result === "copied" ? "success" : "warning"}>{t(result)}</Notice>
      ) : null}
    </div>
  );
}
