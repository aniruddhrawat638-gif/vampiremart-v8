import bcrypt from "bcryptjs";
import { getDb, getClient } from "../src/lib/mongodb";
(async () => {
  const [email, pw] = process.argv.slice(2);
  if (!email || !pw || pw.length < 12) throw new Error("usage: npm run admin:create -- email 'password-of-12+-chars'");
  await (await getDb()).collection("admins").insertOne({ email: email.toLowerCase(), passwordHash: await bcrypt.hash(pw, 12), role: "owner", status: "active", createdAt: new Date(), updatedAt: new Date() });
  console.log("Admin created"); await (await getClient()).close();
})().catch((e) => { console.error(e.message); process.exit(1); });
