import { v } from "convex/values";
import { action, internalMutation, internalQuery, query } from "./_generated/server";
import { internal } from "./_generated/api";
import { hmacHex } from "./lib/hmac";
import { currentIdentity, ensureProfile, profileFor, requireAdmin } from "./lib/auth";

export const listMine = query({
  args: {},
  handler: async (ctx) => {
    const identity = await currentIdentity(ctx);
    const [borrowed, incoming] = await Promise.all([
      ctx.db.query("loans").withIndex("by_borrower", (q) => q.eq("borrowerSubject", identity.subject)).collect(),
      ctx.db.query("loans").withIndex("by_owner", (q) => q.eq("toolOwnerSubject", identity.subject)).collect(),
    ]);
    const merged = new Map([...borrowed, ...incoming].map((loan) => [loan._id, loan]));
    return await Promise.all([...merged.values()].sort((a, b) => b.createdAt - a.createdAt).map(async (loan) => {
      const tool = await ctx.db.get(loan.toolId);
      const events = await ctx.db.query("automationEvents").withIndex("by_loan", (q) => q.eq("loanId", loan._id)).collect();
      const isMine = loan.borrowerSubject === identity.subject;
      return {
        _id: loan._id,
        toolId: loan.toolId,
        startAt: loan.startAt,
        endAt: loan.endAt,
        status: loan.status,
        createdAt: loan.createdAt,
        returnedAt: loan.returnedAt,
        lastReminderAt: loan.lastReminderAt,
        toolName: tool?.name ?? "Removed tool",
        category: tool?.category ?? "Other",
        isBorrower: isMine,
        isLender: loan.toolOwnerSubject === identity.subject,
        automationEvents: events.map(({ eventType, status, createdAt }) => ({ eventType, status, createdAt })),
      };
    }));
  },
});

export const createRequest = internalMutation({
  args: {
    subject: v.string(), email: v.optional(v.string()), name: v.optional(v.string()),
    toolId: v.id("tools"), startAt: v.number(), endAt: v.number(),
  },
  handler: async (ctx, args) => {
    const profile = await ensureProfile(ctx, { subject: args.subject, email: args.email, name: args.name });
    const tool = await ctx.db.get(args.toolId);
    if (!tool) throw new Error("This tool is not currently available.");
    if (tool.ownerSubject === args.subject) throw new Error("You cannot request your own tool.");
    if (args.startAt < Date.now() - 60_000 || args.endAt <= args.startAt) throw new Error("Choose a valid future date range.");
    const approved = (await ctx.db.query("loans").withIndex("by_tool_status", (q) => q.eq("toolId", args.toolId)).collect()).filter((loan) => loan.status === "approved");
    if (approved.some((loan) => args.startAt <= loan.endAt && args.endAt >= loan.startAt)) throw new Error("The tool is already reserved for those dates.");
    return await ctx.db.insert("loans", {
      toolId: tool._id,
      toolOwnerSubject: tool.ownerSubject,
      borrowerSubject: profile!.subject,
      startAt: args.startAt,
      endAt: args.endAt,
      status: "pending",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
  },
});

export const changeStatusInternal = internalMutation({
  args: { loanId: v.id("loans"), subject: v.string(), nextStatus: v.union(v.literal("approved"), v.literal("declined"), v.literal("returned")) },
  handler: async (ctx, { loanId, subject, nextStatus }) => {
    const loan = await ctx.db.get(loanId);
    if (!loan) throw new Error("Request not found.");
    const profile = await profileFor(ctx, subject);
    const isAdmin = profile?.role === "admin";
    if (nextStatus === "approved" || nextStatus === "declined") {
      if (loan.toolOwnerSubject !== subject && !isAdmin) throw new Error("Only the lender can respond to this request.");
      if (loan.status !== "pending") throw new Error("This request has already been handled.");
      if (nextStatus === "approved") {
        const active = (await ctx.db.query("loans").withIndex("by_tool_status", (q) => q.eq("toolId", loan.toolId)).collect()).filter((other) => other.status === "approved");
        if (active.some((other) => other._id !== loanId && loan.startAt <= other.endAt && loan.endAt >= other.startAt)) throw new Error("Another request already reserves this tool for those dates.");
      }
    } else {
      if (loan.borrowerSubject !== subject && !isAdmin) throw new Error("Only the borrower can mark this loan returned.");
      if (loan.status !== "approved") throw new Error("Only an approved loan can be marked returned.");
    }
    const now = Date.now();
    await ctx.db.patch(loanId, { status: nextStatus, updatedAt: now, ...(nextStatus === "returned" ? { returnedAt: now } : {}) });
    if (nextStatus === "approved" || nextStatus === "returned") {
      const active = (await ctx.db.query("loans").withIndex("by_tool_status", (q) => q.eq("toolId", loan.toolId)).collect()).filter((other) => other.status === "approved");
      const tool = await ctx.db.get(loan.toolId);
      if (tool) await ctx.db.patch(tool._id, { available: active.length > 0, updatedAt: now });
    }
    return { loanId, status: nextStatus, toolId: loan.toolId, borrowerSubject: loan.borrowerSubject, toolOwnerSubject: loan.toolOwnerSubject };
  },
});

async function notifyN8n(payload: Record<string, unknown>) {
  const url = process.env.N8N_REQUEST_WEBHOOK_URL;
  const secret = process.env.N8N_WEBHOOK_HMAC_SECRET;
  if (!url || !secret) return "not_configured" as const;
  const body = JSON.stringify(payload);
  const timestamp = String(Date.now());
  const signature = await hmacHex(secret, `${timestamp}.${body}`);
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", "x-lendloop-timestamp": timestamp, "x-lendloop-signature": signature },
      body,
      signal: AbortSignal.timeout(8000),
    });
    return response.ok ? "sent" as const : "failed" as const;
  } catch {
    return "failed" as const;
  }
}

