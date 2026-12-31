# Record Lock Server (Bun WebSocket + Redis)

Reference server for distributed pessimistic record locking used by `@/shared/lib/record-lock` and `<CrudResource lockResource="..." />`.

## How it works

- **Acquire**: atomic Redis `SET lock:{resource}:{recordId} <json> NX PX <ttlMs>`.
- **Renew (heartbeat)**: atomic Lua script verifying the owning WebSocket `connectionId` before extending TTL (and republishing `locked` with refreshed `ttlMs`).
- **Release**: atomic Lua script verifying the owning WebSocket `connectionId` before `DEL` (also runs automatically on WebSocket disconnect).
- **Fan-out**: publishes `locked` / `unlocked` events via Redis Pub/Sub (`locks:{resource}`) to all connected WebSocket clients.

## Run locally

```bash
# Start Redis (Orchard / Docker)
docker compose -f backend/lock-server/docker-compose.yml up -d

# Start Bun WebSocket lock server
REDIS_URL=redis://127.0.0.1:6379 LOCK_SERVER_PORT=4100 bun run backend/lock-server/server.ts
```

Then connect from the frontend using `createWebSocketLockTransport('ws://localhost:4100/ws')` passed to `<RecordLockProvider transport={...}>`.

## Security note (reference implementation)

This server is a **reference / development implementation**:
- Ownership of `renew` and `release` is bound to the WebSocket `connectionId` (a client cannot release or renew another connection's lock), `resource`/`recordId` segments are strictly validated, `SCAN` is used instead of `KEYS`, and `ttlMs` is clamped to `1s..120s`.
- Before deploying to production, authenticate the WebSocket upgrade in `fetch` (verify your session cookie or JWT, derive `holder.id`/`holder.name` on the server instead of trusting client payloads) and set `LOCK_ALLOWED_ORIGINS` (comma-separated allowed origins) to prevent cross-site WebSocket hijacking (CSWSH).
