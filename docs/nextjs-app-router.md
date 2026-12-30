# Next.js App Router — Deep Dive

Study notes built around this project (Next 16, App Router, Cache Components enabled). Covers how to lay out a new project, how routing really works, and the interview questions behind each piece.

---

## 1. Starting a project

```bash
npx create-next-app@latest my-app
```

What the prompts decide:

| Prompt | Why it matters |
|---|---|
| TypeScript | Typed `params`, `PageProps`, `LayoutProps` — generated per route |
| App Router | Server Components, layouts, streaming. Pages Router is legacy |
| Tailwind | Styling. v4 is CSS-first: `@import "tailwindcss"`, no `tailwind.config.js` |
| `src/` directory | Cosmetic; `app/` moves under `src/` |
| Import alias | `@/*` → repo root. Use it everywhere; relative `../../..` chains rot |

Resulting shape:

```
app/                  routes (the only folder with routing meaning)
components/           your components
  ui/                 design-system primitives
lib/                  non-React logic: API clients, validation, utils
public/               static files served at /
next.config.ts        framework config
```

Only `app/` is special to the framework. The rest is convention.

### How to think about building screens

1. **Route first.** A folder in `app/` + a `page.tsx` = a URL. Start there.
2. **Server Component by default.** Fetch data in the page. Only reach for `"use client"` when you need state, effects or event handlers.
3. **Push the client boundary down.** The page stays a Server Component; one interactive child is a Client Component. In this project: `app/chat/[roomId]/page.tsx` fetches, `components/chat/conversation.tsx` is `"use client"`.
4. **Shared chrome → `layout.tsx`.** Anything that must survive navigation without re-rendering.
5. **Async thing → give it a fallback.** `loading.tsx` for a whole segment, `<Suspense>` for a region.

---

## 2. Routing: folders are URLs

```
app/
  layout.tsx                 ← root layout, required, renders <html>/<body>
  page.tsx                   /
  (auth)/                    route group — NOT in the URL
    layout.tsx               shared shell for the auth screens
    sign-in/page.tsx         /sign-in
    sign-up/page.tsx         /sign-up
  chat/
    layout.tsx               sidebar — persists across everything below
    page.tsx                 /chat
    loading.tsx              fallback for /chat
    [roomId]/
      page.tsx               /chat/<anything>
      loading.tsx            fallback for the room
      not-found.tsx          rendered by notFound()
```

**Folders create segments. Files give them behaviour.** A folder without `page.tsx` produces no route — it's organisational only.

### The file conventions

| File | Role |
|---|---|
| `page.tsx` | Makes the segment publicly routable. **Required for a URL to exist.** |
| `layout.tsx` | Wraps the segment and everything below. Preserves state across navigation. |
| `template.tsx` | Like a layout but **remounts** on every navigation. For enter animations or per-navigation effects. |
| `loading.tsx` | Automatic `<Suspense>` boundary for the segment. |
| `error.tsx` | Error boundary. Must be a Client Component. Receives `error` and `reset`. |
| `not-found.tsx` | Rendered by `notFound()` or an unmatched route. |
| `global-error.tsx` | Catches errors in the root layout itself. Must render `<html>`/`<body>`. |
| `route.ts` | An API endpoint instead of a page. Exports `GET`, `POST`, … |
| `default.tsx` | Fallback for a parallel route slot on hard navigation. |

### Nesting

For `/chat/abc`, Next composes:

```
RootLayout
└── ChatLayout            (app/chat/layout.tsx)
    └── RoomPage          (app/chat/[roomId]/page.tsx)
```

Every `layout.tsx` on the path wraps the one below. This is why the sidebar in `app/chat/layout.tsx` appears on both `/chat` and `/chat/<id>`.

---

## 3. Dynamic segments — how `[roomId]` works

```
app/chat/[roomId]/page.tsx
```

The brackets make the segment a **wildcard**. `/chat/general`, `/chat/abc123`, `/chat/anything` all render this one file. The folder name becomes the key:

```tsx
export default async function RoomPage({
  params,
}: {
  params: Promise<{ roomId: string }>
}) {
  const { roomId } = await params
}
```

Rename the folder to `[userId]` and the key becomes `userId`. There is no central route table — the filesystem *is* the table.

### `params` is a Promise (Next 15+)

```tsx
const { roomId } = await params          // Server Component
const { roomId } = use(params)           // Client Component ("use client")
```

Why: it lets Next begin rendering the static parts of a page before request-specific values are resolved — the basis of partial prerendering. Forget the `await` and you get `undefined` plus a type error.

### All dynamic forms

