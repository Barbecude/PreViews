import { neon } from '@neondatabase/serverless';

const databaseUrl = process.env.DATABASE_URL || 'postgres://dummy:dummy@dummy.neon.tech/neondb';

export const sql = neon(databaseUrl);
