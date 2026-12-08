import { toNextJsHandler } from "better-auth/next-js";

import { auth } from "@/server/auth";
import { withApiHandler } from "@/lib/server/api-handler";

const authHandlers = toNextJsHandler(auth);

export const GET = withApiHandler(async (req) => authHandlers.GET(req));
export const POST = withApiHandler(async (req) => authHandlers.POST(req));
