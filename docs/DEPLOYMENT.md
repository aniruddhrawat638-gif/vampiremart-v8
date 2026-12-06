# Deployment guide (Vercel + MongoDB Atlas)
## 1. MongoDB Atlas
Create a cluster (a replica set is required for transactions; all Atlas clusters are). Create a database user, then Network Access: allow your host (Vercel uses dynamic IPs, so 0.0.0.0/0 with a strong password, or use Atlas's Vercel integration). Copy the connection string into MONGODB_URI; choose MONGODB_DB.
## 2. Environment variables (Vercel > Project > Settings > Environment Variables)
Required: MONGODB_URI, MONGODB_DB, STOCK_ENCRYPTION_KEY (32 bytes base64, never change after storing codes), SESSION_SECRET (32+ chars), NEXT_PUBLIC_SITE_URL=https://vampiremart.store, CRON_SECRET, PAYMENT_POLL_MIN_INTERVAL_SECONDS, PAYMENT_POLL_BATCH, PAYMENT_EXPIRY_MINUTES (use values allowed by your providers' docs).
Needed only when implemented: FAMGATEWAY_API_KEY, ATLOS_API_KEY. Optional: DISCORD_BOT_TOKEN. PAYMENT_WEBHOOKS_ENABLED stays false.
## 3. First deploy
Push to GitHub, import the repo in Vercel (framework: Next.js). Run once from your machine with .env.local pointing at Atlas: `npm run db:setup` and `npm run admin:create -- email 'password'`.
## 4. Domain and HTTPS
Vercel > Domains > add vampiremart.store, then set the DNS records Vercel shows at your registrar. HTTPS certificates are automatic.
## 5. Payment polling scheduler (env vars do NOT run jobs)
Option A, Vercel Cron: add `vercel.json` with `{"crons":[{"path":"/api/internal/poll-payments","schedule":"*/5 * * * *"}]}`. Vercel sends `Authorization: Bearer <CRON_SECRET>` automatically when CRON_SECRET is set. Cron frequency limits depend on your Vercel plan (check Vercel docs; Hobby is limited). The route itself spaces provider calls using PAYMENT_POLL_MIN_INTERVAL_SECONDS, so a more frequent schedule is harmless.
Option B, any external cron: `GET https://vampiremart.store/api/internal/poll-payments` with header `Authorization: Bearer <CRON_SECRET>`.
Polling does nothing useful until the FamGateway/ATLOS adapters are implemented.
## 6. Backups and recovery
Enable Atlas Cloud Backup (paid tiers) or run `mongodump --uri "$MONGODB_URI"` on a schedule and store it safely. Restore with `mongorestore`. Back up STOCK_ENCRYPTION_KEY separately; without it stored codes cannot be decrypted.
## 7. Troubleshooting
- 401 on poll route: CRON_SECRET missing or header wrong. 500 "not configured": set PAYMENT_POLL_* vars.
- Admin login fails: run `npm run admin:create`; check SESSION_SECRET length.
- Transactions error: connect to a replica set (Atlas), not a standalone mongod.
