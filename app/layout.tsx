import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "LendLoop — Borrow what you need",
  description: "A neighborhood tool-lending board built for trust and simple handoffs.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
