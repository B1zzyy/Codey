import { NextResponse } from 'next/server';

// Proxy endpoint to fetch LeetCode problems (avoids CORS issues)
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const action = searchParams.get('action');
  const titleSlug = searchParams.get('titleSlug');

  try {
    if (action === 'problems') {
      // Fetch problems list
      const response = await fetch('https://leetcode.com/api/problems/all/', {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        },
      });

      if (!response.ok) {
        throw new Error('Failed to fetch problems list');
      }

      const data = await response.json();
      return NextResponse.json({ problems: data.stat_status_pairs || [] });
    }

    if (action === 'problem' && titleSlug) {
      // Fetch specific problem details
      const query = `
        query questionContent($titleSlug: String!) {
          question(titleSlug: $titleSlug) {
            questionId
            questionFrontendId
            title
            titleSlug
            content
            difficulty
            codeSnippets {
              lang
              langSlug
              code
            }
            exampleTestcases
            hints
          }
        }
      `;

      const response = await fetch('https://leetcode.com/graphql/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        },
        body: JSON.stringify({
          query,
          variables: { titleSlug },
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to fetch problem details');
      }

      const data = await response.json();
      return NextResponse.json({ problem: data.data?.question || null });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error: any) {
    console.error('LeetCode API error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to fetch from LeetCode' },
      { status: 500 }
    );
  }
}

