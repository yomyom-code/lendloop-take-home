import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { verifySignedRequest } from "./lib/hmac";

const http = httpRouter();

http.route({
  path: "/n8n/overdue-loans",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const rawBody = await request.text();
    if (!(await verifySignedRequest(request, rawBody))) return new Response("Unauthorized", { status: 401 });
    const loans = await ctx.runQuery(internal.loans.overdueForReminder, { now: Date.now() });
    return Response.json({ loans });
  }),
});

http.route({
  path: "/n8n/reminder-result",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const rawBody = await request.text();
    if (!(await verifySignedRequest(request, rawBody))) return new Response("Unauthorized", { status: 401 });
    let body: { eventKey?: string; loanId?: string; result?: "sent" | "failed"; detail?: string };
    try {
      body = JSON.parse(rawBody);
    } catch {
      return new Response("Invalid JSON", { status: 400 });
    }
    if (!body.eventKey || !body.loanId || !body.result || !["sent", "failed"].includes(body.result)) {
      return new Response("Invalid reminder result", { status: 400 });
    }
    try {
      const result = await ctx.runMutation(internal.loans.recordReminder, {
        eventKey: body.eventKey,
        loanId: body.loanId as never,
        result: body.result,
        detail: body.detail?.slice(0, 240),
      });
      return Response.json({ ok: true, ...result });
    } catch {
      return new Response("Could not record reminder result", { status: 409 });
    }
  }),
});

export default http;
