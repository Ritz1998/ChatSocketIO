# Socket.IO — Deep Dive

Study notes built around the implementation in `backend/src/socket/`. Every method listed here is one this project actually uses, plus the surrounding theory interviewers ask about.

---

## 1. What Socket.IO actually is

**Not** a WebSocket library. It's a protocol *on top of* transports, with its own framing, plus features WebSocket doesn't have.

```
Socket.IO  (rooms, acks, namespaces, auto-reconnect, event names)
    ↓
Engine.IO  (transport abstraction, handshake, heartbeat, upgrade)
    ↓
HTTP long-polling  →  WebSocket
```

Consequence worth knowing: **a Socket.IO client cannot talk to a plain WebSocket server, and a raw `new WebSocket()` cannot talk to a Socket.IO server.** The framing differs.

### The connection lifecycle

1. Client sends `GET /socket.io/?EIO=4&transport=polling`
2. Server replies with the handshake:
   ```json
   {"sid":"D58hYjV3SZocHf0KAAAB","upgrades":["websocket"],"pingInterval":25000,"pingTimeout":20000,"maxPayload":1000000}
   ```
3. Client sees `upgrades:["websocket"]`, opens a WebSocket, replays a probe, switches over
4. Heartbeat begins: server sends `ping` every `pingInterval` (25s); client must `pong` within `pingTimeout` (20s), or the server declares the connection dead

**Why it starts with polling:** polling works through every proxy, firewall and corporate network on earth. WebSocket doesn't. Starting with the reliable transport and upgrading when possible means the connection *always* establishes, then gets faster.

You can force `transports: ["websocket"]` to skip polling — faster first connect, but it fails outright in environments that block WebSocket, and (as this project found) **error messages become useless**: a rejected handshake surfaces as a generic `"websocket error"` instead of your actual error text. Keep the default while debugging.

---

## 2. Server setup — method by method

```js
// backend/src/socket/index.js
import { Server } from "socket.io";

const io = new Server(httpServer, {
  cors: { origin: env.corsOrigins, credentials: true },
});
```

### `new Server(httpServer, options)`

**Attach to the Node HTTP server, not the Express app.**

```js
const app = createApp();               // Express request handler
const httpServer = createServer(app);  // Node server — owns the TCP socket
const io = createSocketServer(httpServer);
```

A WebSocket connection begins as an HTTP `GET` carrying `Upgrade: websocket`. Socket.IO listens for the Node server's `upgrade` event — something Express never sees, because Express is just a request handler function. Pass `app` instead and the upgrade never happens; everything silently falls back to long-polling and still "works", which is why the mistake survives code review.

**`cors` here is separate from the Express `cors()` middleware.** They share nothing. Configure only Express and the browser blocks the handshake with a CORS error naming a URL you never wrote (`/socket.io/?EIO=4...`).

`credentials: true` is what allows the browser to attach the httpOnly session cookie to the handshake. As with `fetch`, the browser refuses credentialed requests against a wildcard origin — `origin` must name the exact origin.

### Other options worth knowing

| Option | Purpose |
|---|---|
| `path` | Defaults to `/socket.io`. Change when it collides with your routes. |
| `transports` | `["polling","websocket"]` by default. |
| `pingInterval` / `pingTimeout` | Heartbeat tuning — how fast a dead connection is detected. |
| `maxHttpBufferSize` | Max message size, 1MB default. Larger = DoS surface. |
| `connectionStateRecovery` | Buffers missed events across a brief disconnect and restores rooms. |
| `adapter` | Swap in Redis to run multiple server instances. |

---

## 3. Authentication — the core of this implementation

### `io.use(middleware)` — handshake middleware

```js
io.use(authenticateSocket);   // runs ONCE per connection, during the handshake
```

Signature `(socket, next)`, exactly like Express's `(req, res, next)`. Call `next()` to accept, `next(new Error("Unauthorized"))` to reject.

**Why not check inside `io.on("connection")`?** Interviewers ask this specifically.

| | `io.use` | inside `connection` |
|---|---|---|
| When | Before the connection exists | After it's live |
| Rejection | Client gets `connect_error`, never connects | Must call `socket.disconnect()` |
| Window of exposure | None | Client can emit before your lookup resolves |

