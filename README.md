# SkillBridge AI

**Track:** Education & Skill Development  
**Tagline:** Turning career ambiguity into a measurable, AI-guided engineering roadmap for students and freshers in India.

---

## 1. Problem Statement & Solution

### Problem
College students, freshers, and aspiring tech professionals often struggle with three core questions:
1. *Which exact skills do companies expect for my target role?*
2. *Where are my actual skill gaps right now?*
3. *In what order should I learn, what projects should I build, and how do I track progress?*

### Solution: SkillBridge AI
SkillBridge AI is a full-stack EdTech SaaS platform that evaluates a student's current skills against their career goal using **Google Gemini AI (`@google/genai`)**, explains the match score transparently, generates a structured phase-by-phase learning roadmap, recommends gap-closing portfolio projects, persists all progress in **MongoDB Atlas**, and provides a **bilingual (English & हिंदी) AI Career Mentor** grounded in the student's live progress.

---

## 2. Technology Stack

- **Frontend:** HTML5, CSS3 (Custom Deep Navy & Royal Blue SaaS Design System), Vanilla JavaScript (ES Modules), custom SVG charts
- **Backend:** Node.js + Express (`server.js`, MVC modular architecture)
- **Database:** MongoDB Atlas + Mongoose ODM
- **AI Engine:** Google Gemini API via the official `@google/genai` SDK (`gemini-2.5-flash`) using structured JSON schemas (`responseMimeType: "application/json"`, `responseSchema`)
- **Authentication & Security:** `bcryptjs` password hashing, JWT (`jsonwebtoken`) Bearer tokens, `helmet`, `cors`, `express-rate-limit`
- **Deployment:** Vercel (Frontend) + Render (Backend on port `5001`)

---

## 3. Architecture Explanation

```text
┌───────────────────────────┐        HTTPS + JWT         ┌──────────────────────────────────┐
│   Frontend (Vercel / SPA) │ ─────────────────────────► │   Express REST API (Port 5001)   │
│   HTML / CSS / Vanilla JS │ ◄───────────────────────── │   routes/ → controllers/         │
└───────────────────────────┘        JSON Responses      └──────────────┬───────────────────┘
                                                                        │
                                             ┌──────────────────────────┴──────────────────────────┐
                                             ▼                                                     ▼
                          ┌─────────────────────────────────────┐               ┌─────────────────────────────────┐
                          │   MongoDB Atlas (Mongoose Models)   │               │  Google Gemini Service          │
                          │   - User                            │               │  (@google/genai SDK)            │
                          │   - SkillAnalysis                   │               │  - analyzeSkillGap()            │
                          │   - Roadmap                         │               │  - generateLearningRoadmap()    │
                          │   - ProjectRecommendation           │               │  - recommendPortfolioProjects() │
                          │   - MentorChat                      │               │  - chatWithCareerMentor()       │
                          └─────────────────────────────────────┘               └─────────────────────────────────┘
```

### Folder Structure
```text
SkillBridge-AI/
├── config/
│   ├── db.js                  # MongoDB Atlas connection & state check
│   └── env.js                 # Environment variable loader & config status
├── controllers/
│   ├── analysisController.js  # AI Skill Gap Analyzer endpoints
│   ├── authController.js      # Register, login, profile endpoints
│   ├── mentorController.js    # Bilingual AI Career Mentor endpoints
│   ├── progressController.js  # Dashboard summary & progress analytics
│   ├── projectController.js   # Portfolio project recommendation endpoints
│   └── roadmapController.js   # Personalized roadmap generation & step updates
├── middleware/
│   ├── authMiddleware.js      # JWT verification & user hydration
│   ├── dbCheckMiddleware.js   # Explicit 503 guard when MongoDB is disconnected
│   └── errorMiddleware.js     # AppError class & centralized error handling
├── models/
│   ├── MentorChat.js          # Bilingual conversation history per student
│   ├── ProjectRecommendation.js
│   ├── Roadmap.js             # Sequential learning phases & step statuses
│   ├── SkillAnalysis.js       # Weighted score breakdown & skill gaps
│   └── User.js                # Student account, career goal & current skills
├── routes/
│   ├── analysisRoutes.js
│   ├── authRoutes.js
│   ├── dashboardRoutes.js
│   ├── mentorRoutes.js
│   ├── progressRoutes.js
│   ├── projectRoutes.js
│   └── roadmapRoutes.js
├── services/
│   └── geminiService.js       # Server-only Google Gen AI integration
├── utils/
│   └── helpers.js             # Skill normalization, JWT signing, progress math
├── frontend/
│   ├── css/styles.css         # Deep navy + royal blue SaaS UI & responsive layout
│   ├── js/
│   │   ├── api.js             # Fetch client with auth headers & error handling
│   │   ├── app.js             # SPA state, views & interactive workflows
│   │   ├── charts.js          # Pure SVG radial gauge, bars, donut & trend charts
│   │   ├── config.js          # API URL & career presets
│   │   └── ui.js              # Safe markdown renderer, toasts & HTML escaping
│   ├── index.html
│   └── vercel.json
├── .env.example
├── .gitignore
├── package.json
├── README.md
└── server.js                  # Express entrypoint (port 5001)
```

