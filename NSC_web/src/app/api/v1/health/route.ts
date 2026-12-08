import { NextResponse } from "next/server";
import { withApiHandler } from "@/lib/server/api-handler";

export const GET = withApiHandler(async () => {
  return NextResponse.json({ status: "ok" });
});
