import dotenv from 'dotenv';
import pg from 'pg';

dotenv.config();

const { Pool } = pg;

async function testSupabaseConnection() {
  console.log('🔍 Checking Supabase Configuration...\n');

  // Check if DATABASE_URL is set
  if (!process.env.DATABASE_URL) {
    console.error('❌ DATABASE_URL not found in .env file');
    console.log('\nPlease add your Supabase connection string to .env:');
    console.log('DATABASE_URL=postgresql://postgres.xxxxx:[PASSWORD]@xxx.pooler.supabase.com:6543/postgres');
    process.exit(1);
  }

  // Check if it's still the template
  if (process.env.DATABASE_URL.includes('xxxxx') || process.env.DATABASE_URL.includes('[YOUR-PASSWORD]')) {
    console.error('❌ DATABASE_URL is still using the template value');
    console.log('\nPlease replace it with your actual Supabase connection string.');
    console.log('\nSteps to get your connection string:');
    console.log('1. Go to https://supabase.com');
    console.log('2. Open your project');
    console.log('3. Settings → Database → Connection String');
    console.log('4. Choose "Connection Pooling" → "Transaction" mode');
    console.log('5. Copy and paste into .env');
    process.exit(1);
  }

  console.log('✓ DATABASE_URL is configured');

  // Test connection
  console.log('\n🔌 Testing database connection...');
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    const client = await pool.connect();
    console.log('✓ Connected to Supabase successfully!');

    // Test query
    const result = await client.query('SELECT version(), current_database()');
    console.log('\n📊 Database Info:');
    console.log('  Database:', result.rows[0].current_database);
    console.log('  PostgreSQL:', result.rows[0].version.split(' ')[1]);

    // Check if tables exist
    const tables = await client.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public'
      ORDER BY table_name
    `);

    if (tables.rows.length === 0) {
      console.log('\n⚠️  No tables found in database');
      console.log('\nNext step: Push your schema to Supabase:');
      console.log('  npm run db:push');
    } else {
      console.log('\n✓ Found', tables.rows.length, 'tables:');
      tables.rows.forEach(row => {
        console.log('  -', row.table_name);
      });
    }

    client.release();
    await pool.end();

    console.log('\n✅ Supabase is configured correctly!\n');
  } catch (error) {
    console.error('\n❌ Connection failed:', error.message);
    
    if (error.message.includes('password authentication failed')) {
      console.log('\n⚠️  Check your database password in the connection string');
    } else if (error.message.includes('ENOTFOUND') || error.message.includes('ECONNREFUSED')) {
      console.log('\n⚠️  Check your connection string format');
      console.log('    It should look like:');
      console.log('    postgresql://postgres.xxxxx:password@xxx.pooler.supabase.com:6543/postgres');
    }

    await pool.end();
    process.exit(1);
  }
}

testSupabaseConnection();