---

## 4. API Documentation

Base URL (Local): `http://localhost:5001/api`  
Protected routes require header: `Authorization: Bearer <jwt_token>`

### Health & Status
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Returns server status, `dbConnected`, and non-sensitive config flags (`mongodbConfigured`, `jwtConfigured`, `geminiConfigured`, `geminiModel`). |

### Authentication & Profile (`/api/auth`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register a new student (`name`, `email`, `password`, optional `college`, `careerGoal`, `experienceLevel`, `currentSkills`). Returns JWT + sanitized user. |
| `POST` | `/api/auth/login` | Public | Authenticate with `email` and `password`. Returns JWT + sanitized user. |
| `GET` | `/api/auth/me` | Bearer | Fetch current authenticated student profile. |
| `PUT` | `/api/auth/profile` | Bearer | Update `name`, `college`, `careerGoal`, `experienceLevel`, `currentSkills`, `preferredLanguage` (`English` / `Hindi`). |

### Dashboard & Progress (`/api/dashboard`, `/api/progress`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/dashboard` | Bearer | Aggregated dashboard metrics: career goal, match %, score breakdown, roadmap completion %, priority gaps, and recent AI recommendations. |
| `GET` | `/api/progress` | Bearer | Detailed progress statistics: completed vs pending skills, hours completed vs remaining, phase-wise breakdown, and historical skill-match trend. |

### AI Skill Gap Analyzer (`/api/analysis`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/analysis/analyze` | Bearer | Body: `{ careerGoal, existingSkills, experienceLevel }`. Calls Gemini AI with structured JSON schema, computes transparent weighted match score, saves `SkillAnalysis`, updates user profile. |
| `GET` | `/api/analysis/latest` | Bearer | Returns the student's most recent `SkillAnalysis`. |
| `GET` | `/api/analysis/history` | Bearer | Returns up to 10 past analyses for trend comparison. |

### Personalized Learning Roadmap (`/api/roadmap`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/roadmap/generate` | Bearer | Generates a 6–8 step sequential roadmap across 3 phases from latest analysis (or request body) and saves it to MongoDB. |
| `GET` | `/api/roadmap/current` | Bearer | Returns the active `Roadmap` and computed progress metrics. |
| `PATCH` | `/api/roadmap/:roadmapId/steps/:stepId` | Bearer | Updates a step's `status` (`pending`, `in_progress`, `completed`) and optional `notes`, persisting `completedAt` in MongoDB. |

### Project Recommendation Engine (`/api/projects`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/projects/recommend` | Bearer | Calls Gemini AI to recommend 4 practical portfolio projects addressing the student's skill gaps, including difficulty, outcomes, and resume bullet examples. |
| `GET` | `/api/projects` | Bearer | Returns the student's latest saved project recommendations. |
| `PATCH` | `/api/projects/:recId/items/:projectId` | Bearer | Updates a project's status (`saved`, `in_progress`, `completed`). |

### Bilingual AI Career Mentor (`/api/mentor`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/mentor/chat` | Bearer | Body: `{ message, language }` (`English` or `Hindi`). Grounded in the student's MongoDB profile, skill gaps, and roadmap progress. |
| `GET` | `/api/mentor/history` | Bearer | Returns persistent conversation history. |
| `DELETE` | `/api/mentor/history` | Bearer | Clears conversation history to start a fresh session. |

---

## 5. Local Setup Instructions

