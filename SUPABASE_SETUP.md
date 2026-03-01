# 🗄️ Supabase Integration Guide

## Step 1: Create Supabase Project

1. Go to [https://supabase.com](https://supabase.com)
2. Sign up or log in
3. Click **"New Project"**
4. Fill in:
   - **Project name**: `OncoScope`
   - **Database password**: Choose a strong password (save it!)
   - **Region**: Select closest to your location
5. Click **"Create new project"** and wait ~2 minutes

## Step 2: Get Connection String

1. In Supabase Dashboard, navigate to:
   - **Settings** (gear icon) → **Database**
2. Scroll to **"Connection String"** section
3. Select **"Connection Pooling"** tab
4. Choose **"Transaction"** mode
5. Copy the connection string:
   ```
   postgresql://postgres.xxxxx:[YOUR-PASSWORD]@xxx.pooler.supabase.com:6543/postgres
   ```
6. Replace `[YOUR-PASSWORD]` with your actual database password

## Step 3: Configure Environment Variables

Edit the `.env` file in the OncoScope directory and update the `DATABASE_URL`:

```env
DATABASE_URL="postgresql://postgres:Rehan@205724@db.abcdefghijklmnopqrst.supabase.co:5432/postgres"
```

**Important**: Replace the entire URL with your actual connection string from Supabase.

## Step 4: Push Database Schema to Supabase

Run this command to create all the tables in Supabase:

```bash
npm run db:push
```

This will create the following tables:
- `users` - User accounts
- `patients` - Patient profiles
- `mri_scans` - MRI scan records and AI analysis
- `health_reminders` - Health reminders and medications
- `chat_messages` - AI chat history
- `educational_resources` - Educational content
- `motivational_messages` - Motivational messages

## Step 5: Verify Database Connection

Restart your server and check the logs:

```bash
npm run dev
```

Look for:
```
[Database] PostgreSQL connection successful
```

## Step 6: (Optional) View Your Data in Supabase

1. Go to Supabase Dashboard
2. Click **"Table Editor"** in the sidebar
3. You'll see all your tables and can browse/edit data

## Troubleshooting

### Error: "connect ECONNREFUSED"
- Check your DATABASE_URL is correct
- Verify your database password
- Ensure you're using the **Connection Pooling** URL (not Direct Connection)

### Error: "password authentication failed"
- Double-check your database password
- Make sure there are no extra spaces in the connection string

### Tables not showing in Supabase
- Run `npm run db:push` again
- Check for errors in the output

## Additional Supabase Features

Once connected, you can also use:

### 1. Supabase Storage (for MRI files)
Instead of storing files locally in `uploads/`, use Supabase Storage:
- Create a bucket called `mri-scans`
- Update file upload code to use Supabase Storage API

### 2. Row Level Security (RLS)
Add security policies in Supabase to protect patient data:
```sql
-- Example: Users can only access their own patient data
ALTER TABLE patients ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own patient data"
ON patients FOR SELECT
USING (user_id = auth.uid());
```

### 3. Real-time Subscriptions
Get real-time updates when chat messages are added:
```typescript
supabase
  .from('chat_messages')
  .on('INSERT', payload => {
    console.log('New message:', payload.new)
  })
  .subscribe()
```

## Need Help?

- [Supabase Documentation](https://supabase.com/docs)
- [Drizzle ORM with Supabase](https://orm.drizzle.team/docs/get-started-postgresql#supabase)
