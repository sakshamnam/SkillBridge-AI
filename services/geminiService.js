import { GoogleGenAI, Type } from '@google/genai';
import { env } from '../config/env.js';
import { AppError } from '../middleware/errorMiddleware.js';

const getClient = () => {
  if (!env.geminiApiKey || env.geminiApiKey === 'your_google_gemini_api_key_here') {
    throw new AppError(
      'GEMINI_API_KEY is not configured in backend .env. Add a valid Google Gemini API key to enable AI analysis, roadmaps, projects, and mentoring.',
      503,
      'GEMINI_KEY_MISSING'
    );
  }
  return new GoogleGenAI({ apiKey: env.geminiApiKey });
};

const safeJsonParse = (rawText) => {
  if (!rawText || typeof rawText !== 'string') {
    throw new Error('Empty response received from Gemini API.');
  }
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
  return JSON.parse(cleaned);
};

const FALLBACK_FLASH_MODELS = [
  'gemini-3.8-flash',
  'gemini-3.6-flash',
  'gemini-3.5-flash',
  'gemini-3.7-flash',
  'gemini-3-flash-preview',
  'gemini-3.5-flash-lite',
];

const MODEL_ATTEMPT_TIMEOUT_MS = 35000;

const isTransientOrMissingModelError = (error) => {
  const status = error?.status || error?.code;
  const msg = error?.message || String(error);
  return (
    status === 503 ||
    status === 404 ||
    status === 20 ||
    error?.name === 'AbortError' ||
    /UNAVAILABLE|high demand|overloaded|NOT_FOUND|no longer available|aborted/i.test(msg)
  );
};

const generateWithResilience = async (ai, { contents, config }) => {
  const candidates = [
    env.geminiModel,
    ...FALLBACK_FLASH_MODELS.filter((m) => m !== env.geminiModel),
  ].filter(Boolean);

  let lastError = null;

  for (const model of candidates) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), MODEL_ATTEMPT_TIMEOUT_MS);

    try {
      const response = await ai.models.generateContent({
        model,
        contents,
        config: {
          ...config,
          abortSignal: controller.signal,
        },
      });
      clearTimeout(timer);
      return { response, modelUsed: model };
    } catch (error) {
      clearTimeout(timer);
      lastError = error;
      if (!isTransientOrMissingModelError(error)) {
        throw error;
      }
    }
  }

  throw lastError;
};

const handleGeminiError = (error) => {
  if (error instanceof AppError) {
    throw error;
  }

  const rawMessage = error?.message || String(error);
  const status = error?.status || error?.code;

  if (
    status === 429 ||
    /quota|rate.?limit|resource_exhausted|429/i.test(rawMessage)
  ) {
    throw new AppError(
      'Gemini API quota or rate limit exceeded. Please wait a moment or check your Google AI Studio billing/quota limits.',
      429,
      'GEMINI_QUOTA_EXCEEDED'
    );
  }

  if (
    status === 401 ||
    status === 403 ||
    /api.?key.?invalid|permission_denied|unauthorized/i.test(rawMessage)
  ) {
    throw new AppError(
      'Gemini API authentication failed. Verify that GEMINI_API_KEY in backend .env is valid and active.',
      502,
      'GEMINI_AUTH_ERROR'
    );
  }

  if (status === 503 || /UNAVAILABLE|high demand|overloaded/i.test(rawMessage)) {
    throw new AppError(
      'Gemini AI service is temporarily experiencing high demand. Please try again in a few moments.',
      503,
      'GEMINI_UNAVAILABLE'
    );
  }

  if (/not found|model/i.test(rawMessage) && status === 404) {
    throw new AppError(
      `Configured Gemini model "${env.geminiModel}" was not found. Check GEMINI_MODEL in backend .env.`,
      502,
      'GEMINI_MODEL_ERROR'
    );
  }

  throw new AppError(
    `Gemini AI request failed: ${rawMessage}`,
    502,
    'GEMINI_API_ERROR'
  );
};

const clampScore = (val) => {
  const num = Number(val);
  if (Number.isNaN(num)) return 0;
  return Math.max(0, Math.min(100, Math.round(num)));
};