### Prerequisites
- Node.js `v18+` (tested on `v24.21.0`)
- A **MongoDB Atlas** cluster URI (or local MongoDB instance)
- A **Google Gemini API Key** from [Google AI Studio](https://aistudio.google.com/)

### Step-by-Step Setup
1. **Install dependencies** inside `SkillBridge-AI`:
   ```bash
   npm install
   ```
2. **Create `.env`** from `.env.example`:
   ```bash
   cp .env.example .env
   ```
3. **Configure environment variables** in `.env`:
   ```env
   PORT=5001
   NODE_ENV=development
   MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/skillbridge_ai?retryWrites=true&w=majority
   JWT_SECRET=your_random_secret_at_least_32_characters
   JWT_EXPIRES_IN=7d
   GEMINI_API_KEY=your_google_gemini_api_key
   GEMINI_MODEL=gemini-2.5-flash
   CORS_ORIGIN=http://localhost:5001,http://127.0.0.1:5001,http://localhost:3000,http://localhost:5500
   ```
4. **Start the application**:
   ```bash
   npm start
   ```
   For development auto-reload:
   ```bash
   npm run dev
   ```
5. **Open in browser**:
   Visit `http://localhost:5001` (Express serves both the `/api/*` endpoints and the `frontend/` SPA locally, or you can serve `frontend/` separately on port `3000`/`5500`).

---

## 6. Deployment Instructions

### Backend Deployment (Render)
1. Push the repository to GitHub (`.env` is excluded by `.gitignore`).
2. Create a new **Web Service** on [Render](https://render.com/) pointing to the repo root.
3. Configure:
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
4. Add Environment Variables in Render Dashboard:
   - `PORT=5001` (or Render's default `PORT`)
   - `NODE_ENV=production`
   - `MONGODB_URI=<your MongoDB Atlas connection string>`
   - `JWT_SECRET=<strong random secret>`
   - `GEMINI_API_KEY=<your Gemini API key>`
   - `GEMINI_MODEL=gemini-2.5-flash`
   - `CORS_ORIGIN=https://<your-vercel-app>.vercel.app`
5. Verify deployment at `https://<your-render-service>.onrender.com/api/health`.

### Frontend Deployment (Vercel)
1. Update the production API URL in `frontend/js/config.js` (replace `https://skillbridge-ai-backend.onrender.com/api` with your live Render `/api` URL).
2. In [Vercel](https://vercel.com/), import the GitHub repo and set **Root Directory** to `frontend`.
3. Leave Build Command empty (static HTML/CSS/JS) and Output Directory as `.` (`frontend/vercel.json` handles SPA rewrites).
4. Deploy and copy your Vercel URL back into Render's `CORS_ORIGIN` env variable.

---

## 7. Judge Presentation Outline (3-Minute Pitch)

1. **Hook & Problem (30s):** Millions of Indian college students learn scattered tutorials without knowing what hiring teams actually require for roles like Full Stack Developer or Data Analyst.
2. **Live Product Walkthrough (90s):**
   - Show the **Skill Gap Analyzer** generating a real Gemini-powered match score with a transparent `50% Core + 30% Tools + 20% Experience` breakdown.
   - Click **Generate Roadmap from Gaps** to build a 3-phase learning roadmap and mark a step complete (persisted live in MongoDB).
   - Switch to **Project Engine** to show tailored portfolio projects with resume bullets.
   - Open **AI Career Mentor**, toggle **हिंदी (Hindi)**, and ask a personalized roadmap question grounded in the student's actual skill gaps.
3. **Architecture & Engineering Rigor (40s):** Highlight server-side `@google/genai` structured JSON schemas, zero hardcoded AI fallbacks, JWT + bcrypt security, and clean MVC + MongoDB Atlas persistence.
4. **Impact & Roadmap (20s):** Designed for Tier-1 to Tier-3 students across India with English & Hindi mentorship, deployable today on Vercel + Render.

---

## 8. End-to-End Demo Workflow

1. Register a new student account (e.g., *Ananya Verma*, Target: *Full Stack Developer*, Level: *Beginner*).
2. Open **Skill Gap Analyzer**, add skills `HTML`, `CSS`, `JavaScript`, `Git & GitHub`, and click **Run AI Skill Gap Analysis**.
3. Inspect the transparent score breakdown, matched skills, prioritized missing skills (`React`, `Node.js`, `MongoDB`, `REST APIs`), and recommendations.
4. Click **Generate Roadmap from Gaps →** to create the sequential 3-phase roadmap.
5. Mark Step 1 as **In Progress** and Step 2 as **✓ Done**, then open **Progress Tracker** to verify completion %, hours logged, and phase progress.
6. Sign out and sign back in to demonstrate full MongoDB persistence.
7. Open **Project Engine** and generate gap-closing portfolio projects.
8. Open **AI Career Mentor**, toggle between **English** and **हिंदी**, and ask *"मेरे skill gaps को देखकर बताओ कि मुझे इस हफ्ते सबसे पहले क्या सीखना चाहिए?"*.
