# LendLoop

**Borrow what you need. Lend what you don’t.** LendLoop is a small neighborhood tool-lending board built as a Full-Stack Developer take-home. It uses Next.js App Router, Clerk, Convex, and n8n.

## What’s here

- Public board: available tools by name and category only; owner details stay private.
- Signed-in workspace: browse and filter tools, create/edit/remove your listings, request date ranges, approve or decline requests for your own tools, and mark your loans returned.
- Convex authorization: ownership, role, transition, and date-conflict checks are enforced in Convex functions, not just hidden in the UI.
- Admin controls: remove any listing, review all loans, and mark a member as a trusted lender. New users default to `user`; admin promotion is a deliberate operator action.
- n8n exports: signed request notifications, daily overdue reminders, idempotent Convex reminder write-backs, retries, and an error workflow.
- Default notifications are mock deliveries retained in n8n execution history. No email or messaging credentials are required for the demo.

## Local setup

Requirements: Node.js 20+, npm, a Clerk development application, a Convex deployment, and Docker Desktop if you want to run n8n locally.

1. Install packages and create local env files:

   ```powershell
   npm install
   Copy-Item .env.example .env.local
   Copy-Item .env.example .env
   ```

2. In Clerk, create a development application and a JWT template named `convex`. Set `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, and `CLERK_JWT_ISSUER_DOMAIN` in `.env.local`. The issuer domain must match the Clerk JWT issuer for the `convex` template. Include the email and name claims in the template if you want n8n notification events to include a recipient address and display name.

3. Start Convex and sign in to your development deployment:

   ```powershell
   npx convex dev
   ```

   Copy the deployment URL into `NEXT_PUBLIC_CONVEX_URL`. In Convex, set `CLERK_JWT_ISSUER_DOMAIN`, `N8N_WEBHOOK_HMAC_SECRET`, and `N8N_REQUEST_WEBHOOK_URL` as deployment environment variables. The app and n8n must use the same HMAC secret. Use a newly generated random value, not the example text.

   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

   Generate a different random value for `N8N_ENCRYPTION_KEY`. Set `CONVEX_SITE_URL` to the deployment’s HTTP Actions URL ending in `.convex.site`, both where n8n can read it and in `.env` for Docker Compose.

4. Start the web app:

   ```powershell
   npm run dev
   ```

   Open `http://localhost:3000`. On the first authenticated visit, LendLoop creates a user profile with the `user` role.

   The public board starts empty. Sign in, open **My listings**, and add a tool to populate the demo board. Use a second Clerk test account to try the borrower and lender flows.

5. Optional: start local n8n:

   ```powershell
   docker compose up -d
   ```

   Open `http://localhost:5678`, finish n8n’s local owner setup, and import the JSON files in `n8n/workflows/`. Activate **LendLoop — Signed request notifications**, **LendLoop — Daily overdue reminders**, and **LendLoop — Automation error visibility**. The request webhook path is `/webhook/lendloop-request`.

   Convex cloud actions cannot reach `localhost` on your computer. For the request notification flow, use a publicly reachable HTTPS n8n URL (or a temporary secure tunnel during local development) for `N8N_REQUEST_WEBHOOK_URL`. The daily reminder flow calls the public Convex HTTP Actions URL. Keep the n8n editor restricted to trusted operators.

6. To enable an admin account, sign in once, then use the Convex dashboard to change that user row’s `role` from `user` to `admin`. There is intentionally no public self-service role promotion.

## Environment variables

| Variable | Used by | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Next.js | Clerk client initialization |
| `CLERK_SECRET_KEY` | Next.js middleware/server | Clerk server authentication |
| `NEXT_PUBLIC_CONVEX_URL` | Next.js | Convex deployment URL |
| `CLERK_JWT_ISSUER_DOMAIN` | Convex | Validates Clerk-issued identity tokens |
| `N8N_REQUEST_WEBHOOK_URL` | Convex actions | Active n8n request notification webhook |
| `N8N_WEBHOOK_HMAC_SECRET` | Convex + n8n | Shared HMAC key for both directions |
| `CONVEX_SITE_URL` | n8n | Convex HTTP Actions base URL |
| `N8N_ENCRYPTION_KEY` | n8n | Encrypts n8n credentials at rest |
| `GENERIC_TIMEZONE` | n8n | Schedule timezone; defaults to `Africa/Lagos` |

Never commit `.env`, `.env.local`, Clerk keys, HMAC secrets, n8n credentials, or real notification credentials. `.gitignore` excludes env files and the n8n data volume is kept in a Docker-managed volume.

## Automation design

### Request notifications

Convex creates the request first, then posts a minimal event to n8n. The payload contains the event ID/type, the relevant recipient, tool name, status, and requested dates. Convex signs `timestamp + "." + exact JSON body` with HMAC-SHA256. n8n checks the signature and a five-minute timestamp window before logging the mock notification. Configure a real email or chat node in n8n if a delivery channel is needed.

### Overdue reminders

The daily schedule signs a request to `/n8n/overdue-loans`. Convex verifies the signature and returns only overdue loans plus the borrower contact needed for the reminder. n8n logs a mock delivery, then signs a write-back to `/n8n/reminder-result`. Convex verifies it and upserts the result by a stable `eventKey`; retries do not create duplicate reminder events. A later successful retry can update an earlier failed event.

HTTP nodes retry up to three times. Failed executions are retained by n8n and the error workflow formats a visible execution summary. The mock notification is not a production delivery channel; attach and configure an email/chat node before real use.

## Security and data-minimization choices

- The public Convex query returns only tool name and category. Authenticated tool data omits owner identity; loan records are visible only to their borrower or lender, except to admins.
- Every write derives the acting subject from Clerk identity in Convex. User role defaults to `user`; admin-only access is checked server-side.
- The app prevents self-borrowing, validates date ranges, checks overlapping approved loans when requests are created and approved, and restricts status transitions to the participants.
- n8n HTTP endpoints are signed in both directions with HMAC-SHA256, reject stale timestamps, and compare signatures without early string exit. Reminder write-backs are idempotent.
- The mock workflows log a minimal event, not tool descriptions or unrelated profile fields. Real delivery should pass only recipient, tool name, event type/status, and necessary dates.
- `.env*` is ignored. No tokens or credentials are included in the exported workflows. The Docker service binds to loopback for local work.
- `N8N_BLOCK_ENV_ACCESS_IN_NODE=false` is enabled so the self-hosted Code nodes can read the HMAC secret. Keep the n8n instance private, restrict workflow editing to trusted operators, and do not import untrusted workflows into it.

## Production changes

Before a real launch, I would replace mock deliveries with a provider credential stored in n8n, move n8n behind authenticated HTTPS, rotate and scope secrets, bootstrap admins through a reviewed operational process, add rate limits and abuse controls, review retention/consent requirements, configure structured observability and alerts, and add concurrency-safe reservation logic plus tests for authorization and overlapping date ranges.
