import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import webpush from "web-push";
import { DELETE, GET, POST } from "@/app/api/push/route";
import { GET as open } from "@/app/open/route";
import type { ActorRole, LoanApplication } from "@/lib/contracts";
import { notifyAbout } from "@/lib/server/push";
import { createSessionToken, SESSION_COOKIE } from "@/lib/server/session";

let dir: string;
const send = vi.spyOn(webpush, "sendNotification");

const request = (method: string, role: ActorRole | null, body?: unknown) =>
  new NextRequest("http://localhost/api/push", {
    method,
    headers: role ? { cookie: `${SESSION_COOKIE}=${createSessionToken(role)}` } : {},
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
const subscription = (endpoint: string) => ({
  endpoint,
  keys: { p256dh: "B".repeat(87), auth: "a".repeat(22) },
});
const add = (role: ActorRole | null, endpoint: string, locale = "en") =>
  POST(request("POST", role, { subscription: subscription(endpoint), locale }));
const happened = (eventType: string, actorRole: string, toStatus = "under_review") =>
  notifyAbout({ eventType, actorRole, toStatus } as LoanApplication["timeline"][number]);
const PHONE = "https://fcm.googleapis.com/fcm/send/phone";
const DESK = "https://updates.push.services.mozilla.com/wpush/v2/desk";

beforeAll(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "horizon-push-"));
  vi.stubEnv("HORIZON_STATE_FILE", path.join(dir, "application.json"));
});
beforeEach(async () => {
  await rm(path.join(dir, "push.json"), { force: true });
  send.mockReset().mockResolvedValue({ statusCode: 201, body: "", headers: {} });
});
afterAll(async () => {
  vi.unstubAllEnvs();
  await rm(dir, { recursive: true, force: true });
});

describe("browser notifications", () => {
  it("needs a session and keeps one lasting key pair, never sending the private one", async () => {
    expect((await GET(request("GET", null))).status).toBe(401);
    expect((await add(null, PHONE)).status).toBe(401);
    const first = await (await GET(request("GET", "owner"))).text();
    expect(await (await GET(request("GET", "lender"))).text()).toBe(first);
    const { privateKey } = JSON.parse(await readFile(path.join(dir, "push.json"), "utf8"));
    expect(first).not.toContain(privateKey);
  });

  it("only accepts the browsers' own notification services", async () => {
    for (const bad of [
      "http://fcm.googleapis.com/x",
      "https://localhost/x",
      "https://fcm.googleapis.com.example.com/x",
      "https://fcm.googleapis.com:8443/x",
      "https://evilpush.apple.com.example.com/x",
    ]) {
      expect((await add("owner", bad)).status, bad).toBe(400);
    }
    expect((await add("owner", PHONE)).status).toBe(200);
  });

  it("tells only the other side, in its language, without names or figures", async () => {
    await add("owner", PHONE, "mr");
    await add("lender", DESK);
    await happened("information_requested", "lender");
    expect(send).toHaveBeenCalledOnce();
    expect(send.mock.calls[0]![0].endpoint).toBe(PHONE);
    expect(JSON.parse(send.mock.calls[0]![1] as string)).toEqual({
      body: "कर्जदात्याने तुमच्याकडे माहिती मागितली आहे.",
    });
    await happened("sharing_updated", "owner", "draft");
    expect(send).toHaveBeenCalledOnce();
  });

  it("moves a browser to the role that used it last, and can be turned off", async () => {
    await add("owner", PHONE);
    await add("lender", PHONE);
    await happened("decision_recorded", "lender");
    expect(send).not.toHaveBeenCalled();
    expect((await DELETE(request("DELETE", "lender", { endpoint: PHONE }))).status).toBe(200);
    await happened("sharing_revoked", "owner");
    expect(send).not.toHaveBeenCalled();
  });

  it("forgets a browser that is gone and survives a service failure", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    await add("owner", PHONE);
    await add("owner", DESK);
    send.mockImplementation(async ({ endpoint }) => {
      throw Object.assign(new Error("x"), { statusCode: endpoint === PHONE ? 410 : 500 });
    });
    await happened("decision_recorded", "lender");
    const { subscriptions } = JSON.parse(await readFile(path.join(dir, "push.json"), "utf8"));
    expect(subscriptions.map((s: { endpoint: string }) => s.endpoint)).toEqual([DESK]);
  });
});

describe("where the installed app opens", () => {
  it("goes to the current role's screen", () => {
    const target = (role: ActorRole | null) => {
      try {
        open(request("GET", role));
      } catch (error) {
        return (error as { digest: string }).digest.split(";")[2];
      }
    };
    expect([target("owner"), target("lender"), target(null)]).toEqual(["/owner", "/review", "/"]);
  });
});
