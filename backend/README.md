# ChatSocketIO Backend

Node.js + Express 5 server for the chat app. Runs as its own process, separate from the Next.js frontend.

Socket.IO is not wired up yet — the HTTP server in `src/index.js` is ready to have it attached.

## Setup

```bash
cd backend
npm install
cp .env.example .env
npm run dev     # node --watch, reloads on file change
npm start       # production
```

Default port: `4000`. Health check: `GET http://localhost:4000/api/health`.

## Environment

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `4000` | HTTP port |
| `NODE_ENV` | `development` | Stack traces in error responses when not `production` |
| `CORS_ORIGIN` | `http://localhost:3000` | Comma-separated allowed origins |

`npm run dev` loads `.env` via Node's `--env-file`. `npm start` does not — supply env vars from the process manager.

## Layout

```
src/
  index.js            entry: http server + graceful shutdown
  app.js              express app wiring
  config/env.js       env parsing (port, CORS origins)
  routes/index.js     router mounted under /api
  routes/health.js    GET /api/health
  middleware/         404 + error handler
```

ESM only (`"type": "module"`) — use `import`, and include the `.js` extension in relative imports.
