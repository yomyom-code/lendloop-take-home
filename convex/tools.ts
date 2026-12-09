import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { currentIdentity, ensureProfile, profileFor, requireAdmin } from "./lib/auth";

const categoryArg = v.string();

export const publicAvailable = query({
  args: { category: v.optional(categoryArg) },
  handler: async (ctx, { category }) => {
    const rows = category
      ? (await ctx.db.query("tools").withIndex("by_category_available", (q) => q.eq("category", category)).collect()).filter((tool) => tool.available)
      : await ctx.db.query("tools").withIndex("by_available", (q) => q.eq("available", true)).collect();
    // Public queries intentionally return no owner, condition, description, or contact data.
    return rows.map(({ _id, name, category: toolCategory }) => ({ _id, name, category: toolCategory }));
  },
});

export const listAuthenticated = query({
  args: { category: v.optional(categoryArg) },
  handler: async (ctx, { category }) => {
    const identity = await currentIdentity(ctx);
    const rows = await ctx.db.query("tools").collect();
    return rows.filter((tool) => !category || tool.category === category).map((tool) => ({
      _id: tool._id,
      name: tool.name,
      category: tool.category,
      condition: tool.condition,
      description: tool.description,
      available: tool.available,
      isMine: tool.ownerSubject === identity.subject,
    }));
  },
});

export const myListings = query({
  args: {},
  handler: async (ctx) => {
    const identity = await currentIdentity(ctx);
    return await ctx.db.query("tools").withIndex("by_owner", (q) => q.eq("ownerSubject", identity.subject)).collect();
  },
});

export const create = mutation({
  args: {
    name: v.string(), category: v.string(), condition: v.string(), description: v.string(),
  },
  handler: async (ctx, args) => {
    const identity = await currentIdentity(ctx);
    await ensureProfile(ctx, identity);
    const name = args.name.trim();
    const description = args.description.trim();
    if (name.length < 2 || name.length > 80) throw new Error("Tool name must be 2–80 characters.");
    if (description.length > 500) throw new Error("Description must be 500 characters or less.");
    return await ctx.db.insert("tools", {
      ownerSubject: identity.subject,
      name,
      category: args.category,
      condition: args.condition,
      description,
      available: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
  },
});

export const update = mutation({
  args: {
    toolId: v.id("tools"), name: v.string(), category: v.string(), condition: v.string(), description: v.string(),
  },
  handler: async (ctx, args) => {
    const identity = await currentIdentity(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool) throw new Error("Tool not found.");
    const profile = await profileFor(ctx, identity.subject);
    if (tool.ownerSubject !== identity.subject && profile?.role !== "admin") throw new Error("You can edit only your own listings.");
    const name = args.name.trim();
    if (name.length < 2 || name.length > 80 || args.description.trim().length > 500) throw new Error("Check the tool name and description lengths.");
    await ctx.db.patch(tool._id, { name, category: args.category, condition: args.condition, description: args.description.trim(), updatedAt: Date.now() });
  },
});

export const remove = mutation({
  args: { toolId: v.id("tools") },
  handler: async (ctx, { toolId }) => {
    const identity = await currentIdentity(ctx);
    const tool = await ctx.db.get(toolId);
    if (!tool) return;
    const profile = await profileFor(ctx, identity.subject);
    if (tool.ownerSubject !== identity.subject && profile?.role !== "admin") throw new Error("You can remove only your own listings.");
    const openLoans = (await ctx.db.query("loans").withIndex("by_tool_status", (q) => q.eq("toolId", toolId)).collect()).filter((loan) => loan.status === "approved");
    if (openLoans.length) throw new Error("Return the active loan before removing this tool.");
    await ctx.db.delete(toolId);
  },
});

export const setTrustedLender = mutation({
  args: { subject: v.string(), trusted: v.boolean() },
  handler: async (ctx, args) => {
    const identity = await currentIdentity(ctx);
    await requireAdmin(ctx, identity.subject);
    const user = await profileFor(ctx, args.subject);
    if (!user) throw new Error("User profile not found.");
    await ctx.db.patch(user._id, { trustedLender: args.trusted });
  },
});