That window is the real argument. `await User.findById(...)` takes milliseconds, and a malicious client emits immediately on connect. Handlers written for authenticated users would receive those events with `socket.data.user` still `undefined`.

### Reading the token

```js
// backend/src/socket/authenticate.js
const cookies = parse(socket.handshake.headers.cookie ?? "");
const token = cookies[AUTH_COOKIE] ?? socket.handshake.auth?.token;
```

**`socket.handshake`** holds everything about the initial HTTP request:

| Property | Contents |
|---|---|
| `headers` | Raw request headers, including the unparsed `cookie` string |
| `auth` | Object the client passed as `io(url, { auth: {...} })` |
| `query` | Query-string params |
| `address` | Client IP |
| `time` / `issued` | Connection timestamp |
| `secure` | Whether the connection is over TLS |

**Socket.IO does not parse cookies.** `headers.cookie` is the raw `"token=eyJ...; theme=dark"`. `cookie-parser` is Express middleware and doesn't apply, so parse with the `cookie` package directly.

**Cookie vs `auth` payload** — a genuine design decision:

| | httpOnly cookie | `auth: { token }` |
|---|---|---|
| XSS can steal it | No | Yes — JS must hold the token |
| Sent automatically | Yes (`withCredentials: true`) | No, client must supply it |
| Cross-domain | Needs `SameSite=None; Secure` | Works anywhere |
| Non-browser clients | Awkward | Natural |

This project prefers the cookie and falls back to `auth` — same precedence as the HTTP middleware.

### Verify, load, attach

```js
const payload = verifyToken(token);
if (!payload) return next(new Error("Unauthorized"));

const user = await User.findById(payload.sub);
if (!user) return next(new Error("Unauthorized"));

socket.data.user = { id: user._id.toString(), name: user.name, username: user.username };
return next();
```

**Why hit the database when the token already carries `sub` and `username`?** A JWT is a snapshot valid for days. The account may have been deleted, renamed or banned since it was issued. The DB lookup is also the only place a `tokenVersion` or `banned` check can live — the natural answer to "how do you revoke a JWT?"

**`socket.data`** is the per-connection store — the socket equivalent of `req.user`. It persists for the connection's lifetime and is visible in every handler for that socket.

**Store a plain object, not the Mongoose document.** A document carries change tracking and internal references; holding one per connected user for hours is a memory leak. The `_id.toString()` conversion also avoids `ObjectId !== string` comparison bugs later.

**One generic error message** for both failure modes — same account-enumeration reasoning as a login endpoint. The message crosses to the client as `err.message` on `connect_error`, so never put anything in it you wouldn't show a stranger.

---

## 4. Rooms

```js
socket.join(`user:${user.id}`);
```

A **room** is a server-side set of socket ids with a name. Nothing more. Clients can't see rooms, can't join them, can't enumerate them — only the server decides membership.

| Method | Effect |
|---|---|
| `socket.join(room)` | Add this socket. Accepts an array. |
| `socket.leave(room)` | Remove it. |
| `io.to(room).emit(...)` | Send to everyone in the room. |
| `socket.to(room).emit(...)` | Send to the room **except this socket**. |
| `io.in(room).fetchSockets()` | List sockets in a room (async, works across a cluster). |
| `io.socketsLeave(room)` | Force everyone out. |

**Two automatic behaviours:**
- Every socket auto-joins a room named after its own `socket.id` — that's how `io.to(socketId).emit()` works.
- Sockets auto-leave every room on disconnect. No cleanup code.

### Why a personal room per user

```js
io.to(`user:${recipientId}`).emit("message:new", message);
```

One person, many connections: phone, laptop, three tabs. The personal room makes "deliver to that person" a single call that reaches every device.

The alternative — a `Map<userId, socketId>` — breaks immediately, because **`socket.id` changes on every reconnect**. Refresh the page, new id. Any structure keyed by it goes stale silently.

### Deterministic conversation rooms

