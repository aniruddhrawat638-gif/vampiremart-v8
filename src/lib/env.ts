import { z } from "zod";
const schema = z.object({
  MONGODB_URI: z.string().min(1),
  MONGODB_DB: z.string().min(1),
  STOCK_ENCRYPTION_KEY: z.string().refine((v) => Buffer.from(v, "base64").length === 32, "must be 32 bytes base64"),
  SESSION_SECRET: z.string().min(32),
});
export const env = () => schema.parse(process.env);
