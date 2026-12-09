"use client";

import { ClerkProvider, useAuth } from "@clerk/nextjs";
import { ConvexProviderWithClerk } from "convex/react-clerk";
import { ConvexReactClient } from "convex/react";
import { useState, type ReactNode } from "react";

const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;

export function AppProviders({ children }: { children: ReactNode }) {
  const [client] = useState(() => convexUrl ? new ConvexReactClient(convexUrl) : null);
  return (
    <ClerkProvider>
      {client ? <ConvexProviderWithClerk client={client} useAuth={useAuth}>{children}</ConvexProviderWithClerk> : children}
    </ClerkProvider>
  );
}
