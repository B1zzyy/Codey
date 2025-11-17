import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

export async function POST(request: Request) {
  try {
    const authHeader = request.headers.get('authorization');
    
    if (!authHeader) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Create Supabase client with the user's token
    const token = authHeader.replace('Bearer ', '');
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    });

    // Get user from session
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const {
      problemTitle,
      problemSlug,
      difficulty,
      language,
      code,
      transcript,
      score,
      correctnessScore,
      codeQualityScore,
      explanationQualityScore,
      alignmentScore,
      testResults,
      feedback,
      durationSeconds,
    } = body;

    // Insert interview session
    const { data, error } = await supabase
      .from('interview_sessions')
      .insert({
        user_id: user.id,
        problem_title: problemTitle,
        problem_slug: problemSlug,
        difficulty,
        language,
        code,
        transcript: transcript?.join(' ') || null,
        score,
        correctness_score: correctnessScore,
        code_quality_score: codeQualityScore,
        explanation_quality_score: explanationQualityScore,
        alignment_score: alignmentScore,
        test_results: testResults,
        feedback,
        duration_seconds: durationSeconds,
      })
      .select()
      .single();

    if (error) {
      console.error('Error saving session:', error);
      return NextResponse.json({ error: 'Failed to save session' }, { status: 500 });
    }

    return NextResponse.json({ success: true, session: data });
  } catch (error: any) {
    console.error('Error saving interview session:', error);
    return NextResponse.json({ error: error.message || 'Failed to save session' }, { status: 500 });
  }
}

