'use client';

import { useState, useRef, useEffect } from 'react';
import dynamic from 'next/dynamic';
import ThemeToggle from '@/components/ThemeToggle';
import { LeetCodeProblem, getRandomProblem } from '@/lib/leetcode';
import { TestCase, TestResult, extractTestCasesFromContent, runTests } from '@/lib/testRunner';

// Dynamically import Monaco Editor to avoid SSR issues
const MonacoEditor = dynamic(() => import('@monaco-editor/react'), { ssr: false });

export default function Home() {
  const [sessionStarted, setSessionStarted] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [transcript, setTranscript] = useState<string[]>([]);
  const [code, setCode] = useState('// Start coding here...\n');
  const [isDark, setIsDark] = useState(false);
  const [terminalOutput, setTerminalOutput] = useState<string[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [timer, setTimer] = useState(0);
  const [selectedLanguage, setSelectedLanguage] = useState('javascript');
  const [currentProblem, setCurrentProblem] = useState<LeetCodeProblem | null>(null);
  const [isLoadingProblem, setIsLoadingProblem] = useState(false);
  const [testCases, setTestCases] = useState<TestCase[]>([]);
  const [testResults, setTestResults] = useState<TestResult[]>([]);
  const [isRunningTests, setIsRunningTests] = useState(false);
  const [showTestResults, setShowTestResults] = useState(false);
  const [selectedTestIndex, setSelectedTestIndex] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [finalTime, setFinalTime] = useState<number | null>(null);
  const [submissionResult, setSubmissionResult] = useState<{
    totalScore: number;
    breakdown: {
      correctness: number;
      codeQuality: number;
      explanationQuality: number;
      alignment: number;
    };
    feedback: {
      strengths: string[];
      improvements: string[];
      detailedFeedback: string;
    };
  } | null>(null);
  const [showSubmissionResult, setShowSubmissionResult] = useState(false);
  const [activeProblemTab, setActiveProblemTab] = useState<'problem' | 'results'>('problem');
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const languages = [
    { value: 'javascript', label: 'JavaScript' },
    { value: 'typescript', label: 'TypeScript' },
    { value: 'python', label: 'Python' },
    { value: 'java', label: 'Java' },
    { value: 'cpp', label: 'C++' },
    { value: 'c', label: 'C' },
    { value: 'csharp', label: 'C#' },
    { value: 'go', label: 'Go' },
    { value: 'rust', label: 'Rust' },
    { value: 'php', label: 'PHP' },
    { value: 'ruby', label: 'Ruby' },
    { value: 'swift', label: 'Swift' },
  ];

  // Check theme for Monaco Editor
  useEffect(() => {
    const checkTheme = () => {
      setIsDark(document.documentElement.classList.contains('dark'));
    };
    checkTheme();
    
    const observer = new MutationObserver(checkTheme);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });
    
    return () => observer.disconnect();
  }, []);

  // Timer effect
  useEffect(() => {
    console.log('⏱️ Timer effect triggered:', { sessionStarted, isRecording, isSubmitting });
    if (sessionStarted && isRecording && !isSubmitting) {
      console.log('⏱️ Starting timer');
      timerIntervalRef.current = setInterval(() => {
        setTimer(prev => prev + 1);
      }, 1000);
    } else {
      if (timerIntervalRef.current) {
        console.log('⏱️ Stopping timer');
        clearInterval(timerIntervalRef.current);
        timerIntervalRef.current = null;
      }
    }

    return () => {
      if (timerIntervalRef.current) {
        console.log('⏱️ Cleanup: stopping timer');
        clearInterval(timerIntervalRef.current);
      }
    };
  }, [sessionStarted, isRecording, isSubmitting]);

  useEffect(() => {
    console.log('🎤 Speech recognition effect triggered:', { sessionStarted, isRecording, isSubmitting, hasSubmissionResult: !!submissionResult });
    if (!sessionStarted) return;

    // Don't start/restart recording if we're submitting OR have submission results
    if (isSubmitting) {
      console.log('🎤 Skipping recognition setup - submitting');
      return;
    }
    
    if (submissionResult) {
      console.log('🎤 Skipping recognition setup - submission results exist');
      return;
    }

    // Check if browser supports Web Speech API
    if (typeof window !== 'undefined') {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      
      if (!SpeechRecognition) {
        alert('Your browser does not support speech recognition. Please use Chrome.');
        return;
      }

      // Only create new recognition if we don't have one
      if (!recognitionRef.current) {
        console.log('🎤 Creating new recognition instance');
        const recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = false;
        recognition.lang = 'en-US';

        recognition.onresult = (event: SpeechRecognitionEvent) => {
          const currentTranscript = Array.from(event.results)
            .map(result => result[0].transcript)
            .join('');
          
          console.log('🎤 New transcript chunk:', currentTranscript);
          setTranscript(prev => {
            const updated = [...prev, currentTranscript];
            console.log('🎤 Updated transcript array:', updated);
            return updated;
          });
        };

        recognition.onerror = (event: any) => {
          console.error('Speech recognition error:', event.error);
          if (event.error === 'no-speech') {
            return;
          }
        };

        recognition.onend = () => {
          console.log('🎤 Recognition onend fired:', { isRecording, sessionStarted, isSubmitting, currentRef: recognitionRef.current === recognition });
          console.log('🎤 onend - Will check if should restart...');
          // Only restart if we're still recording AND session is still active AND not submitting
          if (isRecording && sessionStarted && recognitionRef.current === recognition && !isSubmitting) {
            console.log('🎤 Auto-restarting recognition - THIS SHOULD NOT HAPPEN AFTER SUBMIT');
            try {
              recognition.start();
              console.log('🎤 Recognition restarted - THIS IS A PROBLEM');
            } catch (e) {
              console.error('🎤 Error restarting recognition:', e);
              // Already started or stopped, ignore
            }
          } else {
            console.log('🎤 Not restarting recognition - Good!', {
              reason: !isRecording ? 'isRecording is false' :
                      !sessionStarted ? 'session not started' :
                      recognitionRef.current !== recognition ? 'ref mismatch' :
                      isSubmitting ? 'isSubmitting is true' : 'unknown'
            });
          }
        };

        recognitionRef.current = recognition;
      }

      // Only start/stop recording if we're not submitting AND don't have submission results
      // If we have submission results, the session is effectively "done" even if sessionStarted is true
      if (!isSubmitting && !submissionResult && recognitionRef.current) {
        if (sessionStarted && !isRecording) {
          // Auto-start recording when session starts
          console.log('🎤 Starting recognition (effect) - session started');
          try {
            recognitionRef.current.start();
            setIsRecording(true);
          } catch (e) {
            console.error('Failed to start recording:', e);
          }
        } else if (isRecording && sessionStarted) {
          // Keep recording running
          console.log('🎤 Recognition already running');
        } else if (!isRecording && sessionStarted) {
          // Stop if we're not recording but session is active (shouldn't happen normally)
          console.log('🎤 Stopping recognition in effect - isRecording is false');
          try {
            recognitionRef.current.stop();
            console.log('🎤 Recognition stopped in effect');
          } catch (e) {
            console.log('🎤 Recognition already stopped in effect');
            // Already stopped, ignore
          }
        }
      } else if (isSubmitting && recognitionRef.current) {
        console.log('🎤 Effect blocked - isSubmitting is true, will not start/stop recognition');
      } else if (submissionResult && recognitionRef.current) {
        console.log('🎤 Effect blocked - submissionResult exists, will not start/stop recognition');
      }
    }

    return () => {
      console.log('🎤 Cleanup: stopping recognition');
      if (recognitionRef.current && !isSubmitting) {
        recognitionRef.current.stop();
      }
    };
  }, [sessionStarted, isRecording, isSubmitting, submissionResult]);

  // Update code template when language changes
  const updateCodeTemplate = (language: string, problem: LeetCodeProblem | null) => {
    if (!problem?.codeSnippets || problem.codeSnippets.length === 0) {
      return;
    }

    const languageSlugMap: { [key: string]: string[] } = {
      'javascript': ['javascript', 'js'],
      'typescript': ['typescript', 'ts'],
      'python': ['python3', 'python'],
      'java': ['java'],
      'cpp': ['cpp', 'c++'],
      'c': ['c'],
      'csharp': ['csharp', 'c#'],
      'go': ['go', 'golang'],
      'rust': ['rust'],
      'php': ['php'],
      'ruby': ['ruby'],
      'swift': ['swift'],
    };

    const targetSlugs = languageSlugMap[language] || [language];
    
    // Try to find matching snippet
    let snippet = problem.codeSnippets.find(s => 
      targetSlugs.some(slug => s.langSlug.toLowerCase() === slug.toLowerCase())
    );
    
    // If not found, try matching by lang field as well
    if (!snippet) {
      snippet = problem.codeSnippets.find(s => 
        targetSlugs.some(slug => s.lang.toLowerCase().includes(slug.toLowerCase()) || slug.toLowerCase().includes(s.lang.toLowerCase()))
      );
    }
    
    if (snippet) {
      setCode(snippet.code);
    } else {
      // If no matching snippet, use the first available snippet
      console.warn(`No matching snippet found for ${language}. Using first available.`);
      setCode(problem.codeSnippets[0].code);
    }
  };

  const startSession = async () => {
    setIsLoadingProblem(true);
    setSessionStarted(true);
    
    // Reset submission state
    setIsSubmitting(false);
    setSubmissionResult(null);
    setShowSubmissionResult(false);
    setActiveProblemTab('problem');
    setFinalTime(null);
    
    // Fetch a random LeetCode problem
    const problem = await getRandomProblem();
    setCurrentProblem(problem);
    
    // Set initial code based on language and problem
    if (problem?.codeSnippets && problem.codeSnippets.length > 0) {
      updateCodeTemplate(selectedLanguage, problem);
    } else {
      // Fallback if no problem loaded or no code snippets
      if (selectedLanguage === 'javascript') {
        setCode('// Start coding here...\n// Use console.log() to print output\n// Example: console.log("Hello, World!");\n');
      } else if (selectedLanguage === 'python') {
        setCode('# Start coding here...\n# Use print() to print output\n# Example: print("Hello, World!")\n');
      } else {
        setCode('// Start coding here...\n');
      }
    }
    
    setTranscript([]);
    setTimer(0);
    setTerminalOutput([]);
    setTestResults([]);
    setShowTestResults(false);
    
    // Extract test cases from exampleTestcases API field (use code template for parameter names)
    if (problem?.exampleTestcases) {
      // Always use the ORIGINAL template from LeetCode, not user's modified code
      // This ensures we extract parameter names correctly
      const templateCode = problem.codeSnippets?.find(s => 
        s.langSlug === selectedLanguage || 
        (selectedLanguage === 'python' && s.langSlug === 'python3') ||
        (selectedLanguage === 'javascript' && s.langSlug === 'javascript')
      )?.code || '';
      
      console.log('🔍 Extracting test cases:', {
        hasExampleTestcases: !!problem.exampleTestcases,
        exampleTestcases: problem.exampleTestcases,
        templateCode: templateCode.substring(0, 200),
        selectedLanguage
      });
      
      const extractedTestCases = extractTestCasesFromContent(problem.content || '', problem.exampleTestcases, templateCode);
      
      console.log('✅ Extracted test cases:', extractedTestCases);
      
      setTestCases(extractedTestCases);
    } else {
      console.log('❌ No exampleTestcases found');
      setTestCases([]);
    }
    
    setIsLoadingProblem(false);
  };

  const stopSession = () => {
    // Set recording to false first to prevent auto-restart
    setIsRecording(false);
    
    // Stop and abort the recognition to fully stop recording
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
        recognitionRef.current.abort();
      } catch (e) {
        // Ignore errors if already stopped
      }
      recognitionRef.current = null;
    }
    
    // Clear timer
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    
    // Reset session state
    setSessionStarted(false);
    setTimer(0);
    setFinalTime(null);
    setTranscript([]);
  };

  const handleCodeChange = (value: string | undefined) => {
    setCode(value || '');
  };

  const handleLanguageChange = (newLanguage: string) => {
    setSelectedLanguage(newLanguage);
    // Update code template if we have a problem loaded
    if (currentProblem) {
      updateCodeTemplate(newLanguage, currentProblem);
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const runTestsHandler = async () => {
    if (testCases.length === 0) {
      // Fallback to regular code execution if no test cases
      runCode();
      return;
    }
    
    setIsRunningTests(true);
    setShowTestResults(true);
    setTestResults([]);
    
    try {
      const results = await runTests(code, selectedLanguage, testCases);
      setTestResults(results);
      setSelectedTestIndex(0); // Reset to first test case when new results come in
    } catch (error: any) {
      setTestResults([{
        testCase: testCases[0],
        actualOutput: null,
        passed: false,
        error: error.message || 'Failed to run tests',
      }]);
    } finally {
      setIsRunningTests(false);
    }
  };

  const runCode = async () => {
    setIsRunning(true);
    setTerminalOutput([]);
    setShowTestResults(false);

    // JavaScript can run directly in the browser
    if (selectedLanguage === 'javascript') {
      const originalLog = console.log;
      const originalError = console.error;
      const logs: string[] = [];
      
      console.log = (...args: any[]) => {
        logs.push(args.map(arg => 
          typeof arg === 'object' ? JSON.stringify(arg, null, 2) : String(arg)
        ).join(' '));
        originalLog(...args);
      };
      
      console.error = (...args: any[]) => {
        logs.push('ERROR: ' + args.map(arg => 
          typeof arg === 'object' ? JSON.stringify(arg, null, 2) : String(arg)
        ).join(' '));
        originalError(...args);
      };

      try {
        const wrappedCode = `
          (function() {
            ${code}
          })();
        `;
        
        const result = eval(wrappedCode);
        
        if (result !== undefined) {
          logs.push(String(result));
        }
        
        setTerminalOutput(logs.length > 0 ? logs : ['Code executed successfully (no output)']);
      } catch (error: any) {
        setTerminalOutput([`Error: ${error.message}`]);
      } finally {
        console.log = originalLog;
        console.error = originalError;
        setIsRunning(false);
      }
    } else {
      // For other languages, use Piston API (free code execution service)
      try {
        const languageMap: { [key: string]: string } = {
          'python': 'python3',
          'java': 'java',
          'cpp': 'cpp',
          'c': 'c',
          'csharp': 'csharp',
          'go': 'go',
          'rust': 'rust',
          'php': 'php',
          'ruby': 'ruby',
          'swift': 'swift',
          'typescript': 'typescript',
        };

        const pistonLanguage = languageMap[selectedLanguage] || selectedLanguage;
        
        const response = await fetch('https://emkc.org/api/v2/piston/execute', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            language: pistonLanguage,
            version: '*',
            files: [
              {
                content: code,
              },
            ],
          }),
        });

        const data = await response.json();
        
        if (data.run) {
          const output: string[] = [];
          if (data.run.stdout) {
            output.push(data.run.stdout);
          }
          if (data.run.stderr) {
            output.push(`ERROR: ${data.run.stderr}`);
          }
          if (data.run.output && !data.run.stdout && !data.run.stderr) {
            output.push(data.run.output);
          }
          
          if (output.length === 0) {
            output.push('Code executed successfully (no output)');
          }
          
          setTerminalOutput(output);
        } else {
          setTerminalOutput([`Error: ${data.message || 'Failed to execute code'}`]);
        }
      } catch (error: any) {
        setTerminalOutput([`Error: ${error.message || 'Failed to connect to code execution service'}`]);
      } finally {
        setIsRunning(false);
      }
    }
  };

  // Home Screen
  if (!sessionStarted) {
  return (
      <div className="min-h-screen bg-background text-foreground flex items-center justify-center">
        <div className="max-w-2xl mx-auto px-6 text-center">
          <h1 className="text-5xl font-bold mb-6 tracking-tight">Codey</h1>
          <p className="text-xl text-muted-foreground mb-8">
            Practice coding interviews with AI-powered feedback
          </p>
          
          <div className="bg-card border border-border rounded-lg p-8 mb-8">
            <h2 className="text-2xl font-semibold mb-4">Start Live Coding Interview</h2>
            <p className="text-muted-foreground mb-6 leading-relaxed">
              Your speech will be recorded using your microphone while you code. 
              Speak naturally and explain your thought process as you solve the problem. 
              Both your code and your explanation will be evaluated.
            </p>
            
            <button
              onClick={startSession}
              className="px-8 py-4 bg-primary text-primary-foreground rounded-lg font-medium text-lg transition-all hover:opacity-90 active:scale-95 shadow-sm flex items-center gap-3 mx-auto"
            >
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
              </svg>
              Start Interview
            </button>
          </div>
        </div>
        <ThemeToggle />
      </div>
    );
  }

  // Coding Session Screen
  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-10">
        <div className="w-full px-6 py-4">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-bold tracking-tight">Codey</h1>
            <div className="flex items-center gap-4">
              {/* Timer */}
              <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border-2 ${
                finalTime !== null 
                  ? 'border-green-500/50 bg-green-500/10' 
                  : 'border-border bg-card/50'
              }`}>
                <div className="text-lg font-mono font-semibold">
                  {formatTime(finalTime !== null ? finalTime : timer)}
                </div>
                {finalTime !== null && (
                  <svg className="h-5 w-5 text-green-600 dark:text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                )}
              </div>
              
              {/* Mic Indicator */}
              {isRecording && !isSubmitting && !submissionResult && (
                <div className="flex items-center gap-2">
                  <div className="relative">
                    <div className="absolute inset-0 rounded-full bg-primary/20 animate-ping"></div>
                    <div className="relative bg-primary rounded-full p-2">
                      <svg className="h-4 w-4 text-primary-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                      </svg>
                    </div>
                  </div>
                  <span className="text-sm text-muted-foreground">Recording</span>
                </div>
              )}
              
              {/* Stop Session Button */}
              <button
                onClick={stopSession}
                className="px-4 py-2 bg-secondary text-secondary-foreground rounded-lg font-medium transition-all hover:opacity-90 active:scale-95 shadow-sm"
              >
                End Session
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content - Fixed height layout like LeetCode */}
      <main className="w-full h-[calc(100vh-80px)] overflow-hidden flex flex-col">
        {/* Top Row: Problem Box and Code Editor */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 flex-1 min-h-0 px-6 pt-4">
          {/* Problem Box */}
          <div className="flex flex-col min-h-0">
            <div className="flex-1 bg-card border border-border rounded-lg overflow-hidden flex flex-col min-h-0">
              {/* Tab Banner */}
              <div className="flex items-center gap-2 px-4 py-1.5 border-b border-border bg-muted/30 flex-shrink-0">
                <button
                  onClick={() => setActiveProblemTab('problem')}
                  className={`px-3 py-1 text-sm font-medium rounded transition-colors flex items-center gap-2 ${
                    activeProblemTab === 'problem'
                      ? 'bg-background text-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  Problem Statement
                </button>
                {submissionResult && (
                  <button
                    onClick={() => setActiveProblemTab('results')}
                    className={`px-3 py-1 text-sm font-medium rounded transition-colors flex items-center gap-2 ${
                      activeProblemTab === 'results'
                        ? 'bg-background text-foreground'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                    </svg>
                    Results
                  </button>
                )}
              </div>
              <div className="flex-1 overflow-y-auto p-6">
                {isLoadingProblem ? (
                <div className="flex items-center justify-center h-full">
                  <div className="text-center">
                    <svg className="animate-spin h-8 w-8 text-primary mx-auto mb-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    <p className="text-muted-foreground">Loading problem...</p>
                  </div>
                </div>
              ) : isSubmitting ? (
                <div className="h-full overflow-y-auto p-6">
                  <div className="space-y-6">
                    {/* Skeleton Loading for Evaluation */}
                    <div className="text-center mb-6 py-4">
                      <div className="relative inline-block" style={{ width: '240px', height: '140px' }}>
                        {/* Skeleton semicircle */}
                        <svg width="240" height="140" viewBox="0 0 240 140" className="absolute top-0 left-0">
                          <path
                            d="M 20 120 A 100 100 0 0 1 220 120"
                            fill="none"
                            stroke="var(--muted)"
                            strokeWidth="16"
                            strokeLinecap="round"
                          />
                        </svg>
                        {/* Skeleton percentage */}
                        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none pt-12">
                          <div className="h-16 w-24 bg-muted rounded-lg animate-pulse mb-2"></div>
                          <div className="h-4 w-24 bg-muted rounded animate-pulse"></div>
                        </div>
                      </div>
                    </div>

                    {/* Skeleton Score Breakdown */}
                    <div className="grid grid-cols-2 gap-3">
                      {[1, 2, 3, 4].map((i) => (
                        <div key={i} className="bg-muted/50 p-4 rounded-lg border border-border">
                          <div className="flex items-center justify-between mb-2">
                            <div className="h-4 w-24 bg-muted rounded animate-pulse"></div>
                            <div className="h-4 w-12 bg-muted rounded animate-pulse"></div>
                          </div>
                          <div className="w-full bg-muted rounded-full h-2">
                            <div className="h-2 bg-muted rounded-full animate-pulse" style={{ width: `${Math.random() * 100}%` }}></div>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Skeleton Feedback Sections */}
                    <div className="space-y-4">
                      <div className="bg-muted/50 border border-border p-4 rounded-lg">
                        <div className="flex items-center gap-2 mb-3">
                          <div className="h-5 w-5 bg-muted rounded animate-pulse"></div>
                          <div className="h-6 w-32 bg-muted rounded animate-pulse"></div>
                        </div>
                        <div className="space-y-2">
                          <div className="h-4 w-full bg-muted rounded animate-pulse"></div>
                          <div className="h-4 w-3/4 bg-muted rounded animate-pulse"></div>
                          <div className="h-4 w-5/6 bg-muted rounded animate-pulse"></div>
                        </div>
                      </div>
                      <div className="bg-muted/50 border border-border p-4 rounded-lg">
                        <div className="flex items-center gap-2 mb-3">
                          <div className="h-5 w-5 bg-muted rounded animate-pulse"></div>
                          <div className="h-6 w-40 bg-muted rounded animate-pulse"></div>
                        </div>
                        <div className="space-y-2">
                          <div className="h-4 w-full bg-muted rounded animate-pulse"></div>
                          <div className="h-4 w-4/5 bg-muted rounded animate-pulse"></div>
                        </div>
                      </div>
                      <div className="bg-muted/50 border border-border p-4 rounded-lg">
                        <div className="h-6 w-32 bg-muted rounded animate-pulse mb-3"></div>
                        <div className="space-y-2">
                          <div className="h-4 w-full bg-muted rounded animate-pulse"></div>
                          <div className="h-4 w-full bg-muted rounded animate-pulse"></div>
                          <div className="h-4 w-3/4 bg-muted rounded animate-pulse"></div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : activeProblemTab === 'results' && submissionResult ? (
                <div className="h-full overflow-y-auto p-6">
                  <div className="space-y-6">
                    {/* Score Display with Semicircle Arc */}
                    <div className="text-center mb-6 py-4">
                      <div className="relative inline-block" style={{ width: '240px', height: '140px' }}>
                        <svg width="240" height="140" viewBox="0 0 240 140" className="absolute top-0 left-0">
                          <defs>
                            <linearGradient id="scoreGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                              <stop offset="0%" stopColor={submissionResult.totalScore >= 80 ? 'oklch(0.6167 0.1367 135.6120)' :
                                                           submissionResult.totalScore >= 60 ? 'oklch(0.7055 0.1561 135.1649)' :
                                                           'oklch(0.6786 0.2095 24.6583)'} />
                            </linearGradient>
                          </defs>
                          {/* Background semicircle */}
                          <path
                            d="M 20 120 A 100 100 0 0 1 220 120"
                            fill="none"
                            stroke="var(--muted)"
                            strokeWidth="16"
                            strokeLinecap="round"
                          />
                          {/* Progress semicircle */}
                          <path
                            d="M 20 120 A 100 100 0 0 1 220 120"
                            fill="none"
                            stroke="url(#scoreGradient)"
                            strokeWidth="16"
                            strokeLinecap="round"
                            strokeDasharray={`${Math.PI * 100}`}
                            strokeDashoffset={`${Math.PI * 100 * (1 - submissionResult.totalScore / 100)}`}
                            className="transition-all duration-1000 ease-out"
                          />
                        </svg>
                        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none pt-16">
                          <div className="text-6xl font-bold mb-2" style={{
                            color: submissionResult.totalScore >= 80 ? 'oklch(0.6167 0.1367 135.6120)' :
                                   submissionResult.totalScore >= 60 ? 'oklch(0.7055 0.1561 135.1649)' :
                                   'oklch(0.6786 0.2095 24.6583)',
                            lineHeight: '1'
                          }}>
                            {submissionResult.totalScore}%
                          </div>
                          <p className="text-sm text-muted-foreground font-medium">Overall Score</p>
                        </div>
                      </div>
                    </div>

                    {/* Score Breakdown */}
                    <div className="grid grid-cols-2 gap-3">
                      <div className="bg-muted/50 p-4 rounded-lg border border-border">
                        <div className="flex items-center justify-between mb-2">
                          <p className="text-xs font-medium text-muted-foreground">Code Correctness</p>
                          <p className="text-sm font-semibold">{submissionResult.breakdown.correctness}/40</p>
                        </div>
                        <div className="w-full bg-muted rounded-full h-2">
                          <div 
                            className="h-2 rounded-full transition-all duration-500"
                            style={{
                              width: `${(submissionResult.breakdown.correctness / 40) * 100}%`,
                              backgroundColor: 'oklch(0.6167 0.1367 135.6120)'
                            }}
                          />
                        </div>
                      </div>
                      <div className="bg-muted/50 p-4 rounded-lg border border-border">
                        <div className="flex items-center justify-between mb-2">
                          <p className="text-xs font-medium text-muted-foreground">Code Quality</p>
                          <p className="text-sm font-semibold">{submissionResult.breakdown.codeQuality}/20</p>
                        </div>
                        <div className="w-full bg-muted rounded-full h-2">
                          <div 
                            className="h-2 rounded-full transition-all duration-500"
                            style={{
                              width: `${(submissionResult.breakdown.codeQuality / 20) * 100}%`,
                              backgroundColor: 'oklch(0.6167 0.1367 135.6120)'
                            }}
                          />
                        </div>
                      </div>
                      <div className="bg-muted/50 p-4 rounded-lg border border-border">
                        <div className="flex items-center justify-between mb-2">
                          <p className="text-xs font-medium text-muted-foreground">Explanation Quality</p>
                          <p className="text-sm font-semibold">{submissionResult.breakdown.explanationQuality}/25</p>
                        </div>
                        <div className="w-full bg-muted rounded-full h-2">
                          <div 
                            className="h-2 rounded-full transition-all duration-500"
                            style={{
                              width: `${(submissionResult.breakdown.explanationQuality / 25) * 100}%`,
                              backgroundColor: 'oklch(0.6167 0.1367 135.6120)'
                            }}
                          />
                        </div>
                      </div>
                      <div className="bg-muted/50 p-4 rounded-lg border border-border">
                        <div className="flex items-center justify-between mb-2">
                          <p className="text-xs font-medium text-muted-foreground">Code Alignment</p>
                          <p className="text-sm font-semibold">{submissionResult.breakdown.alignment}/15</p>
                        </div>
                        <div className="w-full bg-muted rounded-full h-2">
                          <div 
                            className="h-2 rounded-full transition-all duration-500"
                            style={{
                              width: `${(submissionResult.breakdown.alignment / 15) * 100}%`,
                              backgroundColor: 'oklch(0.6167 0.1367 135.6120)'
                            }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Feedback Sections */}
                    <div className="space-y-4">
                      {submissionResult.feedback.strengths.length > 0 && (
                        <div className="bg-green-500/10 border border-green-500/30 p-4 rounded-lg">
                          <div className="flex items-center gap-2 mb-3">
                            <svg className="h-5 w-5 text-green-600 dark:text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                            <h3 className="text-lg font-semibold text-green-600 dark:text-green-400">Strengths</h3>
                          </div>
                          <ul className="list-disc list-inside space-y-2 text-card-foreground">
                            {submissionResult.feedback.strengths.map((strength, index) => (
                              <li key={index} className="leading-relaxed">{strength}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {submissionResult.feedback.improvements.length > 0 && (
                        <div className="bg-yellow-500/10 border border-yellow-500/30 p-4 rounded-lg">
                          <div className="flex items-center gap-2 mb-3">
                            <svg className="h-5 w-5 text-yellow-600 dark:text-yellow-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                            </svg>
                            <h3 className="text-lg font-semibold text-yellow-600 dark:text-yellow-400">Areas for Improvement</h3>
                          </div>
                          <ul className="list-disc list-inside space-y-2 text-card-foreground">
                            {submissionResult.feedback.improvements.map((improvement, index) => (
                              <li key={index} className="leading-relaxed">{improvement}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {submissionResult.feedback.detailedFeedback && (
                        <div className="bg-muted/50 border border-border p-4 rounded-lg">
                          <h3 className="text-lg font-semibold mb-3 text-card-foreground">Detailed Feedback</h3>
                          <p className="text-card-foreground leading-relaxed whitespace-pre-wrap">{submissionResult.feedback.detailedFeedback}</p>
                        </div>
                      )}
                    </div>

                  </div>
                </div>
              ) : activeProblemTab === 'problem' && currentProblem ? (
                <div className="h-full overflow-y-auto p-6">
                  <div className="prose prose-sm max-w-none dark:prose-invert">
                    <div className="mb-6 pb-4 border-b border-border">
                      <h3 className="text-2xl font-semibold mb-2">{currentProblem.title}</h3>
                      <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full inline-block ${
                        currentProblem.difficulty === 'Easy' ? 'bg-green-500/20 text-green-600 dark:text-green-400' :
                        currentProblem.difficulty === 'Medium' ? 'bg-yellow-500/20 text-yellow-600 dark:text-yellow-400' :
                        'bg-red-500/20 text-red-600 dark:text-red-400'
                      }`}>
                        {currentProblem.difficulty}
                      </span>
                    </div>
                    <div 
                      className="text-card-foreground"
                      dangerouslySetInnerHTML={{ __html: currentProblem.content }}
                    />
                    {currentProblem.hints && currentProblem.hints.length > 0 && (
                      <div className="bg-muted p-4 rounded-lg mt-6 border border-border">
                        <p className="text-sm font-semibold mb-3 text-card-foreground">Hints:</p>
                        <ul className="text-sm text-card-foreground list-disc list-inside space-y-2">
                          {currentProblem.hints.map((hint, index) => (
                            <li key={index} className="leading-relaxed">{hint}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="prose prose-sm max-w-none dark:prose-invert">
                  <h3 className="text-xl font-semibold mb-4">Two Sum</h3>
                  <p className="text-card-foreground mb-4">
                    Given an array of integers <code className="bg-muted px-1 py-0.5 rounded">nums</code> and an integer <code className="bg-muted px-1 py-0.5 rounded">target</code>, return <em>indices of the two numbers such that they add up to</em> <code className="bg-muted px-1 py-0.5 rounded">target</code>.
                  </p>
                  <p className="text-card-foreground mb-4">
                    You may assume that each input would have <strong>exactly one solution</strong>, and you may not use the same element twice.
                  </p>
                  <p className="text-card-foreground mb-4">
                    You can return the answer in any order.
                  </p>
                  <div className="bg-muted p-4 rounded-lg mb-4">
                    <p className="text-sm font-semibold mb-2">Example 1:</p>
                    <p className="text-sm text-card-foreground mb-1">
                      <strong>Input:</strong> nums = [2,7,11,15], target = 9
                    </p>
                    <p className="text-sm text-card-foreground mb-1">
                      <strong>Output:</strong> [0,1]
                    </p>
                    <p className="text-sm text-card-foreground">
                      <strong>Explanation:</strong> Because nums[0] + nums[1] == 9, we return [0, 1].
                    </p>
                  </div>
                  <div className="bg-muted p-4 rounded-lg mb-4">
                    <p className="text-sm font-semibold mb-2">Constraints:</p>
                    <ul className="text-sm text-card-foreground list-disc list-inside space-y-1">
                      <li>2 ≤ nums.length ≤ 10⁴</li>
                      <li>-10⁹ ≤ nums[i] ≤ 10⁹</li>
                      <li>-10⁹ ≤ target ≤ 10⁹</li>
                      <li>Only one valid answer exists.</li>
                    </ul>
                  </div>
                </div>
                )}
              </div>
            </div>
          </div>

          {/* Code Editor Section */}
          <div className="flex flex-col min-h-0">
            <div className="flex flex-col border border-border rounded-lg overflow-hidden bg-card flex-1 min-h-0">
              {/* Language Selector Banner */}
              <div className="bg-muted/50 border-b border-border px-4 py-2 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <label className="text-xs font-medium text-muted-foreground">Language:</label>
                  <select
                    value={selectedLanguage}
                    onChange={(e) => handleLanguageChange(e.target.value)}
                    className="px-2 py-1 bg-background border border-border rounded text-xs font-medium focus:outline-none focus:ring-1 focus:ring-primary"
                  >
                    {languages.map((lang) => (
                      <option key={lang.value} value={lang.value}>
                        {lang.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              
              <div className="flex-1 min-h-0" style={{ height: '100%' }}>
                <MonacoEditor
                  height="100%"
                  language={selectedLanguage}
                  theme={isDark ? "vs-dark" : "vs"}
                  value={code}
                  onChange={handleCodeChange}
                  options={{
                    minimap: { enabled: false },
                    fontSize: 14,
                    lineNumbers: 'on',
                    scrollBeyondLastLine: false,
                    automaticLayout: true,
                  }}
                />
              </div>
              
              {/* Test Cases Output - Fixed height with scroll */}
              <div className="border-t border-border bg-muted/30 flex flex-col flex-shrink-0" style={{ height: '300px', minHeight: '300px', maxHeight: '300px' }}>
                {/* Header - Fixed */}
                <div className="px-4 py-2 border-b border-border flex items-center justify-between flex-shrink-0">
                  <div className="flex items-center gap-2">
                    {showTestResults && testResults.length > 0 && testResults.every(r => r.passed) && (
                      <svg className="h-4 w-4 text-green-600 dark:text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                    )}
                    <span className="text-muted-foreground">Testcase</span>
                    <span className="text-muted-foreground">→</span>
                    <span className="text-sm font-medium">Test Result</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={runTestsHandler}
                      disabled={isRunningTests || isRunning}
                      className="px-4 py-2 bg-secondary text-secondary-foreground rounded-lg text-sm font-medium transition-all hover:opacity-90 active:scale-95 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                      title="Run test cases"
                    >
                      {isRunningTests ? (
                        <>
                          <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                          </svg>
                          Running...
                        </>
                      ) : (
                        <>
                          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          Run Code
                        </>
                      )}
                    </button>
                    <button
                      onClick={async () => {
                        console.log('🔴 Submit button clicked');
                        if (!sessionStarted) {
                          alert('Please start a session first');
                          return;
                        }
                        
                        console.log('🔴 Setting isSubmitting to true');
                        // Set submitting first to prevent auto-restart
                        setIsSubmitting(true);
                        
                        console.log('🔴 Current transcript before stopping:', transcript);
                        console.log('🔴 Transcript length:', transcript.length);
                        
                        // Wait a moment to allow any pending transcript events to fire
                        // This ensures we capture the final speech before stopping
                        await new Promise(resolve => setTimeout(resolve, 1000));
                        
                        // Get the latest transcript after waiting
                        // Use a function to get the current state value
                        let finalTranscript: string[] = [];
                        setTranscript(current => {
                          finalTranscript = [...current];
                          console.log('🔴 Final transcript captured:', finalTranscript);
                          console.log('🔴 Final transcript length:', finalTranscript.length);
                          console.log('🔴 Full transcript text:', finalTranscript.join(' '));
                          return current; // Don't change state, just read it
                        });
                        
                        // Wait one more tick to ensure state is updated
                        await new Promise(resolve => setTimeout(resolve, 100));
                        
                        // Re-read transcript one more time to be absolutely sure
                        setTranscript(current => {
                          if (current.length > finalTranscript.length) {
                            finalTranscript = [...current];
                            console.log('🔴 Updated final transcript:', finalTranscript);
                          }
                          return current;
                        });
                        
                        console.log('🔴 Setting isRecording to false');
                        // Stop recording
                        setIsRecording(false);
                        
                        console.log('🔴 Stopping recognition, current ref:', recognitionRef.current);
                        // Stop and abort the recognition to fully stop recording
                        if (recognitionRef.current) {
                          try {
                            console.log('🔴 Calling recognition.stop()');
                            recognitionRef.current.stop();
                            console.log('🔴 Recognition state after stop:', {
                              isRecording: false,
                              recognitionRef: recognitionRef.current ? 'exists' : 'null'
                            });
                            console.log('🔴 Calling recognition.abort()');
                            recognitionRef.current.abort();
                            console.log('🔴 Recognition stopped and aborted');
                          } catch (e) {
                            console.error('🔴 Error stopping recognition:', e);
                            // Ignore errors if already stopped
                          }
                          recognitionRef.current = null;
                          console.log('🔴 Recognition ref cleared');
                        } else {
                          console.log('🔴 No recognition ref found');
                        }
                        
                        // Verify recording is actually off
                        setTimeout(() => {
                          console.log('🔴 Verification - isRecording state:', false);
                          console.log('🔴 Verification - recognitionRef.current:', recognitionRef.current);
                          console.log('🔴 Verification - isSubmitting:', true);
                        }, 100);
                        
                        console.log('🔴 Stopping timer, current interval:', timerIntervalRef.current);
                        // Stop timer and save final time
                        if (timerIntervalRef.current) {
                          clearInterval(timerIntervalRef.current);
                          timerIntervalRef.current = null;
                          console.log('🔴 Timer cleared');
                        } else {
                          console.log('🔴 No timer interval found');
                        }
                        // Save the final time when submitting
                        setFinalTime(timer);
                        
                        console.log('🔴 Sending transcript to API:', finalTranscript);
                        console.log('🔴 Transcript array length:', finalTranscript.length);
                        console.log('🔴 Transcript joined:', finalTranscript.join(' '));
                        
                        try {
                          const response = await fetch('/api/submit', {
                            method: 'POST',
                            headers: {
                              'Content-Type': 'application/json',
                            },
                            body: JSON.stringify({
                              code,
                              transcript: finalTranscript.length > 0 ? finalTranscript : transcript,
                              problemTitle: currentProblem?.title || 'Coding Problem',
                              testResults,
                              language: selectedLanguage,
                            }),
                          });

                          const data = await response.json();
                          
                          if (data.success && data.evaluation) {
                            setSubmissionResult(data.evaluation);
                            setActiveProblemTab('results');
                          } else {
                            alert(data.error || 'Failed to evaluate submission');
                          }
                        } catch (error: any) {
                          console.error('Submission error:', error);
                          alert('Failed to submit. Please try again.');
                        } finally {
                          setIsSubmitting(false);
                        }
                      }}
                      disabled={isSubmitting || !sessionStarted}
                      className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium transition-all hover:opacity-90 active:scale-95 shadow-sm flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                      title="Submit your solution"
                    >
                      {isSubmitting ? (
                        <>
                          <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                          </svg>
                          Evaluating...
                        </>
                      ) : (
                        <>
                          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                          </svg>
                          Submit
                        </>
                      )}
                    </button>
                  </div>
                </div>
                
                {showTestResults && testResults.length > 0 ? (
                  <div className="flex-1 flex flex-col min-h-0 bg-background">
                    {/* Accepted Status and Runtime - Fixed */}
                    <div className="px-4 py-3 border-b border-border flex items-center justify-between flex-shrink-0">
                      {testResults.every(r => r.passed) ? (
                        <>
                          <span className="text-green-600 dark:text-green-400 font-semibold text-lg">Accepted</span>
                          {testResults[0]?.runtime !== undefined && (
                            <span className="text-sm text-card-foreground">
                              Runtime: {testResults[0].runtime} ms
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="text-red-600 dark:text-red-400 font-semibold text-lg">Wrong Answer</span>
                      )}
                    </div>

                    {/* Selected Test Case Details - Single scrollable area with tabs at top */}
                    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
                      {/* Test Case Tabs - Fixed at top of content */}
                      <div className="flex items-center gap-1 px-4 py-2 border-b border-border overflow-x-auto flex-shrink-0">
                        {testResults.map((result, index) => (
                          <button
                            key={index}
                            onClick={() => setSelectedTestIndex(index)}
                            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all flex items-center gap-1.5 whitespace-nowrap ${
                              selectedTestIndex === index
                                ? 'bg-muted/80 border border-border'
                                : 'hover:bg-muted/40'
                            }`}
                          >
                            {result.passed ? (
                              <svg className="h-4 w-4 text-green-600 dark:text-green-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                              </svg>
                            ) : (
                              <svg className="h-4 w-4 text-red-600 dark:text-red-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                              </svg>
                            )}
                            <span className="text-card-foreground">Case {index + 1}</span>
                          </button>
                        ))}
                      </div>

                      {/* Content area - scrollable */}
                      <div className="flex-1 overflow-y-auto p-4 min-h-0">
                        {testResults[selectedTestIndex] && (
                          <div className="space-y-3">
                            {/* Input */}
                            <div>
                              <p className="text-xs font-medium text-muted-foreground mb-1">Input</p>
                              <div className="font-mono text-sm bg-muted/50 p-2 rounded">
                                {Object.entries(testResults[selectedTestIndex].testCase.inputs).map(([key, value]) => (
                                  <div key={key}>
                                    <span className="text-muted-foreground">{key}</span>
                                    <span className="text-muted-foreground"> = </span>
                                    <span className="text-card-foreground">{value}</span>
                                  </div>
                                ))}
                              </div>
                            </div>

                            {/* Output Comparison - Always show Expected and Your Output */}
                            <div className="space-y-2">
                              <div>
                                <p className="text-xs font-medium text-muted-foreground mb-1">Expected</p>
                                <div className="font-mono text-sm bg-muted/50 p-2 rounded text-green-600 dark:text-green-400">
                                  {testResults[selectedTestIndex].testCase.expectedOutput || 'N/A'}
                                </div>
                              </div>
                              <div>
                                <p className="text-xs font-medium text-muted-foreground mb-1">Your Output</p>
                                <div className={`font-mono text-sm bg-muted/50 p-2 rounded ${
                                  testResults[selectedTestIndex].passed 
                                    ? 'text-green-600 dark:text-green-400' 
                                    : 'text-red-600 dark:text-red-400'
                                }`}>
                                  {testResults[selectedTestIndex].actualOutput || 'No output'}
                                </div>
                              </div>
                              {testResults[selectedTestIndex].error && (
                                <div>
                                  <p className="text-xs font-medium text-muted-foreground mb-1">Error</p>
                                  <div className="font-mono text-sm bg-red-500/10 p-2 rounded text-red-600 dark:text-red-400">
                                    {testResults[selectedTestIndex].error}
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex-1 overflow-y-auto bg-background p-4">
                    <p className="text-muted-foreground italic text-sm">
                      No test results yet. Click "Run Code" to test your solution.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>


      <ThemeToggle />
    </div>
  );
}