Two people open the same chat from opposite ends: Grace has `(grace, ada)`, Ada has `(ada, grace)`. Both must derive the **same** room name or they sit in two different rooms.

```js
export const conversationRoom = (a, b) => `conv:${[a, b].sort().join(":")}`;
```

Sorting makes the pair order-independent — no lookup, no coordination, no shared state. Verified from both sides:

```
grace joins ada -> conv:6b34def3…724c:6b34def4…724d
ada joins grace -> conv:6b34def3…724c:6b34def4…724d   (identical)
```

**Limits, and the follow-up question an interviewer will ask.** This is 1-to-1 only: there's no stable function of N members that survives joins and leaves. Group chat needs a `Conversation` document with a `participants` array — which you also want once you need a conversation list sorted by last message, or unread counts. The pair id is right until one of those appears, and migrating means replacing one function.

### Never let the client name the room

The single most important authorisation rule for sockets:

```js
socket.on("conversation:join", ({ room }) => socket.join(room));   // ✗ NEVER
```

Rooms have **no permissions of their own** — membership *is* the permission. Accept a room name from the client and anyone can join `conv:<alice>:<bob>` and read a conversation they're not part of.

Correct shape: the client names **who it wants to talk to**; the server derives the room from `socket.data.user.id` (authenticated, from the handshake) plus that peer. The caller is a member by construction.

```js
if (typeof peerId !== "string" || !mongoose.isValidObjectId(peerId))
  return ack?.({ ok: false, error: "Invalid user id." });
if (peerId === me.id) return ack?.({ ok: false, error: "Cannot open a chat with yourself." });
const peer = await User.findById(peerId).select("_id");
if (!peer) return ack?.({ ok: false, error: "User not found." });
```

**Event payloads are user input.** `{ peerId }` can arrive as an object, a number, `undefined`, or a `$ne` injection probe — exactly like an HTTP request body. Authenticating at the handshake answers *who*; every event still has to answer *may they*.

### Leaving the old room

Switching from Ada's chat to Grace's must leave the first room, or the socket keeps receiving Ada's typing and message events forever — a slow leak of both bandwidth and privacy.

```js
const previous = socket.data.conversationRoom;
if (previous) socket.leave(previous);
socket.join(room);
socket.data.conversationRoom = room;
```

`socket.data` doubles as per-connection state here. The alternative is iterating `socket.rooms` — a `Set` containing `socket.id`, `user:<id>` and any conversation room — and leaving anything prefixed `conv:`. Tracking the one you set is simpler and doesn't depend on a naming convention.

### The ack contract

```js
return ack?.({ ok: true, room });
```

Optional call, because the client may emit without a callback and `undefined()` would throw inside the handler. Returning `{ ok, error }` instead of silently ignoring a bad join is what lets the UI say *why* nothing happened.

### `socket.to(...)` vs `io.to(...)`

The classic trap. In a chat room, when A sends a message:

```js
socket.to(room).emit("message:new", msg);  // everyone EXCEPT A
io.to(room).emit("message:new", msg);      // everyone INCLUDING A
```

Pick based on whether the sender already rendered the message optimistically. Getting it wrong is how messages appear twice.

---

## 5. Events

### Server side

```js
io.on("connection", (socket) => { ... });     // new connection
socket.on("event", (payload, ack) => { ... }); // from this client
socket.emit("event", data);                    // to this client
socket.broadcast.emit("event", data);          // to everyone else
io.emit("event", data);                        // to everyone
socket.on("disconnect", (reason) => { ... });
```

### Acknowledgements — request/response over a socket

```js
// client
socket.emit("message:send", { body }, (response) => {
  if (response.ok) markDelivered(response.message);
});

// server
socket.on("message:send", async ({ body }, ack) => {
  const message = await Message.create({ ... });
  ack({ ok: true, message });
});
```

The last argument of `emit` being a function makes it an ack callback. This gives you the one thing raw events lack: **confirmation the server processed it**. Essential for "sent / delivered" ticks.

With `timeout`:
```js
socket.timeout(5000).emit("message:send", data, (err, response) => {
  if (err) /* no ack within 5s */;
});
```

### `disconnect` reasons

