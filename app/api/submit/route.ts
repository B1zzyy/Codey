import { NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { code, transcript, problemTitle, testResults, language } = body;

    // Get API key from environment variable or fallback to config.json
    let apiKey = process.env.GEMINI_API_KEY;
    
    // Fallback: try to read from parent config.json (for development)
    if (!apiKey) {
      try {
        const fs = require('fs');
        const path = require('path');
        // Try multiple possible paths for config.json
        const possiblePaths = [
          path.join(process.cwd(), '..', 'config.json'),
          path.join(process.cwd(), '..', '..', 'config.json'),
          path.resolve(__dirname, '..', '..', '..', '..', 'config.json'),
        ];
        
        for (const configPath of possiblePaths) {
          if (fs.existsSync(configPath)) {
            const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
            if (config.apiKey) {
              apiKey = config.apiKey;
              break;
            }
          }
        }
      } catch (e) {
        // Ignore errors, will use env var only
        console.log('Could not read config.json, using environment variable only');
      }
    }
    
    if (!apiKey) {
      return NextResponse.json(
        { error: 'Gemini API key not configured. Please set GEMINI_API_KEY environment variable in .env.local file.' },
        { status: 500 }
      );
    }

    // Initialize Gemini
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: 'gemini-flash-latest' });

    // Combine transcript into a single string
    const fullTranscript = transcript.join(' ');

    // Determine if code passed all tests
    const allTestsPassed = testResults && testResults.length > 0 && testResults.every((r: any) => r.passed);
    const testPassRate = testResults && testResults.length > 0 
      ? (testResults.filter((r: any) => r.passed).length / testResults.length) * 100 
      : 0;

           // Create the prompt for evaluation
           const prompt = `You are an expert coding interview evaluator. Analyze the following coding interview submission and provide a comprehensive, actionable evaluation.

           **Problem:** ${problemTitle || 'Coding Problem'}

           **Language:** ${language}

           **Code:**
           \`\`\`${language}
           ${code}
           \`\`\`

           **Test Results:**
           ${allTestsPassed ? '✅ All tests passed' : `❌ ${testResults?.filter((r: any) => r.passed).length || 0}/${testResults?.length || 0} tests passed (${testPassRate.toFixed(1)}% pass rate)`}
           ${!allTestsPassed && testResults ? `\nFailed test cases:\n${testResults.filter((r: any) => !r.passed).map((r: any, i: number) => `Test ${i + 1}: Expected ${r.testCase.expectedOutput}, Got ${r.actualOutput || 'Error'}`).join('\n')}` : ''}

           **Spoken Explanation (Transcript):**
           ${fullTranscript || 'No explanation provided'}

           **Evaluation Criteria:**
           1. **Code Correctness (40 points)**: Does the code solve the problem correctly? Are all test cases passing? If tests failed, what went wrong?
           2. **Code Quality (20 points)**: Is the code clean, readable, well-structured? Are variable names meaningful? Is the logic clear? Are there any code smells or inefficiencies?
           3. **Explanation Quality (25 points)**: Does the spoken explanation clearly describe the approach, thought process, and reasoning? Is it easy to follow? Does it explain WHY decisions were made?
           4. **Explanation-Code Alignment (15 points)**: Does the explanation match what was actually implemented? Are there discrepancies between what was said and what was coded?

           **CRITICAL INSTRUCTIONS:**
           - Provide SPECIFIC, ACTIONABLE feedback - avoid generic statements like "good job" or "needs improvement"
           - For code quality: Point out SPECIFIC lines, patterns, or practices that are good or need work (e.g., "Line 15: Using a hash map here is efficient" or "Consider extracting the validation logic into a separate function for better readability")
           - For explanation: Give SPECIFIC examples of what was said well or what was confusing (e.g., "You clearly explained the two-pointer approach at 2:30" or "The explanation jumped between concepts without connecting them")
   - For alignment: Point out SPECIFIC discrepancies (e.g., "You mentioned using a stack but implemented a queue" or "Your explanation of the time complexity was accurate")
           - If tests failed: Explain SPECIFICALLY what went wrong and how to fix it
           - Be encouraging but honest - focus on learning opportunities
           - If no transcript was provided, give 0 points for explanation-related categories and mention this in feedback
           - Keep detailedFeedback concise but specific (2-3 sentences max per point)
           - DO NOT include markdown tables, headers, or complex formatting in detailedFeedback - use plain text only

           **Response Format (JSON only, no markdown):**
           {
             "totalScore": 85,
             "breakdown": {
               "correctness": 40,
               "codeQuality": 18,
               "explanationQuality": 20,
               "alignment": 7
             },
             "feedback": {
               "strengths": [
                 "Used optimal O(n) time complexity with hash map approach",
                 "Clearly explained the two-pointer technique before implementing it",
                 "Variable names like 'left' and 'right' are descriptive"
               ],
               "improvements": [
                 "Line 8: Consider adding a comment explaining why we check 'nums.length < 2'",
                 "The explanation mentioned 'sliding window' but the code uses two pointers - clarify the terminology",
                 "Could handle edge case where target is negative more explicitly"
               ],
               "detailedFeedback": "Your solution correctly solves the problem with optimal time complexity. The hash map approach you chose is efficient and well-implemented. Your explanation was clear when you described the approach, but there was a terminology mismatch: you said 'sliding window' when you actually implemented a two-pointer technique. Consider being more precise with algorithm names. The code is clean, but adding a brief comment on line 8 explaining the early return would improve readability. Overall, strong technical skills with room to improve communication precision."
             }
           }`;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();

    // Try to parse JSON from the response
    let evaluation;
    try {
      // Extract JSON from markdown code blocks if present
      const jsonMatch = text.match(/```(?:json)?\s*(\{[\s\S]*\})\s*```/);
      if (jsonMatch) {
        evaluation = JSON.parse(jsonMatch[1]);
      } else {
        // Try to find JSON object in the text
        const jsonObjectMatch = text.match(/\{[\s\S]*\}/);
        if (jsonObjectMatch) {
          evaluation = JSON.parse(jsonObjectMatch[0]);
        } else {
          throw new Error('No JSON found in response');
        }
      }
    } catch (parseError) {
      // If parsing fails, create a structured response from the text
      console.error('Failed to parse JSON response:', parseError);
      console.log('Raw response:', text);
      
      // Extract score if mentioned
      const scoreMatch = text.match(/(\d+)%|score[:\s]+(\d+)/i);
      const extractedScore = scoreMatch ? parseInt(scoreMatch[1] || scoreMatch[2]) : 0;
      
      evaluation = {
        totalScore: extractedScore,
        breakdown: {
          correctness: allTestsPassed ? 40 : Math.round(testPassRate * 0.4),
          codeQuality: 15,
          explanationQuality: fullTranscript ? 15 : 0,
          alignment: fullTranscript ? 10 : 0
        },
        feedback: {
          strengths: [],
          improvements: [],
          detailedFeedback: text.substring(0, 500) // Use first 500 chars as feedback
        }
      };
    }

    // Ensure score is between 0 and 100
    if (evaluation.totalScore < 0) evaluation.totalScore = 0;
    if (evaluation.totalScore > 100) evaluation.totalScore = 100;

    return NextResponse.json({ 
      success: true,
      evaluation 
    });

  } catch (error: any) {
    console.error('Submission evaluation error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to evaluate submission' },
      { status: 500 }
    );
  }
}

