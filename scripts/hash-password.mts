import { hashPassword } from "../src/server/auth.ts";

const pw = process.argv[2];
if (!pw || pw.length < 10) {
  console.error('Usage: npm run admin:hash -- "a-password-of-10+-characters"');
  process.exit(1);
}
console.log(`ADMIN_PASSWORD_HASH=${await hashPassword(pw)}`);