Log these — they are the first clue when "users randomly go offline":

| Reason | Meaning |
|---|---|
| `transport close` | Network dropped, tab closed |
| `ping timeout` | Client stopped responding to heartbeats |
| `client namespace disconnect` | Client called `socket.disconnect()` |
| `server namespace disconnect` | Server called `socket.disconnect()` |
| `transport error` | Transport-level failure |

---

## 5b. Rate limiting a socket

**`express-rate-limit` never sees socket traffic.** One handshake, then thousands of events down the same connection — HTTP middleware runs once, at the handshake, and never again. Every socket app needs its own limiter, and most don't have one.

**Two limits, because they defend against different things:**

| | Counts | Defends against |
|---|---|---|
| Token bucket | **Every** emit, valid or not | Floods of rejected payloads still costing database lookups |
| Minimum interval | Accepted messages only | Message spam from a legitimate client |

The naive single-counter version — "update `lastMessageAt` after a successful send" — has a hole: a client flooding with **invalid** payloads never updates the timestamp, so it's never throttled. A valid-looking but non-existent `peerId` passes every free check and hits `findById` every time. Measured before the fix: 40 emits, 40 lookups. After: 20 served, 20 rejected by the bucket.

```js
const BUCKET_SIZE = 20;        // burst allowance
const REFILL_PER_SECOND = 5;   // sustained rate

export function consumeToken(socket) {
  const now = Date.now();
  const refill = ((now - (socket.data.bucketAt ?? now)) / 1000) * REFILL_PER_SECOND;
  const tokens = Math.min(BUCKET_SIZE, (socket.data.tokens ?? BUCKET_SIZE) + refill);
  socket.data.bucketAt = now;
  if (tokens < 1) { socket.data.tokens = tokens; return false; }
  socket.data.tokens = tokens - 1;
  return true;
}
```

**Why a bucket, not another fixed interval.** A flat "one emit per 250ms" breaks normal use — clients legitimately emit `conversation:join` then `message:send` back to back. A bucket permits bursts while capping the sustained rate, which matches how people actually use chat: quiet, then a flurry.

**Refill from elapsed time, not a timer.** No `setInterval` per socket, nothing to clean up on disconnect — the counters live in `socket.data` and die with the connection.

**Keep the two counters independent.** A rejected payload consumes a bucket token but must **not** consume the message quota, or a user fixing a typo and resending immediately gets told to slow down.

## 5c. The client side

### One socket for the whole app

```ts
let socket: Socket | null = null
export function getSocket() {
  if (socket) return socket
  socket = io(API_BASE, { withCredentials: true })
  return socket
}
```

A module singleton, deliberately outside React. A socket in `useState` or created per route reconnects on every navigation — full handshake, re-auth, re-join — and misses the events that arrive while the user is on a different screen (the inbox events a sidebar needs for unread badges).

**`withCredentials: true`** is what sends the httpOnly cookie with a cross-origin handshake. Without it the server sees an anonymous caller. The server half is `cors: { origin, credentials: true }` — both are required.

### Sockets outlive the session

Authentication happens **once**, at the handshake. Nothing re-validates it afterwards, so clearing the cookie does not close the connection — sign out, sign in as someone else, and the new user inherits a socket still identified as the previous one.

```ts
export function disconnectSocket() {
  socket?.disconnect()
  socket = null      // the next getSocket() handshakes with the new cookie
}
```

This is also why short JWT lifetimes help less than people assume: they bound how long a *new* connection can be opened, not how long an existing one lives. Revoking mid-connection needs an explicit server-side `socket.disconnect()` for that user's room.

### Re-join on every reconnect

Rooms are **per connection**. After a dropped network the client has a new connection that has joined nothing, so it silently receives nothing while looking perfectly healthy.

```ts
if (socket.connected) join()
socket.on("connect", join)   // runs again after every reconnect
```

Probably the most common socket bug in production apps.

### Optimistic send and the duplicate problem

The sender receives their own message twice — once as the ack, once as the `io.to(room)` broadcast. Plus an optimistic row rendered before either arrives. Three copies of one message to reconcile.

**Dedupe with a ref, not with state:**