const skillAnalysisSchema = {
  type: Type.OBJECT,
  properties: {
    matchPercentage: {
      type: Type.INTEGER,
      description: 'Overall career readiness match score from 0 to 100.',
    },
    scoreBreakdown: {
      type: Type.OBJECT,
      properties: {
        coreSkillsScore: { type: Type.INTEGER },
        toolsAndEcosystemScore: { type: Type.INTEGER },
        experienceAlignmentScore: { type: Type.INTEGER },
        formulaSummary: { type: Type.STRING },
      },
      required: [
        'coreSkillsScore',
        'toolsAndEcosystemScore',
        'experienceAlignmentScore',
        'formulaSummary',
      ],
    },
    scoringExplanation: {
      type: Type.STRING,
      description:
        'Transparent explanation of why the student received this match percentage based on matched vs required skills.',
    },
    matchedSkills: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    missingSkills: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          priority: { type: Type.STRING, enum: ['High', 'Medium', 'Low'] },
          category: { type: Type.STRING },
          reason: { type: Type.STRING },
        },
        required: ['name', 'priority', 'category', 'reason'],
      },
    },
    skillsToImprove: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          currentLevel: { type: Type.STRING },
          targetLevel: { type: Type.STRING },
          priority: { type: Type.STRING, enum: ['High', 'Medium', 'Low'] },
          guidance: { type: Type.STRING },
        },
        required: ['name', 'currentLevel', 'targetLevel', 'priority', 'guidance'],
      },
    },
    recommendations: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
  },
  required: [
    'matchPercentage',
    'scoreBreakdown',
    'scoringExplanation',
    'matchedSkills',
    'missingSkills',
    'skillsToImprove',
    'recommendations',
  ],
};

export const analyzeSkillGap = async ({
  careerGoal,
  existingSkills,
  experienceLevel,
}) => {
  const ai = getClient();

  const prompt = `
You are an expert technical career architect evaluating a college student or fresher in India targeting the role: "${careerGoal}".

Student Profile:
- Target Career Goal: ${careerGoal}
- Declared Experience Level: ${experienceLevel}
- Current Skills Listed: ${existingSkills.length ? existingSkills.join(', ') : 'None listed'}

Evaluate the student honestly and rigorously against current industry expectations in India (product startups, SaaS companies, and service/MNC engineering teams):
1. Compute three sub-scores (0-100):
   - coreSkillsScore (50% weight): foundational programming, domain & core stack coverage
   - toolsAndEcosystemScore (30% weight): frameworks, databases, Git, testing, cloud/deployment
   - experienceAlignmentScore (20% weight): fit with expectations for a ${experienceLevel} candidate
2. Compute matchPercentage = round(0.5 * coreSkillsScore + 0.3 * toolsAndEcosystemScore + 0.2 * experienceAlignmentScore).
3. In formulaSummary, state the exact weighted calculation transparently (e.g., "0.50 × Core (60) + 0.30 × Tools (40) + 0.20 × Experience (50) = 52%").
4. In scoringExplanation, give a crisp 2-3 sentence transparent rationale referencing the student's actual matched skills and biggest gaps.
5. List matchedSkills (only skills from or directly evidenced by the student's input that help for "${careerGoal}").
6. List 5-8 missingSkills sorted by priority (High, Medium, Low), with category (e.g., Core Stack, Backend & APIs, Data & ML, DevOps & Testing, CS Fundamentals) and a specific reason why hiring managers expect it.
7. List 2-4 skillsToImprove from the student's existing skills (or foundational areas) explaining currentLevel vs targetLevel and concrete guidance.
8. Provide 4 actionable, specific recommendations tailored to Indian students/freshers (portfolio proof, DSA/interview prep, deployment, open-source/internship readiness).
`;

  try {
    const { response, modelUsed } = await generateWithResilience(ai, {
      contents: prompt,
      config: {
        temperature: 0.3,
        responseMimeType: 'application/json',
        responseSchema: skillAnalysisSchema,
      },
    });

    const parsed = safeJsonParse(response.text);
    const core = clampScore(parsed.scoreBreakdown?.coreSkillsScore);
    const tools = clampScore(parsed.scoreBreakdown?.toolsAndEcosystemScore);
    const exp = clampScore(parsed.scoreBreakdown?.experienceAlignmentScore);
    const computedMatch = clampScore(0.5 * core + 0.3 * tools + 0.2 * exp);

    return {
      matchPercentage: parsed.matchPercentage !== undefined ? clampScore(parsed.matchPercentage) : computedMatch,
      scoreBreakdown: {
        coreSkillsScore: core,
        toolsAndEcosystemScore: tools,
        experienceAlignmentScore: exp,
        formulaSummary:
          parsed.scoreBreakdown?.formulaSummary ||
          `0.50 × Core (${core}) + 0.30 × Tools (${tools}) + 0.20 × Experience (${exp}) = ${computedMatch}%`,
      },
      scoringExplanation: parsed.scoringExplanation || 'Score derived from skill coverage and target role alignment.',
      matchedSkills: Array.isArray(parsed.matchedSkills) ? parsed.matchedSkills : [],
      missingSkills: Array.isArray(parsed.missingSkills) ? parsed.missingSkills : [],
      skillsToImprove: Array.isArray(parsed.skillsToImprove) ? parsed.skillsToImprove : [],
      recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations : [],
      aiModel: modelUsed,
    };
  } catch (error) {
    handleGeminiError(error);
  }
};

