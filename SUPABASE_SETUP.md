# Supabase Database Setup

## Step 1: Create Supabase Project

1. Go to https://supabase.com and create a new project
2. Note down your project URL and anon key from Settings > API

## Step 2: Set Environment Variables

Create a `.env.local` file in `leetcode-interview-app` with:

```
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
GEMINI_API_KEY=your_gemini_api_key
```

## Step 3: Run SQL Schema

1. Go to your Supabase project dashboard
2. Navigate to SQL Editor
3. Copy and paste the contents of `supabase-schema.sql`
4. Run the SQL script

This will create:
- `profiles` table - stores user profile information
- `interview_sessions` table - stores all interview session data
- Row Level Security (RLS) policies - ensures users can only access their own data
- Automatic profile creation trigger - creates a profile when a user signs up

## Database Schema

### `profiles` table
- `id` (UUID, Primary Key) - References auth.users
- `username` (TEXT, Unique) - User's username
- `email` (TEXT) - User's email
- `created_at` (TIMESTAMP)
- `updated_at` (TIMESTAMP)

### `interview_sessions` table
- `id` (UUID, Primary Key)
- `user_id` (UUID) - References auth.users
- `problem_title` (TEXT) - LeetCode problem title
- `problem_slug` (TEXT) - LeetCode problem slug
- `difficulty` (TEXT) - Easy/Medium/Hard
- `language` (TEXT) - Programming language used
- `code` (TEXT) - User's submitted code
- `transcript` (TEXT) - Speech transcript
- `score` (INTEGER) - Total score out of 100
- `correctness_score` (INTEGER) - Correctness score
- `code_quality_score` (INTEGER) - Code quality score
- `explanation_quality_score` (INTEGER) - Explanation quality score
- `alignment_score` (INTEGER) - Alignment score
- `test_results` (JSONB) - Test case results
- `feedback` (JSONB) - AI feedback
- `duration_seconds` (INTEGER) - Time taken
- `created_at` (TIMESTAMP)

## Security

Row Level Security (RLS) is enabled on both tables:
- Users can only view/insert their own data
- Automatic profile creation on signup
- All queries are scoped to the authenticated user

