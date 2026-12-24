import type { VerifiedViewerContext } from "@/lib/access";
import { assertScopeRevisionMatch } from "@/lib/access";
import type { LoadedCase } from "@/lib/case/load";
import type {
  AskHorizonRequest,
  AskHorizonResult,
  LoanApplication,
} from "@/lib/contracts";
import { type AppLocale, isSupportedLocale } from "@/lib/i18n/config";
import { type AskAction, AskActionSchema } from "./actions";
import { problemWithAnswer } from "./check-answer";
import { mayCallModel, recall, remember, type Turn } from "./memory";
import type { AskProvider } from "./provider";
import { type CheckedResult, runAction } from "./results";
import { guessLanguage, routeByWords } from "./route-by-words";

const LANGUAGE_NAMES: Record<AppLocale, string> = {
  en: "English",
  hi: "Hindi in Devanagari script",
  mr: "Marathi in Devanagari script",
};

interface Choice {
  readonly action: AskAction;
  readonly language: AppLocale;
  readonly byModel: boolean;
}

const report = (step: string, error: unknown) =>
  // Never logs the question or the figures.
  console.warn(`Ask Horizon ${step}:`, error instanceof Error ? error.message : "failed");

async function choose(
  provider: AskProvider | null,
  input: AskHorizonRequest,
  role: string,
  turns: readonly Turn[],
): Promise<Choice> {
  if (provider && mayCallModel()) {
    try {
      const picked = await provider.pickAction(
        [
          `Role: ${role}. Screen: ${input.screenContext ?? "unknown"}.`,
          ...turns.map((turn) => `Earlier question: ${JSON.stringify(turn.question)} used ${turn.action.name}.`),
          `Question: ${JSON.stringify(input.question)}`,
        ].join("\n"),
      );
      const { language, ...rest } = (picked.arguments ?? {}) as Record<string, unknown>;
      const action = AskActionSchema.parse({ ...rest, name: picked.name });
      return {
        action,
        language: typeof language === "string" && isSupportedLocale(language) ? language : input.locale,
        byModel: true,
      };
    } catch (error) {
      report("could not pick an action", error);
    }
  }
  return {
    action: routeByWords(input.question, turns.at(-1)?.action),
    language: guessLanguage(input.question, input.locale),
    byModel: false,
  };
}

/** Null when the model is unavailable or its wording fails the checks. */
async function reword(
  provider: AskProvider,
  question: string,
  language: AppLocale,
  result: CheckedResult,
  loaded: LoadedCase,
): Promise<string | null> {
  if (!mayCallModel()) {
    return null;
  }
  // The limitation is shown separately, so it always appears word for word.
  const checked = [result.answer, result.limitation].filter(Boolean).join(" ");
  try {
    const text = await provider.writeAnswer(
      `LANGUAGE: ${LANGUAGE_NAMES[language]}\nQUESTION: ${JSON.stringify(question)}\nCHECKED ANSWER: ${checked}`,
    );
    const problem = problemWithAnswer(text, checked, loaded.snapshot.customers.map((c) => c.customerName));
    if (problem) {
      report("rejected the wording", new Error(problem));
      return null;
    }
    return text;
  } catch (error) {
    report("could not write the answer", error);
    return null;
  }
}

export async function askHorizon({
  input,
  viewer,
  loaded,
  provider,
  readApplication,
}: {
  readonly input: AskHorizonRequest;
  readonly viewer: VerifiedViewerContext;
  readonly loaded: LoadedCase;
  readonly provider: AskProvider | null;
  readonly readApplication: () => Promise<LoanApplication>;
}): Promise<AskHorizonResult> {
  const before = await readApplication();
  if (input.expectedScopeRevision !== undefined) {
    assertScopeRevisionMatch(input.expectedScopeRevision, before.scopeRevision);
  }
  const turns = recall(viewer.role, input.conversationId, before.scopeRevision);
  const { action, language, byModel } = await choose(provider, input, viewer.role, turns);

  // Permissions are read again after the model has replied, then once more
  // after it has written, so a withdrawal in between always wins.
  const application = await readApplication();
  const result = await runAction(action, { viewer, application, loaded, language });
  const text =
    provider && byModel && result.mayReword
      ? await reword(provider, input.question, language, result, loaded)
      : null;
  const after = await readApplication();
  assertScopeRevisionMatch(application.scopeRevision, after.scopeRevision);

  remember(viewer.role, input.conversationId, after.scopeRevision, {
    question: input.question,
    action,
  });

  const isFallback = !(byModel && (text !== null || !result.mayReword));
  return {
    status:
      result.blocked.length > 0
        ? "access_blocked"
        : action.name === "unsupported"
          ? "unsupported_cause"
          : isFallback
            ? "fallback_deterministic"
            : "answered",
    scopeRevision: after.scopeRevision,
    language,
    answer: text ?? result.answer,
    figures: result.figures.map((f) => ({ ...f })),
    ...(result.howCalculated ? { howCalculated: result.howCalculated } : {}),
    ...(result.limitation ? { limitation: result.limitation } : {}),
    evidence: [...result.evidence],
    blockedCategories: [...result.blocked],
    ...(result.nextAction ? { nextAction: result.nextAction } : {}),
    ...(result.nextHref ? { nextHref: result.nextHref } : {}),
    isFallback,
  };
}
