import type { NextRequest } from "next/server";
import { redirect } from "next/navigation";
import { getViewer } from "@/lib/server/session";

/** Where the installed app and notifications open: the current role's screen. */
export function GET(request: NextRequest) {
  const role = getViewer(request)?.role;
  redirect(role === "owner" ? "/owner" : role === "lender" ? "/review" : "/");
}
