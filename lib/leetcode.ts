// LeetCode problem interface
export interface LeetCodeProblem {
  questionId: string;
  title: string;
  titleSlug: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  content: string; // HTML content of the problem
  codeSnippets: Array<{
    lang: string;
    langSlug: string;
    code: string;
  }>;
  exampleTestcases: string;
  hints: string[];
}

// Fetch problems list from LeetCode API via Next.js proxy (avoids CORS)
export async function fetchProblemsList(): Promise<any[]> {
  try {
    const response = await fetch('/api/leetcode?action=problems', {
      method: 'GET',
    });

    if (!response.ok) {
      throw new Error('Failed to fetch problems list');
    }

    const data = await response.json();
    return data.problems || [];
  } catch (error) {
    console.error('Error fetching problems list:', error);
    return [];
  }
}

// Fetch a specific problem's details using GraphQL via Next.js proxy
export async function fetchProblemDetails(titleSlug: string): Promise<LeetCodeProblem | null> {
  try {
    const response = await fetch(`/api/leetcode?action=problem&titleSlug=${encodeURIComponent(titleSlug)}`, {
      method: 'GET',
    });

    if (!response.ok) {
      throw new Error('Failed to fetch problem details');
    }

    const data = await response.json();
    return data.problem || null;
  } catch (error) {
    console.error('Error fetching problem details:', error);
    return null;
  }
}

// Get a random problem by difficulty
export async function getRandomProblem(difficulty?: 'Easy' | 'Medium' | 'Hard'): Promise<LeetCodeProblem | null> {
  try {
    const problems = await fetchProblemsList();
    
    if (problems.length === 0) {
      return null;
    }

    // Filter by difficulty if specified
    let filteredProblems = problems;
    if (difficulty) {
      const difficultyMap: { [key: string]: number } = {
        'Easy': 1,
        'Medium': 2,
        'Hard': 3,
      };
      filteredProblems = problems.filter(
        (p: any) => p.difficulty?.level === difficultyMap[difficulty]
      );
    }

    if (filteredProblems.length === 0) {
      filteredProblems = problems; // Fallback to all problems
    }

    // Get random problem
    const randomIndex = Math.floor(Math.random() * filteredProblems.length);
    const randomProblem = filteredProblems[randomIndex];

    // Fetch full details
    const titleSlug = randomProblem.stat?.question__title_slug;
    if (!titleSlug) {
      return null;
    }

    return await fetchProblemDetails(titleSlug);
  } catch (error) {
    console.error('Error getting random problem:', error);
    return null;
  }
}