const roadmapSchema = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    summary: { type: Type.STRING },
    totalEstimatedWeeks: { type: Type.INTEGER },
    steps: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          stepNumber: { type: Type.INTEGER },
          phase: { type: Type.STRING },
          skillName: { type: Type.STRING },
          whyItMatters: { type: Type.STRING },
          learningObjectives: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          suggestedProjects: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          resources: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                type: { type: Type.STRING },
                searchQuery: { type: Type.STRING },
              },
              required: ['title', 'type', 'searchQuery'],
            },
          },
          estimatedDuration: { type: Type.STRING },
          estimatedHours: { type: Type.INTEGER },
          priority: { type: Type.STRING, enum: ['High', 'Medium', 'Low'] },
        },
        required: [
          'stepNumber',
          'phase',
          'skillName',
          'whyItMatters',
          'learningObjectives',
          'suggestedProjects',
          'resources',
          'estimatedDuration',
          'estimatedHours',
          'priority',
        ],
      },
    },
  },
  required: ['title', 'summary', 'totalEstimatedWeeks', 'steps'],
};

export const generateLearningRoadmap = async ({
  careerGoal,
  currentSkills,
  missingSkills,
  experienceLevel,
}) => {
  const ai = getClient();

  const prompt = `
You are a senior curriculum designer creating a structured, sequential learning roadmap for an Indian student or fresher.

Student Context:
- Career Goal: ${careerGoal}
- Current Experience Level: ${experienceLevel}
- Current Skills: ${currentSkills.length ? currentSkills.join(', ') : 'Starting from fundamentals'}
- Priority Missing Skills to Bridge: ${missingSkills.length ? missingSkills.join(', ') : 'Core role competencies'}

Create a practical 6 to 8 step roadmap ordered logically across 3 phases:
- Phase 1: Foundations & Core Gaps
- Phase 2: Production Engineering & Ecosystem
- Phase 3: Capstone Integration & Interview Readiness

Rules for each step:
- stepNumber starting from 1 sequentially.
- skillName: clear, focused skill/module name.
- whyItMatters: 1-2 sentences explaining real-world hiring & engineering impact.
- learningObjectives: 3 concrete, measurable things the student will master.
- suggestedProjects: 1-2 mini-projects or hands-on deliverables to prove mastery.
- resources: 2 realistic, well-known free learning resource suggestions (title, type like "Official Docs" / "Video Course" / "Interactive Practice", and a clean searchQuery without inventing fake URLs).
- estimatedDuration: realistic string like "1.5 weeks" or "2 weeks".
- estimatedHours: realistic integer between 8 and 35.
- priority: High, Medium, or Low.
`;

  try {
    const { response, modelUsed } = await generateWithResilience(ai, {
      contents: prompt,
      config: {
        temperature: 0.35,
        responseMimeType: 'application/json',
        responseSchema: roadmapSchema,
      },
    });

    const parsed = safeJsonParse(response.text);
    const steps = Array.isArray(parsed.steps)
      ? parsed.steps.map((step, index) => ({
          stepNumber: step.stepNumber || index + 1,
          phase: step.phase || 'Core Learning',
          skillName: step.skillName,
          whyItMatters: step.whyItMatters,
          learningObjectives: Array.isArray(step.learningObjectives) ? step.learningObjectives : [],
          suggestedProjects: Array.isArray(step.suggestedProjects) ? step.suggestedProjects : [],
          resources: Array.isArray(step.resources) ? step.resources : [],
          estimatedDuration: step.estimatedDuration || '2 weeks',
          estimatedHours: Math.max(2, Number(step.estimatedHours) || 12),
          priority: ['High', 'Medium', 'Low'].includes(step.priority) ? step.priority : 'High',
          status: 'pending',
          completedAt: null,
          notes: '',
        }))
      : [];

    if (!steps.length) {
      throw new AppError('Gemini returned an empty roadmap. Please try generating again.', 502, 'GEMINI_EMPTY_OUTPUT');
    }

    return {
      title: parsed.title || `${careerGoal} Personalized Roadmap`,
      summary: parsed.summary || `Structured ${experienceLevel} roadmap to reach job readiness for ${careerGoal}.`,
      totalEstimatedWeeks: Math.max(2, Number(parsed.totalEstimatedWeeks) || 8),
      steps,
      aiModel: modelUsed,
    };
  } catch (error) {
    handleGeminiError(error);
  }
};

