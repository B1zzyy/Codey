import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

// Create a server-side Supabase client
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

export async function GET(request: Request) {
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

    // Get all interview sessions for the user
    const { data: sessions, error: sessionsError } = await supabase
      .from('interview_sessions')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (sessionsError) {
      console.error('Error fetching sessions:', sessionsError);
      return NextResponse.json({ error: 'Failed to fetch sessions' }, { status: 500 });
    }

    const totalInterviews = sessions?.length || 0;
    
    // Calculate average score
    const scoresWithValues = sessions?.filter(s => s.score !== null && s.score !== undefined) || [];
    const averageScore = scoresWithValues.length > 0
      ? Math.round(scoresWithValues.reduce((sum, s) => sum + s.score, 0) / scoresWithValues.length)
      : 0;

    // Count unique problems solved
    const uniqueProblems = new Set(sessions?.map(s => s.problem_slug) || []);
    const problemsSolved = uniqueProblems.size;

    // Calculate best streak (consecutive days with at least one session)
    const sessionsByDate = new Map<string, number>();
    sessions?.forEach(session => {
      const date = new Date(session.created_at).toDateString();
      sessionsByDate.set(date, (sessionsByDate.get(date) || 0) + 1);
    });
    
    const sortedDates = Array.from(sessionsByDate.keys()).sort((a, b) => 
      new Date(a).getTime() - new Date(b).getTime()
    );
    
    let bestStreak = 0;
    let currentStreak = 0;
    let lastDate: Date | null = null;
    
    sortedDates.forEach(dateStr => {
      const currentDate = new Date(dateStr);
      if (lastDate === null) {
        currentStreak = 1;
      } else {
        const daysDiff = Math.floor((currentDate.getTime() - lastDate.getTime()) / (1000 * 60 * 60 * 24));
        if (daysDiff === 1) {
          currentStreak++;
        } else {
          currentStreak = 1;
        }
      }
      bestStreak = Math.max(bestStreak, currentStreak);
      lastDate = currentDate;
    });

    // Calculate current streak
    const today = new Date().toDateString();
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toDateString();
    let currentStreakDays = 0;
    if (sessionsByDate.has(today) || sessionsByDate.has(yesterday)) {
      // Check backwards from today
      let checkDate = new Date();
      while (sessionsByDate.has(checkDate.toDateString())) {
        currentStreakDays++;
        checkDate.setDate(checkDate.getDate() - 1);
      }
    }

    // Get score trend (last 12 interviews)
    const recentSessions = sessions?.slice(0, 12).reverse() || [];
    const scoreTrend = recentSessions.map(s => s.score || 0);

    // Get difficulty distribution
    const difficultyCounts = {
      Easy: 0,
      Medium: 0,
      Hard: 0,
    };
    sessions?.forEach(session => {
      if (session.difficulty in difficultyCounts) {
        difficultyCounts[session.difficulty as keyof typeof difficultyCounts]++;
      }
    });
    
    const totalByDifficulty = difficultyCounts.Easy + difficultyCounts.Medium + difficultyCounts.Hard;
    const difficultyDistribution = {
      Easy: totalByDifficulty > 0 ? Math.round((difficultyCounts.Easy / totalByDifficulty) * 100) : 0,
      Medium: totalByDifficulty > 0 ? Math.round((difficultyCounts.Medium / totalByDifficulty) * 100) : 0,
      Hard: totalByDifficulty > 0 ? Math.round((difficultyCounts.Hard / totalByDifficulty) * 100) : 0,
    };

    // Calculate this week's interviews
    const oneWeekAgo = new Date();
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
    const thisWeekInterviews = sessions?.filter(s => 
      new Date(s.created_at) >= oneWeekAgo
    ).length || 0;

    // Calculate this month's problems solved
    const oneMonthAgo = new Date();
    oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);
    const thisMonthProblems = new Set(
      sessions?.filter(s => new Date(s.created_at) >= oneMonthAgo)
        .map(s => s.problem_slug) || []
    ).size;

    return NextResponse.json({
      totalInterviews,
      averageScore,
      problemsSolved,
      bestStreak,
      currentStreak: currentStreakDays,
      scoreTrend,
      difficultyDistribution,
      thisWeekInterviews,
      thisMonthProblems,
    });
  } catch (error: any) {
    console.error('Error fetching user stats:', error);
    return NextResponse.json({ error: error.message || 'Failed to fetch stats' }, { status: 500 });
  }
}

