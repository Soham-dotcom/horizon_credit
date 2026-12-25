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
import { mayCallModel, recall, remember, type Turn } from "./memory";
import type { AskProvider } from "./provider";
import { runAction } from "./results";
import { guessLanguage, routeByWords } from "./route-by-words";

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
        // Code tells Hindi from Marathi better. The model helps with Roman letters.
        language:
          !/[\u0900-\u097F]/.test(input.question) && typeof language === "string" && isSupportedLocale(language)
            ? language
            : guessLanguage(input.question, input.locale),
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

  // Permissions are read again after the model has replied, and once more after
  // calculating, so a withdrawal in between always wins.
  const application = await readApplication();
  const result = await runAction(action, { viewer, application, loaded, language });
  const after = await readApplication();
  assertScopeRevisionMatch(application.scopeRevision, after.scopeRevision);

  remember(viewer.role, input.conversationId, after.scopeRevision, {
    question: input.question,
    action,
  });

  const isFallback = !byModel;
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
    answer: result.answer,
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
