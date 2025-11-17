'use client';

import { useState, useRef, useEffect } from 'react';
import dynamic from 'next/dynamic';
import ThemeToggle from '@/components/ThemeToggle';
import AuthModal from '@/components/AuthModal';
import { supabase } from '@/lib/supabase';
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
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [loginEmail, setLoginEmail] = useState<string>('');
  const [user, setUser] = useState<any>(null);
  const [userProfile, setUserProfile] = useState<{ username?: string; email?: string } | null>(null);
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const profileDropdownRef = useRef<HTMLDivElement>(null);
  const [userStats, setUserStats] = useState<{
    totalInterviews: number;
    averageScore: number;
    problemsSolved: number;
    bestStreak: number;
    currentStreak: number;
    scoreTrend: number[];
    difficultyDistribution: { Easy: number; Medium: number; Hard: number };
    thisWeekInterviews: number;
    thisMonthProblems: number;
  } | null>(null);
  const [loadingStats, setLoadingStats] = useState(false);
  const [isAudioDetected, setIsAudioDetected] = useState(false);
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const audioStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioCheckIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const lastResultIndexRef = useRef<number>(0); // Track which results we've already processed
  const isRecordingRef = useRef<boolean>(false); // Track current recording state for onend handler
  const sessionStartedRef = useRef<boolean>(false); // Track current session state for onend handler
  const isSubmittingRef = useRef<boolean>(false); // Track current submitting state for onend handler

  // Check authentication state
  useEffect(() => {
    // Get initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        setUser(session.user);
        setUserProfile({
          username: session.user.user_metadata?.username || session.user.email?.split('@')[0],
          email: session.user.email,
        });
      }
    });

    // Listen for auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        setUser(session.user);
        setUserProfile({
          username: session.user.user_metadata?.username || session.user.email?.split('@')[0],
          email: session.user.email,
        });
      } else {
        setUser(null);
        setUserProfile(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  // Fetch user stats
  useEffect(() => {
    const fetchUserStats = async () => {
      if (!user) {
        setUserStats(null);
        return;
      }

      setLoadingStats(true);
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) {
          setUserStats(null);
          setLoadingStats(false);
          return;
        }

        const response = await fetch('/api/user/stats', {
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
          },
        });

        if (response.ok) {
          const stats = await response.json();
          setUserStats(stats);
        } else {
          console.error('Failed to fetch user stats');
          setUserStats(null);
        }
      } catch (error) {
        console.error('Error fetching user stats:', error);
        setUserStats(null);
      } finally {
        setLoadingStats(false);
      }
    };

    fetchUserStats();
  }, [user]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (profileDropdownRef.current && !profileDropdownRef.current.contains(event.target as Node)) {
        setShowProfileDropdown(false);
      }
    };

    if (showProfileDropdown) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showProfileDropdown]);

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
          // The event.results contains ALL results so far, not just new ones
          // We need to only process the NEW results that we haven't seen yet
          const results = event.results;
          const currentIndex = lastResultIndexRef.current;
          
          console.log('🎤 onresult fired - Total results:', results.length, 'Last processed index:', currentIndex);
          
          // Process only new results (from currentIndex to the end)
          const newTranscripts: string[] = [];
          for (let i = currentIndex; i < results.length; i++) {
            const result = results[i];
            const transcript = result[0].transcript;
            const isFinal = result.isFinal;
            
            console.log(`🎤 Result ${i}: isFinal=${isFinal}, transcript="${transcript}"`);
            
            // Only process final results (not interim)
            if (isFinal) {
              if (transcript.trim()) {
                newTranscripts.push(transcript);
                console.log(`🎤 ✅ Added final transcript chunk: "${transcript}"`);
              } else {
                console.log(`🎤 ⚠️ Skipped empty transcript at index ${i}`);
              }
            } else {
              console.log(`🎤 ⏳ Interim result (not final yet): "${transcript}"`);
            }
          }
          
          // Update the last processed index
          lastResultIndexRef.current = results.length;
          
          if (newTranscripts.length > 0) {
            console.log('🎤 📝 Processing', newTranscripts.length, 'new transcript chunk(s):', newTranscripts);
            setTranscript(prev => {
              const updated = [...prev, ...newTranscripts];
              const fullText = updated.join(' ');
              console.log('🎤 ✅ Updated transcript array (length):', updated.length);
              console.log('🎤 ✅ Total transcript length (chars):', fullText.length);
              console.log('🎤 ✅ Full transcript so far:', fullText);
              return updated;
            });
          } else {
            console.log('🎤 ℹ️ No new final transcripts to add (might be interim results or empty)');
          }
        };

        recognition.onerror = (event: any) => {
          console.error('🎤 ❌ Speech recognition error:', event.error);
          console.error('🎤 ❌ Error details:', event);
          
          // Handle specific errors
          if (event.error === 'no-speech') {
            console.log('🎤 ℹ️ No speech detected (this is normal during silence)');
            return;
          } else if (event.error === 'not-allowed') {
            console.error('🎤 ❌ Microphone permission denied! Please allow microphone access.');
            alert('Microphone permission denied. Please allow microphone access in your browser settings.');
          } else if (event.error === 'aborted') {
            console.log('🎤 ℹ️ Recognition was aborted (this is normal when stopping)');
          } else if (event.error === 'network') {
            console.error('🎤 ❌ Network error - speech recognition service unavailable');
          } else {
            console.error('🎤 ❌ Unknown speech recognition error:', event.error);
          }
        };

        recognition.onstart = () => {
          console.log('🎤 ✅ Recognition started successfully!');
          console.log('🎤 ✅ Microphone should now be active');
        };

        recognition.onend = () => {
          // Use refs to get current state values (not closure values)
          const currentIsRecording = isRecordingRef.current;
          const currentSessionStarted = sessionStartedRef.current;
          const currentIsSubmitting = isSubmittingRef.current;
          
          console.log('🎤 ⚠️ Recognition onend fired');
          console.log('🎤 ⚠️ onend state:', { 
            isRecording: currentIsRecording, 
            sessionStarted: currentSessionStarted, 
            isSubmitting: currentIsSubmitting, 
            currentRef: recognitionRef.current === recognition,
            transcriptLength: transcript.length
          });
          
          // Only restart if we're still recording AND session is still active AND not submitting
          if (currentIsRecording && currentSessionStarted && recognitionRef.current === recognition && !currentIsSubmitting) {
            console.log('🎤 🔄 Auto-restarting recognition (normal behavior for continuous mode)');
            try {
              // Small delay before restarting to avoid immediate restart loops
              setTimeout(() => {
                // Check state again in the timeout using refs
                if (isRecordingRef.current && sessionStartedRef.current && recognitionRef.current === recognition && !isSubmittingRef.current) {
                  recognition.start();
                  console.log('🎤 ✅ Recognition restarted');
                } else {
                  console.log('🎤 ⚠️ State changed, not restarting:', {
                    isRecording: isRecordingRef.current,
                    sessionStarted: sessionStartedRef.current,
                    isSubmitting: isSubmittingRef.current
                  });
                }
              }, 100);
            } catch (e) {
              console.error('🎤 ❌ Error restarting recognition:', e);
              // Already started or stopped, ignore
            }
          } else {
            console.log('🎤 ℹ️ Not restarting recognition:', {
              reason: !currentIsRecording ? 'isRecording is false' :
                      !currentSessionStarted ? 'session not started' :
                      recognitionRef.current !== recognition ? 'ref mismatch' :
                      currentIsSubmitting ? 'isSubmitting is true' : 'unknown'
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
          console.log('🎤 Starting recognition (effect) - session started, isRecording:', isRecording);
          try {
            recognitionRef.current.start();
            setIsRecording(true);
            isRecordingRef.current = true; // Update ref
            console.log('🎤 ✅ Called recognition.start() and set isRecording to true');
          } catch (e: any) {
            console.error('🎤 ❌ Failed to start recording:', e);
            console.error('🎤 ❌ Error message:', e.message);
            console.error('🎤 ❌ Error name:', e.name);
            // If start fails, reset isRecording
            setIsRecording(false);
            isRecordingRef.current = false; // Update ref
          }
        } else if (isRecording && sessionStarted) {
          // Keep recording running
          console.log('🎤 ℹ️ Recognition already running (isRecording:', isRecording, ')');
        } else if (!isRecording && sessionStarted) {
          // Stop if we're not recording but session is active (shouldn't happen normally)
          console.log('🎤 ⚠️ Stopping recognition in effect - isRecording is false');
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

  // Audio activity detection - monitor microphone input levels
  useEffect(() => {
    if (!isRecording || !sessionStarted || isSubmitting || submissionResult) {
      // Clean up audio monitoring
      if (audioCheckIntervalRef.current) {
        clearInterval(audioCheckIntervalRef.current);
        audioCheckIntervalRef.current = null;
      }
      if (audioStreamRef.current) {
        audioStreamRef.current.getTracks().forEach(track => track.stop());
        audioStreamRef.current = null;
      }
      if (audioContextRef.current) {
        audioContextRef.current.close().catch(console.error);
        audioContextRef.current = null;
      }
      analyserRef.current = null;
      setIsAudioDetected(false);
      return;
    }

    // Set up audio monitoring
    const setupAudioMonitoring = async () => {
      try {
        // Get microphone stream
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        audioStreamRef.current = stream;

        // Create audio context and analyser
        const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
        audioContextRef.current = audioContext;
        
        const analyser = audioContext.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.8;
        analyserRef.current = analyser;

        // Connect microphone to analyser
        const source = audioContext.createMediaStreamSource(stream);
        source.connect(analyser);

        // Check audio levels periodically
        const dataArray = new Uint8Array(analyser.fftSize);
        
        const checkAudioLevel = () => {
          if (!analyserRef.current || !isRecording) {
            return;
          }

          // Use time domain data for more accurate voice detection
          analyserRef.current.getByteTimeDomainData(dataArray);
          
          // Calculate RMS (Root Mean Square) for volume detection
          let sum = 0;
          for (let i = 0; i < dataArray.length; i++) {
            const normalized = (dataArray[i] - 128) / 128; // Normalize to -1 to 1
            sum += normalized * normalized;
          }
          const rms = Math.sqrt(sum / dataArray.length);
          
          // Threshold: consider audio detected if RMS is above 0.01 (adjust as needed)
          // This is a low threshold to detect even quiet speech
          const threshold = 0.01;
          setIsAudioDetected(rms > threshold);
        };

        // Check audio every 100ms
        audioCheckIntervalRef.current = setInterval(checkAudioLevel, 100);
      } catch (error) {
        console.error('Error setting up audio monitoring:', error);
        setIsAudioDetected(false);
      }
    };

    setupAudioMonitoring();

    return () => {
      // Cleanup
      if (audioCheckIntervalRef.current) {
        clearInterval(audioCheckIntervalRef.current);
        audioCheckIntervalRef.current = null;
      }
      if (audioStreamRef.current) {
        audioStreamRef.current.getTracks().forEach(track => track.stop());
        audioStreamRef.current = null;
      }
      if (audioContextRef.current) {
        audioContextRef.current.close().catch(console.error);
        audioContextRef.current = null;
      }
      analyserRef.current = null;
      setIsAudioDetected(false);
    };
  }, [isRecording, sessionStarted, isSubmitting, submissionResult]);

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
    sessionStartedRef.current = true; // Update ref
    
    // Reset submission state
    setIsSubmitting(false);
    isSubmittingRef.current = false; // Update ref
    setSubmissionResult(null);
    setShowSubmissionResult(false);
    setActiveProblemTab('problem');
    setFinalTime(null);
    
    // Reset transcript tracking
    setTranscript([]);
    lastResultIndexRef.current = 0;
    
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
    isRecordingRef.current = false; // Update ref
    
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
    sessionStartedRef.current = false; // Update ref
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
      <div className="min-h-screen bg-background text-foreground">
        {/* Top Navigation Bar */}
        <nav className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-50">
          <div className="w-full px-6 py-4">
            <div className="flex items-center justify-between">
              <h1 className="text-2xl font-bold tracking-tight">Codey</h1>
              {user && userProfile ? (
                <div className="relative" ref={profileDropdownRef}>
                  <button
                    onClick={() => setShowProfileDropdown(!showProfileDropdown)}
                    className="flex items-center gap-2 hover:opacity-80 transition-opacity"
                  >
                    <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-primary font-semibold text-sm">
                      {userProfile.username?.charAt(0).toUpperCase() || userProfile.email?.charAt(0).toUpperCase() || 'U'}
                    </div>
                    <span className="text-sm font-medium hidden sm:block">
                      {userProfile.username || userProfile.email?.split('@')[0] || 'User'}
                    </span>
                    <svg 
                      className={`h-4 w-4 text-muted-foreground transition-transform ${showProfileDropdown ? 'rotate-180' : ''}`}
                      fill="none" 
                      stroke="currentColor" 
                      viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>
                  
                  {showProfileDropdown && (
                    <div className="absolute right-0 mt-2 w-48 bg-card border border-border rounded-lg shadow-lg z-50 overflow-hidden">
                      <div className="px-4 py-3 border-b border-border">
                        <p className="text-sm font-medium text-foreground">
                          {userProfile.username || userProfile.email?.split('@')[0] || 'User'}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          {userProfile.email}
                        </p>
                      </div>
                      <button
                        onClick={async () => {
                          await supabase.auth.signOut();
                          setUser(null);
                          setUserProfile(null);
                          setShowProfileDropdown(false);
                        }}
                        className="w-full px-4 py-2 text-sm text-left text-muted-foreground hover:bg-muted transition-colors flex items-center gap-2"
                      >
                        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                        </svg>
                        Logout
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <button 
                    onClick={() => {
                      setAuthMode('login');
                      setAuthModalOpen(true);
                    }}
                    className="px-4 py-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
                  >
                    Login
                  </button>
                  <button 
                    onClick={() => {
                      setAuthMode('signup');
                      setAuthModalOpen(true);
                    }}
                    className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium transition-all hover:opacity-90 active:scale-95"
                  >
                    Sign Up
                  </button>
                </div>
              )}
            </div>
          </div>
        </nav>

        {/* Hero Section with Bento Dashboard */}
        <div className="max-w-7xl mx-auto px-6 py-12">
          <div className="mb-8 text-center">
            <h2 className="text-4xl font-bold mb-3 tracking-tight">
              {(() => {
                const hour = new Date().getHours();
                let greeting = 'Good morning';
                if (hour >= 12 && hour < 17) {
                  greeting = 'Good afternoon';
                } else if (hour >= 17) {
                  greeting = 'Good evening';
                }
                const username = userProfile?.username || userProfile?.email?.split('@')[0] || 'there';
                return `${greeting}, ${username}`;
              })()}
            </h2>
          </div>

          {/* Bento Grid Dashboard */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            {/* KPI Card 1: Total Interviews */}
            <div className="bg-card border border-border rounded-lg p-6">
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm text-muted-foreground">Total Interviews</p>
                <svg className="h-5 w-5 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <p className="text-3xl font-bold">{loadingStats ? '...' : (userStats?.totalInterviews || 0)}</p>
              <p className="text-xs text-muted-foreground mt-1">
                {loadingStats ? '...' : `+${userStats?.thisWeekInterviews || 0} this week`}
              </p>
            </div>

            {/* KPI Card 2: Average Score */}
            <div className="bg-card border border-border rounded-lg p-6">
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm text-muted-foreground">Average Score</p>
                <svg className="h-5 w-5 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              </div>
              <p className="text-3xl font-bold">{loadingStats ? '...' : `${userStats?.averageScore || 0}%`}</p>
              <p className="text-xs text-muted-foreground mt-1">
                {loadingStats ? '...' : userStats && userStats.totalInterviews > 1 
                  ? `Based on ${userStats.totalInterviews} sessions` 
                  : 'Start practicing to see your score'}
              </p>
            </div>

            {/* KPI Card 3: Problems Solved */}
            <div className="bg-card border border-border rounded-lg p-6">
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm text-muted-foreground">Problems Solved</p>
                <svg className="h-5 w-5 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <p className="text-3xl font-bold">{loadingStats ? '...' : (userStats?.problemsSolved || 0)}</p>
              <p className="text-xs text-muted-foreground mt-1">
                {loadingStats ? '...' : `${userStats?.thisMonthProblems || 0} this month`}
              </p>
            </div>

            {/* KPI Card 4: Best Streak */}
            <div className="bg-card border border-border rounded-lg p-6">
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm text-muted-foreground">Best Streak</p>
                <svg className="h-5 w-5 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
              </div>
              <p className="text-3xl font-bold">{loadingStats ? '...' : `${userStats?.bestStreak || 0} days`}</p>
              <p className="text-xs text-muted-foreground mt-1">
                {loadingStats ? '...' : `Current: ${userStats?.currentStreak || 0} days`}
              </p>
            </div>
          </div>

          {/* Bento Grid - Charts Section */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
            {/* Score Trend Chart */}
            <div className="lg:col-span-2 bg-card border border-border rounded-lg p-6 flex flex-col min-h-[400px]">
              <h3 className="text-lg font-semibold mb-4">Score Trend</h3>
              <div className="flex-1 min-h-0 w-full relative">
                {(() => {
                  // Use real data from userStats or fallback to empty array
                  const scores: number[] = userStats?.scoreTrend && userStats.scoreTrend.length > 0
                    ? userStats.scoreTrend
                    : [];
                  
                  // If no data, show placeholder
                  if (scores.length === 0) {
                    return (
                      <div className="h-full flex items-center justify-center text-muted-foreground text-sm">
                        No data yet. Start practicing to see your progress!
                      </div>
                    );
                  }
                  
                  // Smooth curve interpolation function (Cardinal spline with tension)
                  const createSmoothPath = (points: { x: number; y: number }[]): string => {
                    if (points.length < 2) return '';
                    if (points.length === 2) {
                      return `M ${points[0].x},${points[0].y} L ${points[1].x},${points[1].y}`;
                    }
                    
                    const tension = 0.5; // Controls curve smoothness (0 = straight, 1 = very curved)
                    let path = `M ${points[0].x},${points[0].y}`;
                    
                    for (let i = 0; i < points.length - 1; i++) {
                      const p0 = i > 0 ? points[i - 1] : points[i];
                      const p1 = points[i];
                      const p2 = points[i + 1];
                      const p3 = i < points.length - 2 ? points[i + 2] : p2;
                      
                      // Calculate control points for smooth cardinal spline
                      const cp1x = p1.x + (p2.x - p0.x) * tension;
                      const cp1y = p1.y + (p2.y - p0.y) * tension;
                      const cp2x = p2.x - (p3.x - p1.x) * tension;
                      const cp2y = p2.y - (p3.y - p1.y) * tension;
                      
                      path += ` C ${cp1x},${cp1y} ${cp2x},${cp2y} ${p2.x},${p2.y}`;
                    }
                    
                    return path;
                  };
                  
                  return (
                    <svg viewBox="0 0 450 250" preserveAspectRatio="none" className="w-full h-full">
                      <defs>
                        <linearGradient id="scoreGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                          <stop offset="0%" stopColor="oklch(0.6167 0.1367 135.6120)" stopOpacity="0.3" />
                          <stop offset="100%" stopColor="oklch(0.6167 0.1367 135.6120)" stopOpacity="0" />
                        </linearGradient>
                      </defs>
                      
                      {(() => {
                        const width = 450;
                        const height = 250;
                        const paddingLeft = 50;
                        const paddingRight = 30;
                        const paddingTop = 20;
                        const paddingBottom = 40;
                        const chartWidth = width - paddingLeft - paddingRight;
                        const chartHeight = height - paddingTop - paddingBottom;
                        const maxScore = 100;
                        const minScore = 0;
                        
                        const dataPoints = scores.map((score, index) => {
                          const x = paddingLeft + (index / Math.max(1, scores.length - 1)) * chartWidth;
                          const y = paddingTop + chartHeight - ((score - minScore) / (maxScore - minScore)) * chartHeight;
                          return { x, y, score };
                        });
                        
                        const smoothPath = createSmoothPath(dataPoints);
                        const areaPath = smoothPath + ` L ${paddingLeft + chartWidth},${paddingTop + chartHeight} L ${paddingLeft},${paddingTop + chartHeight} Z`;
                        
                        return (
                          <>
                            {/* Grid lines for Y-axis */}
                            {[0, 25, 50, 75, 100].map((value) => {
                              const y = paddingTop + chartHeight - ((value - minScore) / (maxScore - minScore)) * chartHeight;
                              return (
                                <g key={value}>
                                  <line
                                    x1={paddingLeft}
                                    y1={y}
                                    x2={paddingLeft + chartWidth}
                                    y2={y}
                                    stroke="oklch(var(--muted))"
                                    strokeWidth="1"
                                    strokeDasharray="2,2"
                                    opacity="0.3"
                                  />
                                </g>
                              );
                            })}
                            
                            {/* Area fill */}
                            <path
                              d={areaPath}
                              fill="url(#scoreGradient)"
                            />
                            
                            {/* Smooth curved line */}
                            <path
                              d={smoothPath}
                              fill="none"
                              stroke="oklch(0.6167 0.1367 135.6120)"
                              strokeWidth="3"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                            
                            {/* Data points */}
                            {dataPoints.map((point, index) => (
                              <circle
                                key={index}
                                cx={point.x}
                                cy={point.y}
                                r="4"
                                fill="oklch(0.6167 0.1367 135.6120)"
                                stroke="oklch(var(--background))"
                                strokeWidth="2"
                              />
                            ))}
                            
                            {/* Y-axis labels */}
                            {[0, 25, 50, 75, 100].map((value) => {
                              const y = paddingTop + chartHeight - ((value - minScore) / (maxScore - minScore)) * chartHeight;
                              return (
                                <text
                                  key={value}
                                  x={paddingLeft - 10}
                                  y={y + 4}
                                  textAnchor="end"
                                  fontSize="11"
                                  fill="currentColor"
                                  className="font-medium text-foreground"
                                >
                                  {value}%
                                </text>
                              );
                            })}
                            
                            {/* X-axis labels */}
                            {dataPoints.map((point, index) => (
                              <text
                                key={index}
                                x={point.x}
                                y={height - paddingBottom + 20}
                                textAnchor="middle"
                                fontSize="11"
                                fill="currentColor"
                                className="font-medium text-foreground"
                              >
                                {index + 1}
                              </text>
                            ))}
                            
                            {/* Y-axis label */}
                            <text
                              x={15}
                              y={height / 2}
                              textAnchor="middle"
                              fontSize="11"
                              fill="currentColor"
                              transform={`rotate(-90, 15, ${height / 2})`}
                              className="font-medium text-foreground"
                            >
                              Score
                            </text>
                            
                            {/* X-axis label */}
                            <text
                              x={paddingLeft + chartWidth / 2}
                              y={height - 5}
                              textAnchor="middle"
                              fontSize="11"
                              fill="currentColor"
                              className="font-medium text-foreground"
                            >
                              Last Interview
                            </text>
                          </>
                        );
                      })()}
                    </svg>
                  );
                })()}
              </div>
            </div>

            {/* Difficulty Distribution */}
            <div className="bg-card border border-border rounded-lg p-6">
              <h3 className="text-lg font-semibold mb-4">By Difficulty</h3>
              {loadingStats ? (
                <div className="space-y-4">
                  <div className="animate-pulse">
                    <div className="h-2 bg-muted rounded w-full"></div>
                  </div>
                  <div className="animate-pulse">
                    <div className="h-2 bg-muted rounded w-full"></div>
                  </div>
                  <div className="animate-pulse">
                    <div className="h-2 bg-muted rounded w-full"></div>
                  </div>
                </div>
              ) : userStats?.difficultyDistribution ? (
                <div className="space-y-4">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm text-muted-foreground">Easy</span>
                      <span className="text-sm font-medium">{userStats.difficultyDistribution.Easy}%</span>
                    </div>
                    <div className="w-full bg-muted rounded-full h-2">
                      <div 
                        className="bg-green-500 h-2 rounded-full transition-all" 
                        style={{ width: `${userStats.difficultyDistribution.Easy}%` }}
                      ></div>
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm text-muted-foreground">Medium</span>
                      <span className="text-sm font-medium">{userStats.difficultyDistribution.Medium}%</span>
                    </div>
                    <div className="w-full bg-muted rounded-full h-2">
                      <div 
                        className="bg-yellow-500 h-2 rounded-full transition-all" 
                        style={{ width: `${userStats.difficultyDistribution.Medium}%` }}
                      ></div>
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm text-muted-foreground">Hard</span>
                      <span className="text-sm font-medium">{userStats.difficultyDistribution.Hard}%</span>
                    </div>
                    <div className="w-full bg-muted rounded-full h-2">
                      <div 
                        className="bg-red-500 h-2 rounded-full transition-all" 
                        style={{ width: `${userStats.difficultyDistribution.Hard}%` }}
                      ></div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-sm text-muted-foreground text-center py-4">
                  No data yet
                </div>
              )}
            </div>
          </div>

          {/* Quick Start Section */}
          <div className="bg-card border border-border rounded-lg p-8">
            <div className="flex flex-col md:flex-row items-center justify-between gap-6">
              <div className="flex-1">
                <h2 className="text-2xl font-semibold mb-2">Ready to Practice?</h2>
                <p className="text-muted-foreground mb-4">
                  Start a live coding interview session. Your speech will be recorded and evaluated along with your code.
                </p>
                <div className="flex flex-wrap gap-2 text-sm text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <svg className="h-4 w-4 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    AI-Powered Feedback
                  </span>
                  <span className="flex items-center gap-1">
                    <svg className="h-4 w-4 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    Real LeetCode Problems
                  </span>
                  <span className="flex items-center gap-1">
                    <svg className="h-4 w-4 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    Speech Evaluation
                  </span>
        </div>
              </div>
              <button
                onClick={startSession}
                className="px-8 py-4 bg-primary text-primary-foreground rounded-lg font-medium text-lg transition-all hover:opacity-90 active:scale-95 shadow-sm flex items-center gap-3 whitespace-nowrap"
              >
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                </svg>
                Start Interview
              </button>
            </div>
          </div>
        </div>
        <div className="fixed bottom-6 right-6 z-50">
          <ThemeToggle />
        </div>
        <AuthModal
          isOpen={authModalOpen}
          onClose={() => {
            setAuthModalOpen(false);
            setLoginEmail('');
          }}
          mode={authMode}
          onSwitchMode={() => setAuthMode(authMode === 'login' ? 'signup' : 'login')}
          onSwitchToLogin={(email) => {
            setAuthMode('login');
            if (email) setLoginEmail(email);
          }}
          initialEmail={loginEmail}
        />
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
                    {isAudioDetected && (
                      <div className="absolute inset-0 rounded-full bg-primary/20 animate-ping"></div>
                    )}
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
                        
                        // Prevent double submission
                        if (isSubmitting || submissionResult) {
                          console.log('🔴 ⚠️ Submission already in progress or completed. Ignoring click.');
                          return;
                        }
                        
                        if (!sessionStarted) {
                          alert('Please start a session first');
                          return;
                        }
                        
                        console.log('🔴 Setting isSubmitting to true');
                        // Set submitting first to prevent auto-restart
                        setIsSubmitting(true);
                        isSubmittingRef.current = true; // Update ref
                        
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
                        isRecordingRef.current = false; // Update ref
                        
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
                        
                        const transcriptToSend = finalTranscript.length > 0 ? finalTranscript : transcript;
                        const transcriptText = transcriptToSend.join(' ');
                        
                        console.log('🔴 Sending transcript to API');
                        console.log('🔴 Transcript array length:', transcriptToSend.length);
                        console.log('🔴 Transcript text length (chars):', transcriptText.length);
                        console.log('🔴 Transcript preview (first 200 chars):', transcriptText.substring(0, 200));
                        console.log('🔴 Transcript preview (last 200 chars):', transcriptText.substring(Math.max(0, transcriptText.length - 200)));
                        
                        // Check if transcript is suspiciously short
                        if (transcriptText.length < 50 && timer > 60) {
                          console.warn('⚠️ WARNING: Transcript seems too short for a long session!');
                          console.warn('⚠️ Timer was:', timer, 'seconds');
                          console.warn('⚠️ Full transcript array:', transcriptToSend);
                        }
                        
                        try {
                          const requestBody = {
                            code,
                            transcript: transcriptToSend,
                            problemTitle: currentProblem?.title || 'Coding Problem',
                            testResults,
                            language: selectedLanguage,
                          };
                          
                          const requestBodySize = JSON.stringify(requestBody).length;
                          console.log('🔴 Request body size (chars):', requestBodySize);
                          if (requestBodySize > 1000000) {
                            console.warn('⚠️ WARNING: Request body is very large (>1MB)');
                          }
                          
                          const response = await fetch('/api/submit', {
                            method: 'POST',
                            headers: {
                              'Content-Type': 'application/json',
                            },
                            body: JSON.stringify(requestBody),
                          });

                          const data = await response.json();
                          
                          if (data.success && data.evaluation) {
                            setSubmissionResult(data.evaluation);
                            setActiveProblemTab('results');
                            
                            // Reset isSubmitting after successful submission
                            // The button will remain disabled because submissionResult exists
                            setIsSubmitting(false);
                            isSubmittingRef.current = false; // Update ref
                            
                            // Save session to database
                            if (user && currentProblem) {
                              try {
                                const { data: { session } } = await supabase.auth.getSession();
                                if (session) {
                                  await fetch('/api/user/session', {
                                    method: 'POST',
                                    headers: {
                                      'Content-Type': 'application/json',
                                      'Authorization': `Bearer ${session.access_token}`,
                                    },
                                    body: JSON.stringify({
                                      problemTitle: currentProblem.title,
                                      problemSlug: currentProblem.titleSlug,
                                      difficulty: currentProblem.difficulty,
                                      language: selectedLanguage,
                                      code,
                                      transcript: finalTranscript.length > 0 ? finalTranscript : transcript,
                                      score: data.evaluation.totalScore,
                                      correctnessScore: data.evaluation.breakdown.correctness,
                                      codeQualityScore: data.evaluation.breakdown.codeQuality,
                                      explanationQualityScore: data.evaluation.breakdown.explanationQuality,
                                      alignmentScore: data.evaluation.breakdown.alignment,
                                      testResults,
                                      feedback: data.evaluation.feedback,
                                      durationSeconds: finalTime || timer,
                                    }),
                                  });
                                  
                                  // Refresh stats after saving
                                  const statsResponse = await fetch('/api/user/stats', {
                                    headers: {
                                      'Authorization': `Bearer ${session.access_token}`,
                                    },
                                  });
                                  if (statsResponse.ok) {
                                    const stats = await statsResponse.json();
                                    setUserStats(stats);
                                  }
                                }
                              } catch (error) {
                                console.error('Error saving session:', error);
                                // Don't show error to user, just log it
                              }
                            }
                          } else {
                            alert(data.error || 'Failed to evaluate submission');
                            // Only reset isSubmitting on error, not on success
                            setIsSubmitting(false);
                            isSubmittingRef.current = false; // Update ref
                          }
                        } catch (error: any) {
                          console.error('Submission error:', error);
                          alert('Failed to submit. Please try again.');
                          // Reset isSubmitting on error
                          setIsSubmitting(false);
                          isSubmittingRef.current = false; // Update ref
                        }
                        // Note: We don't reset isSubmitting in finally block anymore
                        // Successful submissions keep isSubmitting=true to prevent double submission
                      }}
                      disabled={isSubmitting || !sessionStarted || !!submissionResult}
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
                
                {isRunningTests ? (
                  <div className="flex-1 flex flex-col min-h-0 bg-background overflow-hidden">
                    {/* Skeleton Loading for Test Cases */}
                    <div className="px-4 py-3 border-b border-border flex items-center justify-between flex-shrink-0">
                      <div className="h-5 w-32 bg-muted rounded animate-pulse"></div>
                      <div className="h-4 w-20 bg-muted rounded animate-pulse"></div>
                    </div>
                    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
                      {/* Skeleton Test Case Tabs - Fixed at top */}
                      <div className="flex items-center gap-1 px-4 py-2 border-b border-border overflow-x-auto flex-shrink-0">
                        {testCases.map((_, index) => (
                          <div
                            key={index}
                            className="px-3 py-1.5 bg-muted rounded-lg animate-pulse flex-shrink-0"
                            style={{ minWidth: '80px' }}
                          ></div>
                        ))}
                      </div>
                      {/* Skeleton Test Case Content - Scrollable */}
                      <div className="flex-1 overflow-y-auto p-4 min-h-0">
                        <div className="space-y-3">
                          <div className="space-y-2">
                            <div className="h-4 w-24 bg-muted rounded animate-pulse"></div>
                            <div className="h-10 w-full bg-muted rounded animate-pulse"></div>
                          </div>
                          <div className="space-y-2">
                            <div className="h-4 w-24 bg-muted rounded animate-pulse"></div>
                            <div className="h-10 w-full bg-muted rounded animate-pulse"></div>
                          </div>
                          <div className="space-y-2">
                            <div className="h-4 w-24 bg-muted rounded animate-pulse"></div>
                            <div className="h-10 w-full bg-muted rounded animate-pulse"></div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : showTestResults && testResults.length > 0 ? (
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