const projectRecommendationSchema = {
  type: Type.OBJECT,
  properties: {
    projects: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          tagline: { type: Type.STRING },
          difficulty: { type: Type.STRING, enum: ['Beginner', 'Intermediate', 'Advanced'] },
          estimatedHours: { type: Type.INTEGER },
          requiredSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
          skillsClosed: { type: Type.ARRAY, items: { type: Type.STRING } },
          description: { type: Type.STRING },
          keyFeatures: { type: Type.ARRAY, items: { type: Type.STRING } },
          projectOutcomes: { type: Type.ARRAY, items: { type: Type.STRING } },
          resumeBulletExample: { type: Type.STRING },
        },
        required: [
          'title',
          'tagline',
          'difficulty',
          'estimatedHours',
          'requiredSkills',
          'skillsClosed',
          'description',
          'keyFeatures',
          'projectOutcomes',
          'resumeBulletExample',
        ],
      },
    },
  },
  required: ['projects'],
};

export const recommendPortfolioProjects = async ({
  careerGoal,
  experienceLevel,
  currentSkills,
  missingSkills,
}) => {
  const ai = getClient();

  const prompt = `
You are a hiring-manager mentor designing high-impact portfolio projects for a student in India aiming to become a "${careerGoal}".

Student Context:
- Experience Level: ${experienceLevel}
- Current Skills: ${currentSkills.length ? currentSkills.join(', ') : 'Basic programming'}
- Skill Gaps to Close: ${missingSkills.length ? missingSkills.join(', ') : 'Industry engineering skills'}

Recommend 4 practical, realistic, non-cliché portfolio projects (avoid generic todo apps or basic calculators). Make them relevant to real Indian & global tech scenarios (e.g., UPI/fintech analytics, placement prep tracker, campus logistics, SaaS observability, AI document assistant, supply chain dashboard).

Include a progression across difficulties suited to a ${experienceLevel} learner:
- Each project must list requiredSkills, skillsClosed (which of the student's gap skills it directly builds), 3-4 keyFeatures, 2-3 measurable projectOutcomes, estimatedHours, and 1 strong XYZ-style resumeBulletExample.
`;

  try {
    const { response, modelUsed } = await generateWithResilience(ai, {
      contents: prompt,
      config: {
        temperature: 0.45,
        responseMimeType: 'application/json',
        responseSchema: projectRecommendationSchema,
      },
    });

    const parsed = safeJsonParse(response.text);
    const projects = Array.isArray(parsed.projects)
      ? parsed.projects.map((p) => ({
          title: p.title,
          tagline: p.tagline || '',
          difficulty: ['Beginner', 'Intermediate', 'Advanced'].includes(p.difficulty)
            ? p.difficulty
            : experienceLevel,
          estimatedHours: Math.max(5, Number(p.estimatedHours) || 20),
          requiredSkills: Array.isArray(p.requiredSkills) ? p.requiredSkills : [],
          skillsClosed: Array.isArray(p.skillsClosed) ? p.skillsClosed : [],
          description: p.description,
          keyFeatures: Array.isArray(p.keyFeatures) ? p.keyFeatures : [],
          projectOutcomes: Array.isArray(p.projectOutcomes) ? p.projectOutcomes : [],
          resumeBulletExample: p.resumeBulletExample || '',
          status: 'saved',
        }))
      : [];

    if (!projects.length) {
      throw new AppError('Gemini returned no project recommendations. Please try again.', 502, 'GEMINI_EMPTY_OUTPUT');
    }

    return {
      projects,
      aiModel: modelUsed,
    };
  } catch (error) {
    handleGeminiError(error);
  }
};

