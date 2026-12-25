import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import webpush from "web-push";
import { z } from "zod";
import { type AlertType, isAlertFor } from "@/lib/alerts";
import { ActorRoleSchema, type ActorRole, type LoanApplication, PushSubscriptionSchema } from "@/lib/contracts";
import { type AppLocale, SUPPORTED_LOCALES } from "@/lib/i18n/config";
import enCommon from "@/messages/en/common.json";
import hiCommon from "@/messages/hi/common.json";
import mrCommon from "@/messages/mr/common.json";

/**
 * Optional browser notifications. The sending keys are made on first use and
 * kept with the subscriptions in a private file next to the saved application.
 */
const StateSchema = z.object({
  publicKey: z.string(),
  privateKey: z.string(),
  subscriptions: z.array(
    PushSubscriptionSchema.extend({ role: ActorRoleSchema, locale: z.enum(SUPPORTED_LOCALES) }),
  ),
});
type State = z.infer<typeof StateSchema>;

const MAX_SUBSCRIPTIONS = 20;
const SEND_TIMEOUT_MS = 8_000;
const WORDS: Record<AppLocale, Record<AlertType, string>> = {
  en: enCommon.alerts.event,
  hi: hiCommon.alerts.event,
  mr: mrCommon.alerts.event,
};

const file = () =>
  path.join(
    path.dirname(
      process.env.HORIZON_STATE_FILE ?? path.join(process.cwd(), "data", "generated", "application.json"),
    ),
    "push.json",
  );

const shared = globalThis as { __horizonPushQueue?: Promise<unknown> };

async function load(): Promise<State> {
  try {
    return StateSchema.parse(JSON.parse(await readFile(/* turbopackIgnore: true */ file(), "utf8")));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      throw error;
    }
    return { ...webpush.generateVAPIDKeys(), subscriptions: [] };
  }
}

/** One change at a time, saved whole, like the application itself. */
function change(edit: (state: State) => State): Promise<State> {
  const run = (shared.__horizonPushQueue ?? Promise.resolve()).then(async () => {
    const next = edit(await load());
    const temporary = `${file()}.${randomUUID()}.tmp`;
    await mkdir(/* turbopackIgnore: true */ path.dirname(file()), { recursive: true });
    await writeFile(/* turbopackIgnore: true */ temporary, JSON.stringify(next));
    await rename(/* turbopackIgnore: true */ temporary, file());
    return next;
  });
  shared.__horizonPushQueue = run.catch(() => {});
  return run;
}

export const pushPublicKey = async () => (await change((state) => state)).publicKey;

export async function subscribe(subscription: State["subscriptions"][number]): Promise<void> {
  await change((state) => ({
    ...state,
    // A browser belongs to one role at a time, whichever used it last.
    subscriptions: [
      ...state.subscriptions.filter((s) => s.endpoint !== subscription.endpoint),
      subscription,
    ].slice(-MAX_SUBSCRIPTIONS),
  }));
}

export async function unsubscribe(endpoints: readonly string[]): Promise<void> {
  await change((state) => ({
    ...state,
    subscriptions: state.subscriptions.filter((s) => !endpoints.includes(s.endpoint)),
  }));
}

/**
 * Tells the other side that something changed. The message is a fixed sentence
 * without names or figures, because it can appear on a locked screen.
 */
export async function notifyAbout(event: LoanApplication["timeline"][number]): Promise<void> {
  const recipient: ActorRole = event.actorRole === "owner" ? "lender" : "owner";
  if (!isAlertFor(recipient, event)) {
    return;
  }
  const { publicKey, privateKey, subscriptions } = await load();
  const gone: string[] = [];
  await Promise.all(
    subscriptions
      .filter((s) => s.role === recipient)
      .map(async ({ endpoint, keys, locale }) => {
        try {
          await webpush.sendNotification(
            { endpoint, keys },
            JSON.stringify({ body: WORDS[locale][event.eventType] }),
            {
              vapidDetails: {
                subject: "https://github.com/Soham-dotcom/horizon_credit",
                publicKey,
                privateKey,
              },
              TTL: 3600,
              timeout: SEND_TIMEOUT_MS,
            },
          );
        } catch (error) {
          const status = (error as { statusCode?: number }).statusCode;
          if (status === 404 || status === 410) {
            gone.push(endpoint);
          } else {
            console.warn("Notification not sent:", status ?? "no reply");
          }
        }
      }),
  );
  if (gone.length > 0) {
    await unsubscribe(gone);
  }
}
