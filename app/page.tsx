import { AppProviders } from "./providers";
import { LendLoopApp } from "../components/lendloop-app";

export default function Home() {
  const configured = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.NEXT_PUBLIC_CONVEX_URL);
  if (!configured) {
    return <main className="setup-screen">
      <div className="setup-card">
        <span className="eyebrow">TAKE-HOME · LOCAL SETUP</span>
        <div className="brand-mark">L</div>
        <h1>LendLoop</h1>
        <p>Borrow what you need. Lend what you don’t.</p>
        <div className="setup-note"><strong>Connect Clerk and Convex to start the app.</strong><br />Copy <code>.env.example</code> to <code>.env.local</code>, add your development keys, then follow the setup steps in the README.</div>
        <div className="setup-chips"><span>Next.js</span><span>Clerk</span><span>Convex</span><span>n8n</span></div>
      </div>
    </main>;
  }
  return <AppProviders><LendLoopApp /></AppProviders>;
}
