// Testing only, while email is not set up. Prints a login code.
// Run: node --env-file=.env.local scripts/dev-code.mjs someone@example.com
import { createClient } from "@supabase/supabase-js";

const email = process.argv[2];
if (!email) throw new Error("Give an email address");
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const { data, error } = await db.auth.admin.generateLink({ type: "magiclink", email });
if (error) throw error;
console.log("Code:", data.properties.email_otp);