| Pattern | Matches | `params` |
|---|---|---|
| `[id]` | `/users/1` | `{ id: "1" }` |
| `[...slug]` | `/docs/a/b/c` | `{ slug: ["a","b","c"] }` — **not** `/docs` |
| `[[...slug]]` | `/docs` **and** `/docs/a/b` | `{ slug: undefined }` or array |

### Rules and traps

- **One slug name per path position.** `app/chat/[roomId]` and `app/chat/[id]` can't coexist: `You cannot use different slug names for the same dynamic path`. On Windows this also fires after a case-only rename (`[roomid]` → `[roomId]`), because the filesystem is case-insensitive and the dev server caches the old name. Fix: stop the server, delete `.next`, restart.
- **Static beats dynamic.** `app/users/me/page.tsx` wins over `app/users/[id]/page.tsx` for `/users/me`. Within one file, register literal routes before wildcard ones.
- **A dynamic segment matches anything.** `/chat/garbage` renders your page with `roomId = "garbage"`. Validate and call `notFound()` — the router won't do it for you.
- `generateStaticParams()` prerenders known values at build time.

---

## 4. `loading.tsx` — what it really is

```tsx
// app/chat/loading.tsx
export default function Loading() {
  return <ChatListSkeleton />
}
```

Next wraps the segment's `page.tsx` in a Suspense boundary for you:

```tsx
<Suspense fallback={<Loading />}>
  <Page />
</Suspense>
```

**The filename is the boundary.** You never write the `<Suspense>` yourself.

### Mechanics

- **Scope:** the segment *and everything nested below it*. `app/chat/loading.tsx` covers `/chat` and every room; `app/chat/[roomId]/loading.tsx` covers only the room. The **closest** boundary wins.
- **The layout stays visible.** It sits above the boundary, so the sidebar renders immediately while only `<main>` shows the skeleton. That's the whole point.
- **Streaming:** the shell is sent with HTTP 200 immediately, then the real content streams in. Consequence: a `redirect()` that happens *after* the shell was flushed can't be an HTTP 307 — headers are gone. It arrives inside the stream and the client performs it. So `curl` shows 200 with both the skeleton and the redirect in the body. Not a bug.
- **It also fixes blocking-route warnings** under Cache Components: awaiting `params`, `cookies()`, `headers()` or uncached `fetch()` directly in a page has no fallback to show, so Next complains the route blocks navigation. Adding `loading.tsx` gives it one.

### `loading.tsx` vs manual `<Suspense>`

| | `loading.tsx` | `<Suspense>` |
|---|---|---|
| Granularity | Whole segment | Any region |
| Independent streaming of two fetches | No — one fallback | Yes — one boundary each |
| Works inside a layout | No | Yes |

A layout can't use `loading.tsx` for its own content, which is why this project's sidebar wraps each async region by hand:

```tsx
<Suspense fallback={<SidebarMeSkeleton />}><SidebarMe /></Suspense>
<Suspense fallback={<SidebarUserListSkeleton />}><SidebarUserList /></Suspense>
```

Two boundaries, two independent requests — neither waits for the other, and the static chrome paints instantly.

### Skeleton rule

The fallback must match the real content's **geometry** — same heights, gaps, paddings, avatar sizes. A mismatched skeleton causes layout shift, which is worse than a spinner. Keep component and skeleton in the same file so they can't drift (see `components/chat/user-row.tsx`).

---

## 5. Route groups `(folder)`

```
app/(auth)/sign-in/page.tsx   →  /sign-in     — "(auth)" never appears
```

Purpose: **share a layout without adding a URL segment.** This project uses `(auth)` for the split-screen auth shell. Signed-in screens could live in `(app)` with a sidebar shell — two different chromes, neither visible in the URL.

Typed route literals exclude groups: a layout at `app/(auth)/layout.tsx` is `LayoutProps<"/">`, not `LayoutProps<"/(auth)">`.

Two groups must not produce the same URL — `(a)/about/page.tsx` and `(b)/about/page.tsx` both resolve to `/about` and conflict.

---

## 6. Server vs Client Components

**Everything is a Server Component unless marked otherwise.**

| | Server (default) | Client (`"use client"`) |
|---|---|---|
| Runs | On the server, per request | Server (SSR) **and** browser |
| Can `await` | Yes, the component may be `async` | No — use `use()` |
| Hooks | No | Yes |
| Event handlers | No | Yes |
| Direct DB / secrets | Yes | **Never** — the code ships to the browser |
| Bundle cost | Zero JS | Adds to the bundle |

`"use client"` marks a **boundary**, not a file: every module imported from there joins the client bundle. So put it as low in the tree as possible.