export const chatWithCareerMentor = async ({
  user,
  latestAnalysis,
  roadmap,
  history,
  message,
  language = 'English',
}) => {
  const ai = getClient();

  const completedSteps = roadmap
    ? roadmap.steps.filter((s) => s.status === 'completed').map((s) => s.skillName)
    : [];
  const pendingSteps = roadmap
    ? roadmap.steps.filter((s) => s.status !== 'completed').map((s) => `${s.skillName} (${s.status})`)
    : [];

  const languageDirective =
    language === 'Hindi'
      ? 'Respond in clear, natural Hindi (Devanagari script). Keep technical programming terms like API, React, SQL, Backend, System Design, Git in clean English words where natural so an Indian tech student can read and apply them effortlessly.'
      : 'Respond in clear, encouraging, practical English tailored to students and freshers in India.';

  const systemInstruction = `
You are SkillBridge AI Mentor — a supportive, sharp senior software/career mentor helping college students and freshers in India bridge skill gaps and crack internships or full-time roles.

${languageDirective}

Student Context (grounded in live database records):
- Name: ${user.name}
- College/Background: ${user.college || 'Not specified'}
- Target Career Goal: ${user.careerGoal || 'Not selected yet'}
- Experience Level: ${user.experienceLevel || 'Beginner'}
- Current Skills: ${user.currentSkills?.length ? user.currentSkills.join(', ') : 'None recorded yet'}
- Latest Skill Match Score: ${latestAnalysis ? `${latestAnalysis.matchPercentage}%` : 'No skill analysis run yet'}
- Top Missing Skills: ${
    latestAnalysis?.missingSkills?.length
      ? latestAnalysis.missingSkills.slice(0, 6).map((s) => `${s.name} (${s.priority})`).join(', ')
      : 'None analyzed yet'
  }
- Roadmap Completed Skills: ${completedSteps.length ? completedSteps.join(', ') : 'None completed yet'}
- Roadmap Pending/In-Progress Skills: ${pendingSteps.length ? pendingSteps.slice(0, 6).join(', ') : 'No active roadmap yet'}

Guidelines:
- Give concrete, structured, honest guidance (bullet points, mini study plans, code/concept explanations, interview prep questions, or project advice).
- Reference the student's actual skill gaps or roadmap steps when relevant.
- Keep responses focused and readable (under ~300 words unless the user asks for a deep explanation).
- Never invent fake progress or fake job offers.
`;

  const recentHistory = Array.isArray(history) ? history.slice(-12) : [];
  const contents = [
    ...recentHistory.map((item) => ({
      role: item.role === 'model' ? 'model' : 'user',
      parts: [{ text: item.content }],
    })),
    {
      role: 'user',
      parts: [{ text: message }],
    },
  ];

  try {
    const { response, modelUsed } = await generateWithResilience(ai, {
      contents,
      config: {
        systemInstruction,
        temperature: 0.6,
      },
    });

    const reply = response.text?.trim();
    if (!reply) {
      throw new AppError('Gemini Mentor returned an empty reply. Please try again.', 502, 'GEMINI_EMPTY_OUTPUT');
    }
    return {
      reply,
      aiModel: modelUsed,
    };
  } catch (error) {
    handleGeminiError(error);
  }
};

export const generatePersonalPortfolio = async (profile) => {
  const ai = getClient();

  const schema = {
    type: Type.OBJECT,
    properties: {
      about: { type: Type.STRING },
      skills: { type: Type.ARRAY, items: { type: Type.STRING } },
      education: { type: Type.STRING },
      projects: { type: Type.ARRAY, items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          description: { type: Type.STRING },
          technologies: { type: Type.STRING },
        },
        required: ['title', 'description', 'technologies'],
      }},
      experience: { type: Type.STRING },
      tagline: { type: Type.STRING },
    },
    required: ['about', 'skills', 'education', 'projects', 'experience', 'tagline'],
  };

  const prompt = `Create polished, truthful portfolio website content for this student.
Do not invent degrees, employers, awards, metrics, project results or experience.
Improve wording but preserve the supplied facts. Empty fields should remain empty.
Profile: ${JSON.stringify(profile)}
Return concise, professional content suitable for a modern developer portfolio.`;

  try {
    const { response } = await generateWithResilience(ai, {
      contents: prompt,
      config: {
        temperature: 0.5,
        responseMimeType: 'application/json',
        responseSchema: schema,
      },
    });
    return safeJsonParse(response.text);
  } catch (error) {
    handleGeminiError(error);
  }
};
