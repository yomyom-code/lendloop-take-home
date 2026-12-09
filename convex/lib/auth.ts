import type { MutationCtx, QueryCtx } from "../_generated/server";

type AuthCtx = QueryCtx | MutationCtx;
type Identity = { subject: string; email?: string; name?: string };

export async function currentIdentity(ctx: AuthCtx) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) throw new Error("Sign in to continue.");
  return identity;
}

export async function profileFor(ctx: AuthCtx, subject: string) {
  return ctx.db.query("users").withIndex("by_subject", (q) => q.eq("subject", subject)).unique();
}

export async function ensureProfile(ctx: MutationCtx, identity: Identity) {
  const existing = await profileFor(ctx, identity.subject);
  if (existing) {
    const patch: { email?: string; name?: string } = {};
    if (identity.email && identity.email !== existing.email) patch.email = identity.email;
    if (identity.name && identity.name !== existing.name) patch.name = identity.name;
    if (Object.keys(patch).length) await ctx.db.patch(existing._id, patch);
    return existing;
  }
  const id = await ctx.db.insert("users", {
    subject: identity.subject,
    email: identity.email,
    name: identity.name,
    role: "user",
    trustedLender: false,
    createdAt: Date.now(),
  });
  return await ctx.db.get(id);
}

export async function requireAdmin(ctx: AuthCtx, subject: string) {
  const profile = await profileFor(ctx, subject);
  if (profile?.role !== "admin") throw new Error("Admin access required.");
  return profile;
}
