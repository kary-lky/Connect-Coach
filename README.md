# Connect Coach (v2)

A production-oriented, installable **PWA** coaching marketplace connecting students with verified coaches in Hong Kong.

## Highlights
- **Installable PWA**: Web App Manifest, custom icons, safe offline fallback (`public/sw.js` never caches authenticated pages or APIs), and mobile bottom tab bar.
- **Bilingual (繁體中文 / English)**: Instant language toggle persisted per session & user account; Hong Kong timezone (`Asia/Hong_Kong`) and HKD formatting.
- **Security by design**:
  - `argon2id` password hashing, DB-backed rate limiting, account lockout, and immediate session invalidation (`sessionVersion`) on freeze or password change.
  - Strict role & ownership checks in server services (`src/server/services/*`).
  - Coaches can never self-verify; profile updates use an explicit Zod allowlist.
  - Uploaded qualification certificates and FPS/PayMe receipts are validated by magic bytes, stored outside `/public`, and served through an authorized sandboxed endpoint (`/api/files/[id]`).
  - CSP, HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`.
  - Hashed single-use email password reset tokens with no user enumeration.
- **Financial & booking integrity**:
  - Atomic seat reservation + credit debit in a single PostgreSQL transaction (plus DB `CHECK` constraints) — zero overbooking or double-spending.
  - Automatic cancellation refunds (configurable hours window), full refunds on coach cancellation, append-only `CreditLedger`.
  - Coach earnings ledger with configurable platform fee % and FPS/PayMe payout workflow.
  - Idempotent admin receipt approval and immutable `AuditLog`.

## Local Development

```bash
cp .env.example .env
# Edit .env: set DATABASE_URL, AUTH_SECRET (`openssl rand -base64 32`), SEED_ADMIN_PASSWORD

npm install
npx prisma migrate dev
npm run db:seed
npm run dev
```

Open `http://localhost:3000`.

## Testing & Verification

```bash
npm run typecheck
npm run test
npm run build
```

## Production Deployment

- **Railway (Recommended — Free $0 start → $5/mo Hobby + Custom Domain)**: follow the step-by-step guide in [DEPLOY_RAILWAY.md](./DEPLOY_RAILWAY.md) (uses `Dockerfile` + `railway.toml` + managed PostgreSQL + private S3-compatible Bucket).
- **Docker Compose (Self-hosted VPS)**:

```bash
cp .env.example .env
# Fill in production secrets, SMTP settings, FPS/PayMe info, AUTH_URL=https://your-domain
docker compose up -d --build
```
