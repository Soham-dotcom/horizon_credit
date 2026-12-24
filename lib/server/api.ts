import { NextResponse } from "next/server";
import { z } from "zod";
import {
  HorizonApiError,
  isHorizonApiError,
  toSafeApiErrorResponse,
} from "@/lib/access";
import { DEMO_MEMBERSHIP } from "./session";

const HEADERS = { "Cache-Control": "private, no-store" };

/**
 * Checks the response against its shared contract, then sends it. Unexpected
 * errors are logged here and reach the browser only as a generic message.
 */
export async function respond<TData>(
  schema: z.ZodType<{ ok: true; data: TData }>,
  run: () => Promise<TData>,
): Promise<NextResponse> {
  try {
    const body = { ok: true, data: await run() };
    schema.parse(body);
    return NextResponse.json(body, { headers: HEADERS });
  } catch (error) {
    if (!isHorizonApiError(error)) {
      console.error("API request failed:", error);
    }
    const { httpStatus, body } = toSafeApiErrorResponse(error);
    return NextResponse.json(body, { status: httpStatus, headers: HEADERS });
  }
}

export function parseInput<T extends z.ZodTypeAny>(
  schema: T,
  input: unknown,
): z.output<T> {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new HorizonApiError("VALIDATION_ERROR", "The request is not valid.", {
      fieldErrors: result.error.issues.map((issue) => ({
        path: issue.path.join(".") || "body",
        message: issue.message,
      })),
    });
  }
  return result.data;
}

export async function readBody<T extends z.ZodTypeAny>(
  request: Request,
  schema: T,
): Promise<z.output<T>> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new HorizonApiError("VALIDATION_ERROR", "The request is not valid JSON.");
  }
  return parseInput(schema, body);
}

export function assertCase(caseId: string | undefined): void {
  if (caseId !== undefined && caseId !== DEMO_MEMBERSHIP.caseId) {
    throw new HorizonApiError("NOT_FOUND", "Case not found.");
  }
}
