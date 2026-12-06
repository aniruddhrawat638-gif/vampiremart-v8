# VampireMart — https://vampiremart.store
Next.js 14 · TypeScript · MongoDB Atlas. See `docs/DEPLOYMENT.md` (setup, deploy, cron) and `docs/STATUS.md` (honest feature/test status).

## Local setup (Node 20.6+)
1. `cp .env.example .env.local` and fill it (generate secrets: `openssl rand -base64 32` for STOCK_ENCRYPTION_KEY, `openssl rand -base64 48` for SESSION_SECRET and CRON_SECRET).
2. `npm install`
3. `npm run db:setup` (indexes) then `npm run admin:create -- you@example.com 'a-long-password'`
4. `npm run dev` → storefront `/`, admin `/admin/login`.
5. Checks: `npm run lint && npm test && npm run build`.

## Architecture notes
- Webhook-free payments: a scheduler calls `/api/internal/poll-payments` (Bearer CRON_SECRET); `verifyPayment` polls the provider adapter, validates txn/order/amount/currency, then in one Mongo transaction marks PAID, consumes stock, assigns unique codes and creates deliveries. Mismatches → REVIEW.
- FamGateway / ATLOS adapters (`src/lib/payments`) are NOT implemented: they need the providers' official API docs.
- Never change STOCK_ENCRYPTION_KEY after codes are stored.
- Admin login rate limiting is in-memory (per server instance); use an edge/WAF limit for multi-instance production.
