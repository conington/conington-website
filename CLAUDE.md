@AGENTS.md


# CONington website (conington.org)

Owner: Shaun. Keep replies short and plain. This is the public site for CONington, an indie tabletop gaming convention in Covington, KY. Brand is community-first and punk-rock.

## Stack
- Next.js 16 (App Router), React 19, TypeScript, Tailwind 4
- Upstash Redis and Vercel Blob for stored data and uploads, Vercel Analytics
- Hosted on Vercel (project: conington). Code lives at github.com/conington/conington-website
- Domain DNS is at GoDaddy. Do not touch DNS or domain settings.

## Run it locally
- `npm install` once, then `npm run dev` (http://localhost:3000)
- `npm run lint` before committing, `npm run build` to check the production build
- Env var names are used in code and set in Vercel (never commit values or .env files). To pull them locally: `npx vercel env pull`

## Where things are
- `src/app/(home)` home page; `src/app/(site)` main pages (gaming calendar, the CONington Post, community events, vendor agreements, Promenade vendor application, code of conduct, 2026 in review)
- `src/app/api/*` API routes (post signup, promenade application, geocode, nearby games, games and quiz backends)
- `src/app/winter-games`, `fall-fest`, `fall-trivia`, `monster-doodles`, `character-sheet`, `grognard-con`, `haunted-server-room`: standalone game and event pages (some are kept out of the navigation)
- `src/data/gaming-listings.ts` the gaming calendar listings. Most calendar updates are data-only edits here
- `src/components` shared UI; `src/lib` helpers and per-feature logic
- `scripts/` end-to-end checks and the Promenade vendor application Apps Script setup

## How we ship
- Work on a branch, open a PR. Vercel builds a preview for each PR; merging to `main` deploys to conington.org
- Claude opens PRs itself (push the branch, open the PR); Shaun should not have to
- Small routine updates (Face Time video swaps, gaming calendar listings, similar content-only edits) can be merged without Shaun's review once lint passes and the change is checked locally
- New pages, layout changes, and anything else: open a draft PR and wait for Shaun to say so in chat before merging. Never push straight to `main`
- Batch related changes into one build rather than many small pushes
- Do one code-review pass and fix only real bugs. No rebuild loops for style nitpicks
- Run a UX review only for new pages or layout changes
- Get drafts right the first time so work does not have to be redone
- Calendar listings: verify details on the event's own page before adding, and leave out events whose links fail

## Related
- The Promenade vendor application and vendor agreement pages live in this site. The vendor application page must stay out of the navigation until January 1, 2027. The older conington-vendors repo is a separate earlier project, so don't use it unless Shaun asks.
- Marketing copy: no emojis in social posts; Facebook is @CONingtonKY, Instagram is @coningtoncov