A Server Component can render a Client Component and pass props (must be serialisable — no functions). A Client Component can't import a Server Component, but can receive one as `children`.

---

## 7. Data fetching

```tsx
export default async function Page() {
  const users = await fetchUsers()      // runs on the server, never in the browser
  return <List users={users} />
}
```

No `useEffect`, no loading state, no waterfall. The data is there when the component renders.

### Cookies don't travel automatically

The single most common 401. A Server Component's `fetch` runs in Node — there's no cookie jar, so `credentials: "include"` does nothing. Forward them by hand:

```ts
const cookieHeader = (await cookies()).toString()
fetch(url, { headers: { cookie: cookieHeader }, cache: "no-store" })
```

In the browser the same call works because the browser attaches cookies itself — which is why this breaks only in Server Components.

### Parallel vs waterfall

```ts
const a = await fetchA()                        // waterfall: 2 round trips
const b = await fetchB()

const [a, b] = await Promise.all([fetchA(), fetchB()])   // parallel
```

### Caching and `cacheComponents`

Next 16 with `cacheComponents: true` inverts the old default: data is **uncached unless you say otherwise**. Mark cacheable work with `"use cache"` (plus `cacheLife` / `cacheTag`); anything request-specific needs a Suspense boundary so the static shell can still prerender.

`cache: "no-store"` on per-user data is mandatory — cache it and user A sees user B's data.

---

## 8. Navigation

### `<Link>` vs `<a>`

`<a>` reloads the whole document: state lost, layouts remount, full re-download. `<Link>` does a client-side transition — only the changed segments re-render, layouts stay mounted — and prefetches the target when it enters the viewport.

An empty `<Link href="/x" />` renders an invisible anchor. Children are the clickable content.

### `useRouter` (Client Components)

```tsx
import { useRouter } from "next/navigation"   // NOT next/router (Pages Router)

router.push("/chat")       // adds a history entry
router.replace("/chat")    // replaces it — correct after sign-in/sign-out
router.refresh()           // re-runs Server Components, keeps client state
router.back()
```

**`refresh()` after auth changes.** Next caches rendered Server Component output on the client. After signing in, a cached render made *before* the cookie existed may still say "signed out". `refresh()` discards it. Refresh first, navigate second.

### Server-side navigation

```ts
redirect("/sign-in")   // throws — nothing after it runs; keep it outside try/catch
notFound()             // renders the nearest not-found.tsx
```

Hooks don't exist on the server; these are the equivalents. `redirect` sends a 307 if headers haven't been flushed, otherwise it travels in the stream.

---

## 9. Auth patterns

Three layers in this project, each doing a different job:

**1. `/` decides where to send you**
```tsx
const hasSession = (await cookies()).has("token")
redirect(hasSession ? "/chat" : "/sign-in")
```
Only possible server-side: an httpOnly cookie is invisible to `document.cookie`. A client-side check means render → flash the wrong screen → redirect.

**2. The page handles a bad session**
```ts
if (error instanceof ApiError && error.status === 401) redirect("/sign-in")
throw error
```

**3. The API is the actual boundary.** The cookie *existing* proves nothing — anyone can set `token=anything`. The redirect is UX; `verifyToken` on the backend is security. Never gate data on the frontend.

---

## 9b. State, refs, and resetting on prop change

Two patterns that came out of wiring the chat UI, both common interview ground.

### Resetting state when a prop changes — use `key`, not an effect

```tsx
useEffect(() => { setMessages(initial) }, [initial])   // ✗ anti-pattern
```

React's own lint rule rejects this (`react-hooks/set-state-in-effect`): it renders once with stale data, then immediately again — a cascading render — and the intermediate frame is visible. The idiomatic fix is to let the identity of the component change:

```tsx
<Conversation key={roomId} initialMessages={history} />
```

A new `key` unmounts and remounts the component, so `useState(initialMessages)` simply initialises with the new value. No sync code, no stale window. **"How do you reset state when a prop changes?" → change the key.**

### Use a ref when correctness depends on *between* renders

```ts
const seenIds = useRef(new Set())
if (seenIds.current.has(id)) return
seenIds.current.add(id)
```

A `setState` updater sees only the writes queued so far. Two event handlers firing in the same tick each check a snapshot that lacks the other's write — so both append, and a state-based duplicate check silently fails. A ref is read and written synchronously.

Rule of thumb: **state for what you render, refs for what you need to be true immediately.** Deduplication, in-flight request tracking, "has this already run", and any value read inside an event handler that can fire twice before React commits.

### Client singletons and Fast Refresh