export const requestTool = action({
  args: { toolId: v.id("tools"), startAt: v.number(), endAt: v.number() },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Sign in to request a tool.");
    const loanId = await ctx.runMutation(internal.loans.createRequest, {
      subject: identity.subject,
      email: identity.email,
      name: identity.name,
      ...args,
    });
    const payload = await ctx.runQuery(internal.loans.automationPayload, { loanId, eventType: "request.created" });
    const automation = await notifyN8n({ eventId: `request:${loanId}`, ...payload });
    await ctx.runMutation(internal.loans.recordNotification, { eventKey: `request:${loanId}`, loanId, eventType: "request.created", status: automation === "sent" ? "sent" : "failed", detail: automation === "sent" ? undefined : automation === "failed" ? "n8n request webhook did not respond successfully" : "n8n request webhook is not configured" });
    return { loanId, automation };
  },
});

export const changeStatus = action({
  args: { loanId: v.id("loans"), nextStatus: v.union(v.literal("approved"), v.literal("declined"), v.literal("returned")) },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Sign in to update a loan.");
    const changed = await ctx.runMutation(internal.loans.changeStatusInternal, { ...args, subject: identity.subject });
    const eventType = `request.${changed.status}`;
    const payload = await ctx.runQuery(internal.loans.automationPayload, { loanId: changed.loanId, eventType });
    const eventKey = `status:${changed.loanId}:${changed.status}`;
    const automation = await notifyN8n({ eventId: eventKey, ...payload });
    await ctx.runMutation(internal.loans.recordNotification, { eventKey, loanId: changed.loanId, eventType, status: automation === "sent" ? "sent" : "failed", detail: automation === "sent" ? undefined : automation === "failed" ? "n8n request webhook did not respond successfully" : "n8n request webhook is not configured" });
    return { status: changed.status, automation };
  },
});

export const recordNotification = internalMutation({
  args: { eventKey: v.string(), loanId: v.id("loans"), eventType: v.string(), status: v.union(v.literal("sent"), v.literal("failed")), detail: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const existing = await ctx.db.query("automationEvents").withIndex("by_event_key", (q) => q.eq("eventKey", args.eventKey)).unique();
    if (existing) return existing._id;
    return await ctx.db.insert("automationEvents", { ...args, createdAt: Date.now() });
  },
});

