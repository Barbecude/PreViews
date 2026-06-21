import { neon } from '@neondatabase/serverless';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const sql = neon(process.env.DATABASE_URL);

async function main() {
  try {
    const profiles = await sql`SELECT user_id, profile FROM channel_profiles LIMIT 5`;
    console.log("Profiles in DB:", profiles);
    const users = await sql`SELECT user_id, email FROM users LIMIT 5`;
    console.log("Users in DB:", users);
  } catch (e) {
    console.error("Error querying DB:", e.message);
  }
}

main();
