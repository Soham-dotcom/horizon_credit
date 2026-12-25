import type { ActorRole } from "@/lib/contracts";
import type { AskAction } from "./actions";

/**
 * Short memory for follow-ups such as "What about July?". It keeps questions
 * and chosen actions, never figures or answers.
 */
export interface Turn {
  readonly question: string;
  readonly action: AskAction;
}

interface Conversation {
  readonly scopeRevision: number;
  readonly turns: readonly Turn[];
}

const shared = globalThis as {
  __horizonAskMemory?: Map<string, Conversation>;
  __horizonAskCalls?: number[];
};
const memory = () => (shared.__horizonAskMemory ??= new Map());

const MAX_CONVERSATIONS = 200;
const MAX_TURNS = 4;
const MAX_CALLS_PER_MINUTE = 15;

/** The role is part of the key, so one role can never continue the other's chat. */
const keyOf = (role: ActorRole, id: string) => `${role}:${id}`;

export function recall(role: ActorRole, id: string | undefined, scopeRevision: number): readonly Turn[] {
  const found = id ? memory().get(keyOf(role, id)) : undefined;
  // A sharing change starts a new conversation.
  return found?.scopeRevision === scopeRevision ? found.turns : [];
}

export function remember(role: ActorRole, id: string | undefined, scopeRevision: number, turn: Turn): void {
  if (!id) {
    return;
  }
  const key = keyOf(role, id);
  const turns = [...recall(role, id, scopeRevision), turn].slice(-MAX_TURNS);
  memory().delete(key);
  memory().set(key, { scopeRevision, turns });
  const oldest = memory().keys().next().value;
  if (memory().size > MAX_CONVERSATIONS && oldest !== undefined) {
    memory().delete(oldest);
  }
}

/** Protects the free quota on a shared demo. Over the limit, code answers alone. */
export function mayCallModel(now = Date.now()): boolean {
  const recent = (shared.__horizonAskCalls ?? []).filter((t) => now - t < 60_000);
  const allowed = recent.length < MAX_CALLS_PER_MINUTE;
  shared.__horizonAskCalls = allowed ? [...recent, now] : recent;
  return allowed;
}