export const automationPayload = internalQuery({
  args: { loanId: v.id("loans"), eventType: v.string() },
  handler: async (ctx, { loanId, eventType }) => {
    const loan = await ctx.db.get(loanId);
    if (!loan) throw new Error("Loan not found.");
    const tool = await ctx.db.get(loan.toolId);
    const recipientSubject = eventType === "request.created" || eventType === "request.returned" ? loan.toolOwnerSubject : loan.borrowerSubject;
    const recipient = await profileFor(ctx, recipientSubject);
    return {
      eventType,
      loanId,
      toolName: tool?.name ?? "Tool",
      status: loan.status,
      startAt: loan.startAt,
      endAt: loan.endAt,
      recipientEmail: recipient?.email ?? null,
      recipientName: recipient?.name ?? "Neighbor",
    };
  },
});

export const overdueForReminder = internalQuery({
  args: { now: v.number() },
  handler: async (ctx, { now }) => {
    const loans = (await ctx.db.query("loans").withIndex("by_status_end", (q) => q.eq("status", "approved")).collect()).filter((loan) => loan.endAt < now);
    const dayKey = new Date(now).toISOString().slice(0, 10);
    const results = await Promise.all(loans.map(async (loan) => {
      const eventKey = `overdue:${loan._id}:${dayKey}`;
      const priorEvents = await ctx.db.query("automationEvents").withIndex("by_loan", (q) => q.eq("loanId", loan._id)).collect();
      if (priorEvents.some((event) => event.eventKey === eventKey && event.status === "sent")) return null;
      const borrower = await profileFor(ctx, loan.borrowerSubject);
      const tool = await ctx.db.get(loan.toolId);
      return { loanId: loan._id, endAt: loan.endAt, borrowerEmail: borrower?.email ?? null, borrowerName: borrower?.name ?? "Neighbor", toolName: tool?.name ?? "Borrowed tool", eventKey };
    }));
    return results.filter((result) => result !== null);
  },
});

export const recordReminder = internalMutation({
  args: { eventKey: v.string(), loanId: v.id("loans"), result: v.union(v.literal("sent"), v.literal("failed")), detail: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const existing = await ctx.db.query("automationEvents").withIndex("by_event_key", (q) => q.eq("eventKey", args.eventKey)).unique();
    if (existing) {
      if (existing.status === "failed" && args.result === "sent") {
        await ctx.db.patch(existing._id, { status: "sent", detail: args.detail, createdAt: Date.now() });
        await ctx.db.patch(args.loanId, { lastReminderAt: Date.now(), updatedAt: Date.now() });
      }
      return { duplicate: true, eventId: existing._id };
    }
    const loan = await ctx.db.get(args.loanId);
    if (!loan || loan.status !== "approved") throw new Error("Loan is no longer eligible for a reminder.");
    const now = Date.now();
    const eventId = await ctx.db.insert("automationEvents", { eventKey: args.eventKey, loanId: args.loanId, eventType: "overdue.reminder", status: args.result, createdAt: now, detail: args.detail });
    if (args.result === "sent") await ctx.db.patch(args.loanId, { lastReminderAt: now, updatedAt: now });
    return { duplicate: false, eventId };
  },
});

export const adminOverview = query({
  args: {},
  handler: async (ctx) => {
    const identity = await currentIdentity(ctx);
    await requireAdmin(ctx, identity.subject);
    const loans = await ctx.db.query("loans").collect();
    const tools = await ctx.db.query("tools").collect();
    const users = await ctx.db.query("users").collect();
    return { loans: loans.length, tools: tools.length, trustedLenders: users.filter((user) => user.trustedLender).length };
  },
});

export const adminData = query({
  args: {},
  handler: async (ctx) => {
    const identity = await currentIdentity(ctx);
    await requireAdmin(ctx, identity.subject);
    const [loans, tools, users] = await Promise.all([
      ctx.db.query("loans").collect(),
      ctx.db.query("tools").collect(),
      ctx.db.query("users").collect(),
    ]);
    return {
      users,
      tools: tools.map((tool) => ({ ...tool, ownerName: tool.ownerSubject === identity.subject ? "You" : "Member" })),
      loans: await Promise.all(loans.map(async (loan) => {
        const tool = await ctx.db.get(loan.toolId);
        const borrower = await profileFor(ctx, loan.borrowerSubject);
        return { ...loan, toolName: tool?.name ?? "Removed tool", borrowerName: borrower?.name ?? "Neighbor" };
      })),
    };
  },
});
