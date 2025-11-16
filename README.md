# LeetCode Interview Practice App

A web application for practicing coding interviews with AI-powered feedback. Speak while you code, and get scored on both your code quality and explanation clarity.

## Features

- **Code Editor**: Monaco Editor (VS Code editor) with syntax highlighting
- **Speech Recognition**: Uses Chrome's built-in Web Speech API (free, no API keys needed)
- **Real-time Transcription**: Captures everything you say while coding
- **AI Scoring**: Analyzes your code and explanation for comprehensive feedback using Gemini AI

## Getting Started

1. Install dependencies:
```bash
npm install
```

2. Set up the Gemini API key (for AI scoring):
   - Create a `.env.local` file in the root of `leetcode-interview-app`
   - Add your Gemini API key:
   ```
   GEMINI_API_KEY=your_api_key_here
   ```
   - Get a free API key from: https://makersuite.google.com/app/apikey

3. Run the development server:
```bash
npm run dev
```

4. Open [http://localhost:3000](http://localhost:3000) in Chrome

## How It Works

1. Click "Start Recording" to begin your interview session
2. Start coding and explaining your thought process out loud
3. Your speech is automatically transcribed in real-time
4. When finished, click "Stop Recording" and "Submit for Review"
5. Get AI-powered feedback on your performance

## Browser Requirements

- **Chrome/Edge** (recommended) - Full Web Speech API support
- The app uses Chrome's built-in speech recognition, which is:
  - ✅ Completely free
  - ✅ Works offline (after initial setup)
  - ✅ No API keys required
  - ✅ Good accuracy for English

## Tech Stack

- **Next.js 16** - React framework
- **TypeScript** - Type safety
- **Tailwind CSS** - Styling
- **Monaco Editor** - Code editor
- **Web Speech API** - Speech recognition

## Features Implemented

- ✅ LeetCode problem integration
- ✅ AI scoring system
- ✅ Real-time test case execution
- ✅ Speech transcription

## Next Steps

- [ ] Add user authentication
- [ ] Save session history
- [ ] Add progress tracking
