"use client";

import { SignedIn, SignedOut, SignInButton, UserButton, useUser } from "@clerk/nextjs";
import { useAction, useMutation, useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import { useEffect, useMemo, useState, type FormEvent } from "react";

const categories = ["Power tools", "Garden", "Kitchen", "Camping", "Home repair", "Other"];
const conditions = ["Like new", "Good", "Fair", "Needs care"];
type Tab = "browse" | "listings" | "requests" | "incoming" | "admin";

function Brand() {
  return <a className="brand" href="#top"><span className="brand-mark">L</span><span>LendLoop<span className="brand-dot">.</span></span></a>;
}

export function LendLoopApp() {
  const [category, setCategory] = useState("All tools");
  const publicTools = useQuery(api.tools.publicAvailable, { category: category === "All tools" ? undefined : category });
  const { isSignedIn, isLoaded } = useUser();
  return <main id="top">
    <header className="topbar"><Brand /><nav><a href="#how-it-works">How it works</a><a href="#community">Our community</a></nav><div className="top-actions"><SignedOut><SignInButton mode="modal"><button className="button button-dark">Sign in <span>↗</span></button></SignInButton></SignedOut><SignedIn><a href="#workspace" className="button button-dark">My workspace <span>↗</span></a><UserButton /></SignedIn></div></header>
    <section className="hero wrap">
      <div className="hero-copy"><span className="eyebrow"><i className="pulse" /> NEIGHBORHOOD TOOL LIBRARY</span><h1>Good tools.<br /><em>Good neighbors.</em></h1><p className="hero-lede">Borrow what you need. Lend what you don’t. A simpler way to share the tools that help us get things done.</p><div className="hero-actions"><a href="#tools" className="button button-green">Explore the board <span>↓</span></a><SignedOut><SignInButton mode="modal"><button className="button button-plain">Sign in to lend or borrow <span>↗</span></button></SignInButton></SignedOut><SignedIn><a href="#workspace" className="button button-plain">Open my workspace <span>↗</span></a></SignedIn></div><div className="hero-proof"><div className="avatar-stack"><b>J</b><b>M</b><b>A</b><b>+</b></div><span><strong>Share more, buy less.</strong><br />Built for the block you call home.</span></div></div>
      <div className="hero-art" aria-label="Illustration of a shared neighborhood tool shelf"><div className="sun-orb"/><div className="art-label label-top">A little give<br />goes a long way <span>✳</span></div><div className="art-house"><div className="house-roof"/><div className="house-body"><div className="house-window"/><div className="house-door"/></div><div className="plant plant-one">✳</div><div className="plant plant-two">✳</div></div><div className="tool-card tool-card-one"><span className="tool-emoji">🪜</span><small>ON THE BLOCK</small><b>Step ladder</b></div><div className="tool-card tool-card-two"><span className="tool-emoji">🧰</span><small>READY TO LEND</small><b>Tool kit</b></div><span className="art-spark spark-one">✳</span><span className="art-spark spark-two">✳</span></div>
    </section>
    <section className="ticker"><div>NEIGHBORS HELP NEIGHBORS <span>✳</span> SHARE A DRILL, NOT A DUSTY DRAWER <span>✳</span> SMALL THINGS, BIG COMMUNITY <span>✳</span> NEIGHBORS HELP NEIGHBORS <span>✳</span> SHARE A DRILL, NOT A DUSTY DRAWER <span>✳</span></div></section>
    <section className="board-section wrap" id="tools"><div className="section-heading"><div><span className="eyebrow">THE COMMUNITY BOARD</span><h2>What’s around <em>the corner.</em></h2></div><p>See what’s available from neighbors near you. Sign in to request a loan or add a tool of your own.</p></div><div className="filter-row"><div className="filter-tabs">{["All tools", ...categories].map((item) => <button key={item} onClick={() => setCategory(item)} className={category === item ? "filter active" : "filter"}>{item}</button>)}</div><span className="live-note"><i className="pulse"/> Live community listings</span></div><div className="public-list">{publicTools === undefined ? <div className="empty-state">Loading the neighborhood board…</div> : publicTools.length === 0 ? <div className="empty-state">No tools in this category yet. Sign in and be the first to lend one.</div> : publicTools.map((tool: any, index: number) => <article className="public-tool" key={tool._id}><span className="tool-number">{String(index + 1).padStart(2, "0")}</span><div className="public-tool-icon">{iconFor(tool.category)}</div><div className="public-tool-name"><span>{tool.category}</span><h3>{tool.name}</h3></div><span className="available-pill"><i/> Available</span><SignedOut><SignInButton mode="modal"><button className="arrow-button" aria-label={`Sign in to request ${tool.name}`}>↗</button></SignInButton></SignedOut><SignedIn><button className="arrow-button" onClick={() => document.getElementById("workspace")?.scrollIntoView({ behavior: "smooth" })} aria-label={`Request ${tool.name}`}>↗</button></SignedIn></article>)}</div><div className="board-footer"><span>Showing available tools shared by your neighbors</span><span>NO OWNER DETAILS SHOWN ON PUBLIC BOARD</span></div></section>
    <section className="how-section" id="how-it-works"><div className="wrap"><div className="section-heading"><div><span className="eyebrow">THREE EASY STEPS</span><h2>Borrowing, <em>without the fuss.</em></h2></div><p>A little trust, a clear ask, and a tool back in good shape. That’s the whole loop.</p></div><div className="steps"><article><span className="step-no">01 / FIND</span><span className="step-icon">⌕</span><h3>Find your fix</h3><p>Browse the board and find the tool that makes your next project a little easier.</p></article><article><span className="step-no">02 / ASK</span><span className="step-icon">↗</span><h3>Send a friendly ask</h3><p>Choose your dates and request a loan. The lender gets a simple notification.</p></article><article><span className="step-no">03 / RETURN</span><span className="step-icon">↻</span><h3>Bring it back, pass it on</h3><p>Return the tool on time and keep the good-neighbor loop going.</p></article></div></div></section>
    <section className="workspace-section wrap" id="workspace"><div className="workspace-intro"><span className="eyebrow">YOUR LITTLE CORNER</span><h2>Make room for <em>more sharing.</em></h2><p>List a tool, manage requests, and keep your lending organized in one place.</p></div><SignedOut><div className="signin-card"><div className="signin-mark">↗</div><div><span className="eyebrow">MEMBERS’ WORKSPACE</span><h3>Ready to join the loop?</h3><p>Sign in to lend a hand, borrow a tool, and manage your requests.</p></div><SignInButton mode="modal"><button className="button button-dark">Sign in to continue <span>↗</span></button></SignInButton></div></SignedOut><SignedIn><Workspace /></SignedIn></section>
    <section className="closing-section" id="community"><span>LESS STUFF IN STORAGE. MORE GOOD STUFF HAPPENING.</span><h2>Better projects.<br /><em>Closer neighbors.</em></h2><SignedOut><SignInButton mode="modal"><button className="button button-green">Join the neighborhood <span>↗</span></button></SignInButton></SignedOut></section>
    <footer className="footer wrap"><Brand /><span>Made for the things we share.</span><span>© {new Date().getFullYear()} LendLoop</span></footer>
  </main>;
}

function iconFor(category: string) {
  if (/power|repair/i.test(category)) return "⚒";
  if (/garden/i.test(category)) return "♣";
  if (/kitchen/i.test(category)) return "♨";
  if (/camp/i.test(category)) return "⌁";
  return "✳";
}

function Workspace() {
  const { user } = useUser();
  const profile = useQuery(api.users.me, {});
  const ensureProfile = useMutation(api.users.ensureMyProfile);
  const [tab, setTab] = useState<Tab>("browse");
  useEffect(() => { void ensureProfile({}); }, [ensureProfile]);
  const tabs: { key: Tab; label: string }[] = [
    { key: "browse", label: "Browse tools" },
    { key: "listings", label: "My listings" },
    { key: "requests", label: "My requests" },
    { key: "incoming", label: "Incoming" },
    ...(profile?.role === "admin" ? [{ key: "admin" as Tab, label: "Admin" }] : []),
  ];
  return <div className="workspace-card"><aside className="workspace-sidebar"><div className="member-block"><div className="member-avatar">{user?.firstName?.[0] ?? "N"}</div><div><strong>{user?.firstName ?? "Neighbor"}</strong><small>{profile?.trustedLender ? "Trusted lender" : "Community member"}</small></div><span className="online-dot"/></div><div className="workspace-nav-label">MY WORKSPACE</div>{tabs.map((item) => <button key={item.key} onClick={() => setTab(item.key)} className={`workspace-nav ${tab === item.key ? "selected" : ""}`}><span>{navIcon(item.key)}</span>{item.label}<b>›</b></button>)}<div className="sidebar-help"><span>✳</span><strong>Good neighbors<br />make great projects.</strong></div></aside><div className="workspace-main"><div className="workspace-main-top"><div><span className="eyebrow">{tabLabel(tab)}</span><h3>{tabHeading(tab)}</h3></div><UserButton /></div>{tab === "browse" && <BrowseTools />}{tab === "listings" && <MyListings />}{tab === "requests" && <LoanList type="requests" />}{tab === "incoming" && <LoanList type="incoming" />}{tab === "admin" && <AdminPanel />}</div></div>;
}

function navIcon(tab: Tab) { return ({ browse: "⌕", listings: "▤", requests: "↗", incoming: "↙", admin: "⚙" } as Record<Tab, string>)[tab]; }
function tabLabel(tab: Tab) { return ({ browse: "THE COMMUNITY BOARD", listings: "YOUR TOOL SHELF", requests: "YOUR BORROWING", incoming: "FROM YOUR NEIGHBORS", admin: "COMMUNITY ADMIN" } as Record<Tab, string>)[tab]; }
function tabHeading(tab: Tab) { return ({ browse: "Find your next helper.", listings: "Your shared tools.", requests: "Requests you’ve made.", incoming: "Requests for your tools.", admin: "Keep the loop healthy." } as Record<Tab, string>)[tab]; }

function BrowseTools() {
  const [category, setCategory] = useState("All tools");
  const tools = useQuery(api.tools.listAuthenticated, { category: category === "All tools" ? undefined : category });
  const requestTool = useAction(api.loans.requestTool);
  const [range, setRange] = useState<Record<string, { start: string; end: string }>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  async function request(toolId: string) {
    const dates = range[toolId];
    if (!dates?.start || !dates?.end) { setMessage("Choose the dates you’d like to borrow the tool."); return; }
    setBusy(toolId); setMessage("");
    try { const result = await requestTool({ toolId: toolId as never, startAt: new Date(dates.start).getTime(), endAt: new Date(dates.end).getTime() }); setMessage(result.automation === "sent" ? "Request submitted; the demo notification was logged by n8n." : result.automation === "failed" ? "Request submitted, but the notification workflow needs attention." : "Request submitted. Connect n8n to enable request notifications."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Could not create request."); }
    finally { setBusy(null); }
  }
  return <><div className="member-browser-controls"><div className="inline-note">Choose a tool and dates to send a borrow request. Owners can’t request their own tools.</div><label className="member-filter">FILTER BY CATEGORY<select value={category} onChange={(event) => setCategory(event.target.value)}><option>All tools</option>{categories.map((item) => <option key={item}>{item}</option>)}</select></label></div>{message && <p className="form-message" role="status">{message}</p>}<div className="member-tool-list">{tools === undefined ? <div className="empty-state">Loading…</div> : tools.length === 0 ? <div className="empty-state">No tools in this category yet.</div> : tools.map((tool: any) => <article key={tool._id} className="member-tool"><div className="member-tool-icon">{iconFor(tool.category)}</div><div className="member-tool-info"><h4>{tool.name}</h4><span>{tool.category} · {tool.isMine ? "Your listing" : "Neighbor’s tool"}</span></div><div className="request-fields"><label>From<input type="date" onChange={(e) => setRange((r) => ({ ...r, [tool._id]: { ...r[tool._id], start: e.target.value } }))}/></label><label>To<input type="date" onChange={(e) => setRange((r) => ({ ...r, [tool._id]: { ...r[tool._id], end: e.target.value } }))}/></label></div><span className={`status-tag ${tool.available ? "available" : ""}`}>{tool.available ? "Available" : "On loan"}</span>{tool.isMine ? <span className="status-tag">Yours</span> : <button className="small-button" disabled={busy === tool._id} onClick={() => void request(tool._id)}>{busy === tool._id ? "Sending…" : "Request"} ↗</button>}</article>)}</div></>;
}

function ToolForm({ onDone, initial }: { onDone: () => void; initial?: any }) {
  const create = useMutation(api.tools.create);
  const update = useMutation(api.tools.update);
  const [name, setName] = useState(initial?.name ?? "");
  const [category, setCategory] = useState(initial?.category ?? categories[0]);
  const [condition, setCondition] = useState(initial?.condition ?? conditions[1]);
  const [description, setDescription] = useState(initial?.description ?? "");
  const [error, setError] = useState("");
  async function submit(event: FormEvent) {
    event.preventDefault(); setError("");
    try {
      const payload = { name, category, condition, description };
      if (initial?._id) await update({ ...payload, toolId: initial._id }); else await create(payload);
      onDone();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not save listing."); }
  }
  return <form className="tool-form" onSubmit={(event) => void submit(event)}><div className="form-header"><div><span className="eyebrow">{initial ? "EDIT A LISTING" : "ADD TO THE COMMUNITY"}</span><h4>{initial ? "Update your tool" : "List a tool"}</h4></div></div><label>Tool name<input maxLength={80} required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Cordless drill"/></label><div className="form-grid"><label>Category<select value={category} onChange={(e) => setCategory(e.target.value)}>{categories.map((value) => <option key={value}>{value}</option>)}</select></label><label>Condition<select value={condition} onChange={(e) => setCondition(e.target.value)}>{conditions.map((value) => <option key={value}>{value}</option>)}</select></label></div><label>Description<textarea maxLength={500} rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Share anything a borrower should know."/></label>{error && <p className="form-error">{error}</p>}<button className="button button-green" type="submit">{initial ? "Save changes" : "Add to the board"} <span>↗</span></button></form>;
}

function MyListings() {
  const listings = useQuery(api.tools.myListings, {});
  const remove = useMutation(api.tools.remove);
  const [editing, setEditing] = useState<any | null>(null);
  const [message, setMessage] = useState("");
  return <div className="listings-layout"><div><div className="member-tool-list">{listings === undefined ? <div className="empty-state">Loading…</div> : listings.length === 0 ? <div className="empty-state">You haven’t listed a tool yet.</div> : listings.map((tool: any) => <article key={tool._id} className="member-tool"><div className="member-tool-icon">{iconFor(tool.category)}</div><div className="member-tool-info"><h4>{tool.name}</h4><span>{tool.category} · {tool.condition}</span></div><span className={tool.available ? "status-tag available" : "status-tag"}>{tool.available ? "Available" : "On loan"}</span><button className="text-button" onClick={() => setEditing(tool)}>Edit</button><button className="text-button danger" onClick={() => void remove({ toolId: tool._id }).then(() => setMessage("Listing removed.")).catch((e) => setMessage(e.message))}>Remove</button></article>)}</div>{message && <p className="form-message">{message}</p>}</div><ToolForm key={editing?._id ?? "new"} initial={editing ?? undefined} onDone={() => setEditing(null)}/></div>;
}

function LoanList({ type }: { type: "requests" | "incoming" }) {
  const loans = useQuery(api.loans.listMine, {});
  const changeStatus = useAction(api.loans.changeStatus);
  const [message, setMessage] = useState("");
  const visible = useMemo(() => (loans ?? []).filter((loan: any) => type === "requests" ? loan.isBorrower : loan.isLender), [loans, type]);
  async function act(loanId: string, nextStatus: "approved" | "declined" | "returned") {
    try {
      const result = await changeStatus({ loanId: loanId as never, nextStatus });
      const actionText = nextStatus === "approved" ? "Request approved" : nextStatus === "declined" ? "Request declined" : "Marked as returned";
      setMessage(result.automation === "sent" ? `${actionText}. The demo notification was logged by n8n.` : result.automation === "failed" ? `${actionText}, but the notification workflow needs attention.` : `${actionText}. Connect n8n to enable notifications.`);
    }
    catch (error) { setMessage(error instanceof Error ? error.message : "Could not update request."); }
  }
  return <>{message && <p className="form-message" role="status">{message}</p>}<div className="loan-list">{loans === undefined ? <div className="empty-state">Loading…</div> : visible.length === 0 ? <div className="empty-state">{type === "requests" ? "No borrowing requests yet." : "No one has requested one of your tools yet."}</div> : visible.map((loan: any) => <article className="loan-card" key={loan._id}><div className="loan-card-top"><div className="member-tool-icon">{iconFor(loan.category)}</div><div><span className="eyebrow">{type === "incoming" ? "INCOMING REQUEST" : "YOUR REQUEST"}</span><h4>{loan.toolName}</h4></div><span className={`loan-status ${loan.status}`}>{loan.status}</span></div><div className="loan-dates"><span>FROM <b>{new Date(loan.startAt).toLocaleDateString()}</b></span><span>TO <b>{new Date(loan.endAt).toLocaleDateString()}</b></span></div><div className="loan-actions">{type === "incoming" && loan.status === "pending" && <><button className="small-button" onClick={() => void act(loan._id, "approved")}>Approve</button><button className="small-button secondary" onClick={() => void act(loan._id, "declined")}>Decline</button></>}{type === "requests" && loan.status === "approved" && <button className="small-button" onClick={() => void act(loan._id, "returned")}>Mark returned ↗</button>}</div>{loan.automationEvents?.length > 0 && <div className="event-line">Automation · {loan.automationEvents.slice(-1).map((event: any) => `${event.eventType.replace(".", " ")} ${event.status}`).join("")}</div>}</article>)}</div></>;
}

function AdminPanel() {
  const data = useQuery(api.loans.adminData, {});
  const trust = useMutation(api.tools.setTrustedLender);
  const remove = useMutation(api.tools.remove);
  const [message, setMessage] = useState("");
  if (data === undefined) return <div className="empty-state">Loading admin view…</div>;
  return <div className="admin-grid"><div className="admin-stat"><span>TOOLS</span><strong>{data.tools.length}</strong></div><div className="admin-stat"><span>LOANS</span><strong>{data.loans.length}</strong></div><div className="admin-stat"><span>MEMBERS</span><strong>{data.users.length}</strong></div>{message && <p className="form-message">{message}</p>}<h4>Member trust</h4><div className="member-tool-list">{data.users.map((person: any) => <article className="member-tool" key={person._id}><div className="member-tool-icon">✳</div><div className="member-tool-info"><h4>{person.name || "Neighbor"}</h4><span>{person.email || "No email on profile"}</span></div><button className="text-button" onClick={() => void trust({ subject: person.subject, trusted: !person.trustedLender }).then(() => setMessage("Trust status updated."))}>{person.trustedLender ? "Remove trusted" : "Mark trusted"}</button></article>)}</div><h4>All loans</h4><div className="member-tool-list">{data.loans.map((loan: any) => <article className="member-tool" key={loan._id}><div className="member-tool-info"><h4>{loan.toolName}</h4><span>{loan.status} · {new Date(loan.startAt).toLocaleDateString()}–{new Date(loan.endAt).toLocaleDateString()}</span></div><span>{loan.borrowerName}</span></article>)}</div><h4>All listings</h4><div className="member-tool-list">{data.tools.map((tool: any) => <article className="member-tool" key={tool._id}><div className="member-tool-icon">{iconFor(tool.category)}</div><div className="member-tool-info"><h4>{tool.name}</h4><span>{tool.category} · {tool.ownerName}</span></div><button className="text-button danger" onClick={() => void remove({ toolId: tool._id }).then(() => setMessage("Listing removed."))}>Remove</button></article>)}</div></div>;
}