A module-level singleton (a socket, a cache, an analytics client) is re-evaluated by Fast Refresh when its module changes. The variable resets, a new instance is created — and the **old** one may still be alive with handlers attached from the previous component instance. Symptoms appear only in dev and vanish after a hard refresh.

Two defences: make the effect's cleanup remove listeners **by reference**, and make the logic idempotent (dedupe by server id) so a ghost listener can't corrupt state.

## 10. Metadata

```tsx
export const metadata = { title: "Chats · App" }                 // static
export async function generateMetadata({ params }) { ... }       // dynamic
```

Merges down the layout tree — children override, parents fill gaps. Server-rendered, so it works for crawlers and link previews.

---

## 11. Interview questions

**Q: App Router vs Pages Router?**
App Router: Server Components by default, nested layouts that preserve state, streaming with Suspense, file conventions (`loading`/`error`/`not-found`), `app/` directory. Pages Router: `pages/`, everything client-side by default, `getServerSideProps`/`getStaticProps`, layouts via a custom `_app`.

**Q: What makes a URL exist?**
A `page.tsx` (or `route.ts`) in the folder. Folders alone create segments but no route.

**Q: Why must a root layout exist, and what's special about it?**
It's the only place `<html>` and `<body>` are rendered, and it wraps every route. It never unmounts, so state inside it survives all navigation.

**Q: `layout.tsx` vs `template.tsx`?**
Layouts persist and keep state across navigation; templates remount per navigation. Use a template when you need a fresh mount — enter animations, per-navigation effects.

**Q: How do dynamic routes work?**
`[param]` folders are wildcards; the folder name becomes the key in `params`. `[...slug]` catches multiple segments, `[[...slug]]` also matches the parent path. `params` is a Promise in Next 15+.

**Q: Why is `params` a Promise now?**
So rendering can start before request-specific data resolves — it enables partial prerendering of the static shell. Await it in Server Components, `use()` it in Client Components.

**Q: What does `loading.tsx` actually do?**
It becomes the `fallback` of an implicit `<Suspense>` wrapping the segment. The layout above stays visible; the shell streams immediately and the content follows.

**Q: `loading.tsx` or `<Suspense>`?**
`loading.tsx` for a whole route segment; manual `<Suspense>` when regions should stream independently or when the async work lives in a layout, where `loading.tsx` doesn't apply.

**Q: Why does my page fetch 401 on the server but work in the browser?**
Server Components run in Node with no cookie jar; `credentials: "include"` is meaningless there. Read `cookies()` and forward the header explicitly.

**Q: What are route groups for?**
Sharing a layout (or organising files) without affecting the URL. Typed route literals exclude the group name.

**Q: When do you reach for `"use client"`?**
State, effects, event handlers, browser APIs, or hooks. Put it as low in the tree as possible — it's a boundary, and every module imported beneath it ships to the browser.

**Q: Can a Client Component import a Server Component?**
No. Pass it as `children` from a Server Component instead.

**Q: `push` or `replace` after login?**
`replace`. With `push`, the back button returns the signed-in user to the login form.

**Q: Why call `router.refresh()` after sign-in or sign-out?**
Server Component output is cached on the client. After the session changes, that cache is stale — `refresh()` re-runs the server render against the new cookie state while keeping client state intact.

**Q: `redirect()` vs `useRouter().push()`?**
`redirect()` is for Server Components, Server Actions and route handlers; it throws, so nothing after it runs and it must sit outside `try/catch`. `push`/`replace` are client-side, for event handlers.

**Q: How do you protect a route?**
Decide the screen server-side (`cookies()` + `redirect`), handle 401s from your API in the page, and enforce the actual rule in the API. Frontend checks are UX only — a forged cookie passes them.

**Q: How do you reset a component's state when a prop changes?**
Give it a `key` that changes with the prop. Remounting re-initialises `useState` cleanly. Syncing the prop into state with an effect causes a cascading render and is flagged by React's own lint rule.

**Q: When would you use a ref instead of state?**
When the value must be correct between renders, not just during them — deduplication sets, in-flight flags, "already handled" markers. A `setState` updater only sees queued writes, so two handlers in the same tick can both miss each other's update; a ref is written synchronously. State is for what you render.

**Q: Why does something work after a hard refresh but misbehave during development?**
Fast Refresh re-evaluates changed modules. Module-level singletons reset while the previous instance may still be alive with listeners attached, so you get two subscribers for one logical client. Clean up listeners by reference and keep handlers idempotent.

**Q: How do you avoid layout shift when content loads?**
Skeletons matching the real geometry exactly — same height, gap, padding, element sizes. Keep the skeleton beside the component it mirrors so the two can't drift apart.
