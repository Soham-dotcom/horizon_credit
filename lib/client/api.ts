import type { ApiErrorCode, ApiErrorResponse } from "@/lib/contracts";

export class ApiRequestError extends Error {
  constructor(readonly code: ApiErrorCode | "NETWORK") {
    super(code);
  }
}

/** A random ID. crypto.randomUUID is missing when the app is opened over plain http on a network address. */
export function newId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

/** Sends JSON and returns `data`, or throws an ApiRequestError. */
export async function sendJson<TData = unknown>(
  method: "POST" | "PATCH" | "DELETE",
  url: string,
  body: unknown = {},
): Promise<TData> {
  let json: { ok: true; data: TData } | ApiErrorResponse;
  try {
    const response = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    json = await response.json();
  } catch {
    throw new ApiRequestError("NETWORK");
  }
  if (!json.ok) {
    throw new ApiRequestError(json.error.code);
  }
  return json.data;
}
