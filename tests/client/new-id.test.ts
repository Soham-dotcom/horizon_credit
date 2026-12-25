import { afterEach, expect, it, vi } from "vitest";
import { newId } from "@/lib/client/api";

afterEach(() => vi.unstubAllGlobals());

it("makes different IDs where the browser has no crypto.randomUUID", () => {
  const real = globalThis.crypto;
  vi.stubGlobal("crypto", { getRandomValues: real.getRandomValues.bind(real) });
  const ids = Array.from({ length: 1000 }, newId);
  expect(new Set(ids).size).toBe(1000);
  expect(ids.every((id) => /^[0-9a-f]{32}$/.test(id))).toBe(true);
});
