import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  users: defineTable({
    subject: v.string(),
    email: v.optional(v.string()),
    name: v.optional(v.string()),
    role: v.union(v.literal("user"), v.literal("admin")),
    trustedLender: v.boolean(),
    createdAt: v.number(),
  }).index("by_subject", ["subject"]),
  tools: defineTable({
    ownerSubject: v.string(),
    name: v.string(),
    category: v.string(),
    condition: v.string(),
    description: v.string(),
    available: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_available", ["available"])
    .index("by_owner", ["ownerSubject"])
    .index("by_category_available", ["category", "available"]),
  loans: defineTable({
    toolId: v.id("tools"),
    toolOwnerSubject: v.string(),
    borrowerSubject: v.string(),
    startAt: v.number(),
    endAt: v.number(),
    status: v.union(
      v.literal("pending"),
      v.literal("approved"),
      v.literal("declined"),
      v.literal("returned"),
    ),
    createdAt: v.number(),
    updatedAt: v.number(),
    returnedAt: v.optional(v.number()),
    lastReminderAt: v.optional(v.number()),
  })
    .index("by_borrower", ["borrowerSubject"])
    .index("by_owner", ["toolOwnerSubject"])
    .index("by_status_end", ["status", "endAt"])
    .index("by_tool_status", ["toolId", "status"]),
  automationEvents: defineTable({
    eventKey: v.string(),
    loanId: v.id("loans"),
    eventType: v.string(),
    status: v.union(v.literal("sent"), v.literal("failed")),
    createdAt: v.number(),
    detail: v.optional(v.string()),
  }).index("by_event_key", ["eventKey"]).index("by_loan", ["loanId"]),
});
