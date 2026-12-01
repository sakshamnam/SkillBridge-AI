const isLocalhost =
  window.location.hostname === 'localhost' ||
  window.location.hostname === '127.0.0.1';

// In production (Vercel), set window.SKILLBRIDGE_API_URL or update this Render URL before deploying.
export const API_BASE_URL =
  window.SKILLBRIDGE_API_URL ||
  (isLocalhost
    ? 'http://localhost:5001/api'
    : 'https://skillbridge-ai-backend-glow.onrender.com/api');

export const POPULAR_CAREER_GOALS = [
  'Full Stack Developer',
  'Data Analyst',
  'AI / ML Engineer',
  'Backend Developer',
  'Frontend Developer',
  'Cloud & DevOps Engineer',
  'Android / Mobile Developer',
  'Cybersecurity Analyst',
];

export const SKILL_SUGGESTIONS = [
  'HTML',
  'CSS',
  'JavaScript',
  'TypeScript',
  'React',
  'Node.js',
  'Express',
  'Python',
  'SQL',
  'MongoDB',
  'PostgreSQL',
  'Git & GitHub',
  'Java',
  'C++',
  'Data Structures',
  'Docker',
  'REST APIs',
  'Power BI',
  'Pandas',
  'Machine Learning',
];

export const MENTOR_STARTERS = {
  English: [
    'Review my current skill gaps and tell me what to learn first this week.',
    'Give me 5 realistic interview questions based on my target career goal.',
    'Explain REST API authentication with JWT simply for an interview.',
    'How should I structure my portfolio projects for Indian product startups?',
  ],
  Hindi: [
    'मेरे skill gaps को देखकर बताओ कि मुझे इस हफ्ते सबसे पहले क्या सीखना चाहिए?',
    'मेरे target career goal के हिसाब से 5 important interview questions पूछो।',
    'Backend API और JWT authentication को आसान भाषा में समझाओ।',
    'Internship या fresher job के लिए मुझे कौन-सा project बनाना चाहिए?',
  ],
};