```ts
const seenIds = useRef(new Set(initial.map((m) => m.id)))

if (seenIds.current.has(message.id)) return
seenIds.current.add(message.id)
```

A `setState` updater only sees what has been *queued* so far. Two listeners firing in the same tick both check a snapshot without the other's write, and both append. A ref is written synchronously, so the first handler to see an id owns it.

Why two listeners exist at all in dev: Fast Refresh re-evaluates the module, the singleton resets to `null`, a new socket is created — and the **previous** socket stays connected with the previous component's handler attached. A dev-only ghost, but the same race occurs in production with two components listening.

**Remove listeners by reference**, never `socket.off("message:new")` with no handler — the socket is shared, and that unsubscribes every other screen too.

## 6. Namespaces vs rooms

| | Namespace | Room |
|---|---|---|
| Created by | `io.of("/admin")` | `socket.join("name")` |
| Chosen by | Client, in the URL | Server only |
| Own middleware | Yes | No |
| Use for | Separate concerns (chat vs admin vs notifications) | Grouping users (conversations, broadcasts) |

A namespace is a separate communication channel with its own handlers and `io.use` chain. A room is a subdivision *within* a namespace. Most apps need one namespace and many rooms.

---

## 7. Scaling — the question behind the question

Socket.IO keeps connection state **in process memory**. Two instances behind a load balancer means `io.to(room).emit()` on instance A never reaches a user connected to instance B.

**Two separate problems:**

1. **Sticky sessions.** During the polling phase, consecutive HTTP requests must reach the *same* instance, or the handshake fails ("Session ID unknown"). Configure the load balancer for IP-based or cookie-based affinity.

2. **An adapter.** The default in-memory adapter only knows local sockets. The Redis adapter publishes emits over pub/sub so every instance delivers to its own clients:
   ```js
   import { createAdapter } from "@socket.io/redis-adapter";
   io.adapter(createAdapter(pubClient, subClient));
   ```

Mention both and you've answered the question properly. Most candidates mention only one.

---

## 8. Graceful shutdown

```js
const shutdown = (signal) => {
  io.close(() => httpServer.close(() => process.exit(0)));
  setTimeout(() => process.exit(1), 10_000).unref();
};
```

`io.close()` disconnects every client and stops accepting new ones. **Without it the process hangs on Ctrl+C**: open WebSockets are active handles, so `httpServer.close()` never fires its callback. The `unref()`'d timeout is the escape hatch — force-exit after 10s rather than hang forever.

---

## 9. Interview questions

**Q: Is Socket.IO just a WebSocket wrapper?**
No. It's a protocol built on Engine.IO, which abstracts transports. It adds rooms, acknowledgements, namespaces, automatic reconnection with backoff, and named events. Its clients and servers are not interoperable with raw WebSocket.

**Q: Why does it start with HTTP polling?**
Polling works everywhere; WebSocket is blocked by some proxies and networks. Connect reliably first, upgrade opportunistically. The handshake advertises `upgrades:["websocket"]` and the client probes before switching.

**Q: How do you authenticate a socket connection?**
`io.use()` handshake middleware, before the connection is established. Read the token from the cookie (`handshake.headers.cookie`, parsed manually) or `handshake.auth`, verify the JWT, load the user, attach to `socket.data`, call `next()`. Reject with `next(new Error(...))` so the client gets `connect_error` and never connects.

**Q: Why not authenticate in the `connection` handler?**
The socket is already live. Between connecting and your async lookup finishing, the client can emit events that reach handlers expecting an authenticated user.

**Q: Why hit the database if the JWT is signed and valid?**
JWTs can't be revoked. The lookup catches deleted, banned or changed accounts, and is where a `tokenVersion` check lives.

**Q: How do you send a message to one user who has three tabs open?**
Join every connection to a per-user room (`user:<id>`) at connect time, then `io.to("user:<id>").emit(...)`. Don't map user ids to socket ids — `socket.id` changes on every reconnect.

**Q: Two users open the same 1-to-1 chat from opposite sides. How do they end up in the same room?**
Derive the room name from both ids, sorted: `conv:${[a,b].sort().join(":")}`. Order-independent, so both sides compute the same string with no lookup. For group chats this breaks down — use a `Conversation` document with a participants array.

