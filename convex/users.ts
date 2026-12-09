import { mutation, query } from "./_generated/server";
import { currentIdentity, ensureProfile } from "./lib/auth";

export const me = query({
  args: {},
  handler: async (ctx) => {
    const identity = await currentIdentity(ctx);
    return await ctx.db.query("users").withIndex("by_subject", (q) => q.eq("subject", identity.subject)).unique();
  },
});

export const ensureMyProfile = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await currentIdentity(ctx);
    return await ensureProfile(ctx, identity);
  },
});