**Q: A client emits `conversation:join` with a room name. What's wrong?**
Everything. Rooms carry no permissions — joining one *is* being authorised to read it. Accepting a client-supplied room name lets anyone into any conversation. The client sends the peer id; the server builds the room from the authenticated user plus that peer.

**Q: You authenticate at the handshake. Why validate inside each event?**
The handshake answers *who*, not *what they may do*. A connected user is still not allowed to join an arbitrary conversation or post anywhere they like. Authentication is per connection; authorisation is per event — and event payloads are untrusted input like any request body.

**Q: What happens if you don't leave the previous room when switching chats?**
The socket accumulates rooms and keeps receiving events from every conversation it ever opened — wasted bandwidth and a privacy leak after the user has moved on. Track the current room in `socket.data` and `leave()` it before joining the next.

**Q: Difference between `socket.to(room)` and `io.to(room)`?**
`socket.to` excludes the sender; `io.to` includes everyone. Wrong choice = duplicate or missing messages for the sender.

**Q: Namespace or room?**
Namespace = separate channel chosen by the client, with its own middleware. Room = server-controlled grouping inside a namespace. Rooms for conversations, namespaces for distinct feature areas.

**Q: What breaks when you scale to multiple instances?**
Rooms live in process memory, so cross-instance emits are lost. Fix: a Redis (or other) adapter for pub/sub, plus sticky sessions so the polling handshake stays on one instance.

**Q: How do you know a client is still there?**
Heartbeats. Server pings every `pingInterval` (25s default); no pong within `pingTimeout` (20s) and the connection is closed with reason `ping timeout`. TCP alone won't tell you.

**Q: How do you confirm the server received an event?**
Acknowledgement callbacks — pass a function as the last `emit` argument, call it on the server. Add `socket.timeout(ms)` to detect no response.

**Q: How do you handle messages missed while disconnected?**
Either `connectionStateRecovery` (buffers a short window and restores rooms), or on reconnect fetch anything newer than the last message id you hold, over REST. The second is reliable across restarts and deploys; the first is zero-effort for brief network blips.

**Q: How do you rate limit a WebSocket connection?**
Not with your HTTP rate limiter — it runs once at the handshake and never sees the events. Use two per-socket counters: a token bucket on *every* emit (so floods of invalid payloads can't cost database lookups), plus a minimum interval between *accepted* messages. Keep them separate, or a rejected message burns the user's send quota. Store both in `socket.data` so they die with the connection.

**Q: The sender sees their own message twice. Why, and how do you fix it?**
With `io.to(room)` the sender is in the room, so they get the broadcast *and* the ack — plus whatever optimistic row the UI rendered. Reconcile on the server id, and hold the set of seen ids in a ref rather than state: a `setState` updater only sees queued writes, so two handlers firing in the same tick both append. Alternatively use `socket.to(room)` and rely solely on the ack for the sender — either is fine, but the choice must be deliberate.

**Q: What happens to an open socket when the user signs out?**
Nothing, unless you act. Auth is checked once at the handshake and never re-validated, so the connection stays authorised as the old user. Disconnect explicitly on the client and drop the singleton; to revoke server-side, disconnect that user's room.

**Q: Why re-join rooms on `connect` rather than once on mount?**
Rooms are per connection. After a reconnect the client belongs to nothing, so it receives no messages while appearing connected.

**Q: Where do you store per-connection state?**
`socket.data` — the socket equivalent of `req.user`. It holds the authenticated user, the current conversation room, and rate-limit counters, and is garbage-collected with the connection. Never a module-level `Map` keyed by `socket.id`: ids change on every reconnect, and the map leaks across a cluster.

**Q: Security concerns specific to sockets?**
Authenticate at the handshake, not per event. Authorize *per event* too — a connected user is not automatically allowed to post into any conversation; check membership server-side. Validate payloads (an event body is user input exactly like a request body). Cap `maxHttpBufferSize`. Rate-limit emits — HTTP rate limiters don't see socket traffic.
