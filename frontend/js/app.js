import { api, clearStoredToken, getStoredToken, setStoredToken } from './api.js';
import { MENTOR_STARTERS, POPULAR_CAREER_GOALS, SKILL_SUGGESTIONS } from './config.js';
import { renderDonutChart, renderMatchTrend, renderRadialGauge, renderScoreBars } from './charts.js';
import { escapeHtml, formatMarkdown, renderConfigAlert, showToast } from './ui.js';
import { renderPortfolioMakerView, attachPortfolioMakerListeners } from './portfolio.js';

const VIEW_META = {
  dashboard: {
    title: 'Student Dashboard',
    subtitle: 'Overview of your career readiness, skill match, and roadmap execution',
  },
  analyzer: {
    title: 'AI Skill Gap Analyzer',
    subtitle: 'Evaluate existing skills against your target career with transparent scoring',
  },
  roadmap: {
    title: 'Personalized Learning Roadmap',
    subtitle: 'Step-by-step curriculum tailored to your gaps and experience level',
  },
  progress: {
    title: 'Progress Tracker',
    subtitle: 'Track completed milestones, study hours, and readiness growth over time',
  },
  projects: {
    title: 'Project Recommendation Engine',
    subtitle: 'Build recruiter-ready portfolio projects that close your exact skill gaps',
  },
  companies: {
    title: 'Jobs & Applications Tracker',
    subtitle: 'Explore sample career roles and manage your job application journey',
  },
  'portfolio-maker': { title: 'AI Portfolio Maker', subtitle: 'Generate and download your personal developer website' },
  mentor: {
    title: 'AI Career Mentor',
    subtitle: 'Context-aware career, technical, and interview guidance in English & हिंदी',
  },
  profile: {
    title: 'Profile & Settings',
    subtitle: 'Manage your student profile, career target, skills, and language preference',
  },
};

const COMPANIES_STORAGE_KEY = 'skillbridge_companies_tracker';
const COMPANY_STATUSES = ['Interested', 'Applied', 'Interview', 'Rejected', 'Offer'];
const PREDEFINED_COMPANIES = [
  { id: 'google', name: 'Google', jobTitle: 'Software Engineer Intern', location: 'India · Location varies by opening', description: 'Sample role idea focused on software engineering, problem-solving, and scalable systems.', careersUrl: 'https://www.google.com/about/careers/' },
  { id: 'microsoft', name: 'Microsoft', jobTitle: 'Software Engineer Intern', location: 'India · Location varies by opening', description: 'Sample role idea across cloud, developer tools, AI, and software engineering.', careersUrl: 'https://careers.microsoft.com/' },
  { id: 'amazon', name: 'Amazon', jobTitle: 'Software Development Engineer Intern', location: 'India · Location varies by opening', description: 'Sample SDE role idea involving programming, data structures, and distributed systems.', careersUrl: 'https://www.amazon.jobs/' },
  { id: 'adobe', name: 'Adobe', jobTitle: 'Software Engineer Intern', location: 'India · Location varies by opening', description: 'Sample engineering role idea across creative cloud, web platforms, and digital products.', careersUrl: 'https://careers.adobe.com/' },
  { id: 'ibm', name: 'IBM', jobTitle: 'Associate Developer', location: 'India · Location varies by opening', description: 'Sample entry-level role idea in enterprise software, cloud, and AI solutions.', careersUrl: 'https://www.ibm.com/careers/' },
  { id: 'oracle', name: 'Oracle', jobTitle: 'Applications Developer', location: 'India · Location varies by opening', description: 'Sample developer role idea involving databases, cloud applications, and enterprise systems.', careersUrl: 'https://www.oracle.com/careers/' },
  { id: 'tcs', name: 'TCS', jobTitle: 'Assistant System Engineer', location: 'India · Location varies by opening', description: 'Sample fresher role idea in software development, IT services, and technology consulting.', careersUrl: 'https://www.tcs.com/careers' },
  { id: 'infosys', name: 'Infosys', jobTitle: 'Systems Engineer', location: 'India · Location varies by opening', description: 'Sample entry-level role idea across application development and digital transformation.', careersUrl: 'https://www.infosys.com/careers/' },
  { id: 'wipro', name: 'Wipro', jobTitle: 'Project Engineer', location: 'India · Location varies by opening', description: 'Sample fresher role idea in software engineering, cloud, and technology delivery.', careersUrl: 'https://careers.wipro.com/' },
  { id: 'accenture', name: 'Accenture', jobTitle: 'Associate Software Engineer', location: 'India · Location varies by opening', description: 'Sample entry-level software role idea across engineering and digital solutions.', careersUrl: 'https://www.accenture.com/careers' },
  { id: 'flipkart', name: 'Flipkart', jobTitle: 'Software Development Engineer Intern', location: 'India · Location varies by opening', description: 'Sample product engineering role idea involving e-commerce platforms and scalable systems.', careersUrl: 'https://www.flipkartcareers.com/' },
  { id: 'zoho', name: 'Zoho', jobTitle: 'Software Developer', location: 'India · Location varies by opening', description: 'Sample product development role idea involving web applications and SaaS products.', careersUrl: 'https://www.zoho.com/careers/' },
];

function loadCompaniesTrackerState() {
  try {
    const raw = localStorage.getItem(COMPANIES_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveCompaniesTrackerState(trackerState) {
  try {
    localStorage.setItem(COMPANIES_STORAGE_KEY, JSON.stringify(trackerState));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

const state = {
  user: null,
  health: null,
  currentView: 'dashboard',
  dashboard: null,
  latestAnalysis: null,
  roadmap: null,
  roadmapProgress: null,
  progressData: null,
  projectRec: null,
  portfolio: null,
  mentorMessages: [],
  mentorLanguage: 'English',
  companiesTracker: loadCompaniesTrackerState(),
  companySearch: '',
  analyzerForm: {
    careerGoal: '',
    experienceLevel: 'Beginner',
    skills: [],
  },
  loading: {
    analyze: false,
    roadmap: false,
    projects: false,
    mentor: false,
  },
};

const el = (id) => document.getElementById(id);

function updateHealthUI() {
  const h = state.health;
  const authDot = el('health-dot');
  const authText = el('health-text');
  const topDot = el('topbar-status-dot');
  const topLabel = el('topbar-status-label');

  if (!h) {
    if (authDot) authDot.className = 'status-indicator err';
    if (authText) authText.textContent = 'Backend unreachable (expected on port 5001)';
    if (topDot) topDot.className = 'status-dot err';
    if (topLabel) topLabel.textContent = 'API Offline';
    return;
  }

  const dbOk = h.dbConnected;
  const aiOk = h.config?.geminiConfigured;

  if (dbOk && aiOk) {
    if (authDot) authDot.className = 'status-indicator ok';
    if (authText) authText.textContent = `MongoDB & Gemini (${h.config.geminiModel}) ready`;
    if (topDot) topDot.className = 'status-dot ok';
    if (topLabel) topLabel.textContent = 'DB & AI Ready';
  } else {
    const missing = [];
    if (!dbOk) missing.push('MongoDB');
    if (!aiOk) missing.push('Gemini Key');
    if (authDot) authDot.className = 'status-indicator warn';
    if (authText) authText.textContent = `Server online • Needs ${missing.join(' & ')}`;
    if (topDot) topDot.className = 'status-dot warn';
    if (topLabel) topLabel.textContent = `Needs ${missing.join(' & ')}`;
  }
}

async function fetchHealth() {
  try {
    state.health = await api.health();
  } catch {
    state.health = null;
  }
  updateHealthUI();
}

function syncUserHeader() {
  if (!state.user) return;
  el('sidebar-avatar').textContent = (state.user.name || 'S').charAt(0).toUpperCase();
  el('sidebar-user-name').textContent = state.user.name || 'Student';
  el('sidebar-user-goal').textContent = state.user.careerGoal || 'Goal not set';
  el('topbar-goal-pill').textContent = `Target: ${state.user.careerGoal || 'Not Set'}`;
}

function showAuthView() {
  el('auth-view').classList.remove('hidden');
  el('app-shell').classList.add('hidden');
}

function showAppShell() {
  el('auth-view').classList.add('hidden');
  el('app-shell').classList.remove('hidden');
  syncUserHeader();
}

function setActiveView(viewName) {
  state.currentView = viewName;
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === viewName);
  });

  const meta = VIEW_META[viewName] || VIEW_META.dashboard;
  el('topbar-title').textContent = meta.title;
  el('topbar-subtitle').textContent = meta.subtitle;

  closeMobileSidebar();
  loadViewData(viewName);
}

function openMobileSidebar() {
  el('sidebar').classList.add('open');
  el('sidebar-backdrop').classList.remove('hidden');
}

function closeMobileSidebar() {
  el('sidebar').classList.remove('open');
  el('sidebar-backdrop').classList.add('hidden');
}

async function loadViewData(viewName) {
  const container = el('main-content');
  container.innerHTML = `<div class="card"><span class="spinner"></span> Loading ${escapeHtml(VIEW_META[viewName]?.title || '')}...</div>`;

  try {
    if (viewName === 'dashboard') {
      const res = await api.getDashboard();
      state.dashboard = res.dashboard;
      if (res.dashboard?.user) {
        state.user = res.dashboard.user;
        syncUserHeader();
      }
    } else if (viewName === 'analyzer') {
      const res = await api.getLatestAnalysis();
      state.latestAnalysis = res.analysis;
      if (!state.analyzerForm.careerGoal) {
        state.analyzerForm.careerGoal =
          state.latestAnalysis?.careerGoal || state.user?.careerGoal || 'Full Stack Developer';
      }
      state.analyzerForm.experienceLevel =
        state.latestAnalysis?.experienceLevel || state.user?.experienceLevel || 'Beginner';
      if (!state.analyzerForm.skills.length) {
        state.analyzerForm.skills = [
          ...(state.latestAnalysis?.existingSkills || state.user?.currentSkills || []),
        ];
      }
    } else if (viewName === 'roadmap') {
      const [roadmapRes, analysisRes] = await Promise.all([
        api.getCurrentRoadmap(),
        api.getLatestAnalysis(),
      ]);
      state.roadmap = roadmapRes.roadmap;
      state.roadmapProgress = roadmapRes.progress;
      state.latestAnalysis = analysisRes.analysis;
    } else if (viewName === 'progress') {
      const res = await api.getProgress();
      state.progressData = res.progress;
    } else if (viewName === 'projects') {
      const res = await api.getProjects();
      state.projectRec = res.recommendation;
    } else if (viewName === 'mentor') {
      const res = await api.getMentorHistory();
      state.mentorMessages = res.messages || [];
      state.mentorLanguage = res.language || state.user?.preferredLanguage || 'English';
    }
  } catch (err) {
    showToast(err.message, 'error');
  }

  renderCurrentView();
}

function renderCurrentView() {
  const container = el('main-content');
  const configBanner = renderConfigAlert(state.health);

  let html = '';
  switch (state.currentView) {
    case 'dashboard':
      html = renderDashboardView();
      break;
    case 'analyzer':
      html = renderAnalyzerView();
      break;
    case 'roadmap':
      html = renderRoadmapView();
      break;
    case 'progress':
      html = renderProgressView();
      break;
    case 'projects':
      html = renderProjectsView();
      break;
    case 'companies':
      html = renderCompaniesView();
      break;
    case 'portfolio-maker':
      html = renderPortfolioMakerView(state);
      break;
    case 'mentor':
      html = renderMentorView();
      break;
    case 'profile':
      html = renderProfileView();
      break;
    default:
      html = renderDashboardView();
  }

  container.innerHTML = `<div class="stack-lg">${configBanner}${html}</div>`;
  attachViewListeners();
}

/* ==================== VIEW RENDERERS ==================== */

function renderDashboardView() {
  const d = state.dashboard;
  if (!d) {
    return `
      <div class="empty-state">
        <h3>Welcome to SkillBridge AI</h3>
        <p>Start by running an AI Skill Gap Analysis to measure your readiness and generate your personalized roadmap.</p>
        <button class="btn btn-primary" data-go-view="analyzer">Launch Skill Gap Analyzer</button>
      </div>
    `;
  }

  const matchVal = d.skillMatchPercentage ?? 0;
  const hasAnalysis = d.skillMatchPercentage !== null;
  const rp = d.roadmapProgress || {};

  return `
    <div class="grid-4">
      <div class="kpi-card">
        <span class="kpi-label">Career Goal</span>
        <div class="kpi-value" style="font-size:20px; line-height:1.25;">${escapeHtml(d.careerGoal || 'Not Selected')}</div>
        <span class="kpi-meta">${escapeHtml(d.user?.experienceLevel || 'Beginner')} Track</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Skill Match Score</span>
        <div class="kpi-value" style="color:${hasAnalysis ? 'var(--royal-400)' : 'var(--text-muted)'};">
          ${hasAnalysis ? `${matchVal}%` : '--'}
        </div>
        <span class="kpi-meta">${d.matchedSkillsCount} matched • ${d.missingSkillsCount} gaps</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Roadmap Progress</span>
        <div class="kpi-value" style="color:var(--emerald);">${rp.completionPercentage || 0}%</div>
        <span class="kpi-meta">${rp.completedSteps || 0} of ${rp.totalSteps || 0} milestones done</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Portfolio Projects</span>
        <div class="kpi-value">${d.projectStats?.completed || 0}/${d.projectStats?.total || 0}</div>
        <span class="kpi-meta">${d.projectStats?.inProgress || 0} currently in progress</span>
      </div>
    </div>

    <div class="grid-asymmetric">
      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Career Readiness &amp; Score Breakdown</h3>
            <p class="card-subtitle">Transparent evaluation across core stack, ecosystem tools &amp; experience</p>
          </div>
          <button class="btn btn-secondary btn-sm" data-go-view="analyzer">${hasAnalysis ? 'Re-Analyze' : 'Run Analysis'}</button>
        </div>

        ${
          hasAnalysis
            ? `
          <div class="gauge-wrap">
            ${renderRadialGauge({ value: matchVal, label: 'Readiness', sublabel: d.careerGoal })}
            <div style="flex:1; min-width:220px;">
              ${renderScoreBars(d.scoreBreakdown)}
            </div>
          </div>
        `
            : `
          <div class="empty-state" style="padding:28px;">
            <h3>No Skill Analysis Yet</h3>
            <p>Select your target role and enter your skills to get a real Gemini AI readiness score.</p>
            <button class="btn btn-primary" data-go-view="analyzer">Analyze My Skills</button>
          </div>
        `
        }
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Roadmap Execution</h3>
            <p class="card-subtitle">${escapeHtml(d.activeRoadmapTitle || 'Generate a personalized roadmap')}</p>
          </div>
          <button class="btn btn-secondary btn-sm" data-go-view="roadmap">Open Roadmap</button>
        </div>
        ${renderDonutChart({
          completed: rp.completedSteps || 0,
          inProgress: rp.inProgressSteps || 0,
          pending: rp.pendingSteps || 0,
        })}
        <div style="margin-top:16px; padding-top:14px; border-top:1px solid var(--border-subtle); display:flex; justify-content:space-between; font-size:12.5px;">
          <span>Hours Completed: <strong style="color:var(--emerald);">${rp.completedHours || 0}h</strong></span>
          <span>Remaining: <strong style="color:var(--text-primary);">${rp.remainingHours || 0}h</strong></span>
        </div>
      </div>
    </div>

    <div class="grid-2">
      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Priority Skill Gaps</h3>
            <p class="card-subtitle">Top missing skills hurting your job readiness</p>
          </div>
          <button class="btn btn-ghost btn-sm" data-go-view="analyzer">Full Report</button>
        </div>
        ${
          d.missingSkillsPreview?.length
            ? `
          <div style="display:grid; gap:10px;">
            ${d.missingSkillsPreview
              .map(
                (gap) => `
              <div class="card-elevated" style="padding:12px 14px; display:flex; justify-content:space-between; align-items:flex-start; gap:12px;">
                <div>
                  <strong style="font-size:13.5px;">${escapeHtml(gap.name)}</strong>
                  <p style="font-size:12px; margin-top:2px;">${escapeHtml(gap.reason)}</p>
                </div>
                <span class="badge badge-${gap.priority.toLowerCase()}">${escapeHtml(gap.priority)}</span>
              </div>
            `
              )
              .join('')}
          </div>
        `
            : `<p style="font-size:13px;">Run your first Skill Gap Analysis to reveal prioritized missing skills.</p>`
        }
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Recent AI Recommendations</h3>
            <p class="card-subtitle">Actionable next steps generated for your profile</p>
          </div>
          <button class="btn btn-ghost btn-sm" data-go-view="mentor">Ask Mentor</button>
        </div>
        ${
          d.recentRecommendations?.length
            ? `
          <ul class="clean-list" style="gap:10px;">
            ${d.recentRecommendations.map((rec) => `<li>${escapeHtml(rec)}</li>`).join('')}
          </ul>
        `
            : `
          <p style="font-size:13px; margin-bottom:14px;">Once you analyze your skills, personalized recommendations will appear here.</p>
          <div style="display:flex; gap:10px; flex-wrap:wrap;">
            <button class="btn btn-primary btn-sm" data-go-view="analyzer">Start Skill Analysis</button>
            <button class="btn btn-secondary btn-sm" data-go-view="mentor">Chat with AI Mentor</button>
          </div>
        `
        }
      </div>
    </div>
  `;
}

function renderAnalyzerView() {
  const f = state.analyzerForm;
  const a = state.latestAnalysis;

  return `
    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">Configure Your Skill Evaluation</h3>
          <p class="card-subtitle">Select your target career, add your current skills, and get a transparent Gemini AI evaluation</p>
        </div>
      </div>

      <form id="analyzer-form" class="stack-lg" style="gap:16px;">
        <div>
          <label>1. Select Target Career Goal</label>
          <div class="role-grid">
            ${POPULAR_CAREER_GOALS.map(
              (role) => `
              <button type="button" class="role-pill ${f.careerGoal === role ? 'active' : ''}" data-pick-role="${escapeHtml(role)}">
                ${escapeHtml(role)}
              </button>
            `
            ).join('')}
          </div>
          <input
            type="text"
            id="analyzer-goal-input"
            value="${escapeHtml(f.careerGoal)}"
            placeholder="Or type a custom career role (e.g., MERN Stack Engineer, MLOps Engineer)"
            required
          />
        </div>

        <div>
          <label>2. Experience Level</label>
          <div class="segmented-control">
            ${['Beginner', 'Intermediate', 'Advanced']
              .map(
                (lvl) => `
              <button type="button" class="segmented-btn ${f.experienceLevel === lvl ? 'active' : ''}" data-pick-level="${lvl}">
                ${lvl}
              </button>
            `
              )
              .join('')}
          </div>
        </div>

        <div>
          <label for="skill-chip-input">3. Enter Your Existing Skills</label>
          <div style="display:flex; gap:8px;">
            <input type="text" id="skill-chip-input" placeholder="Type a skill (e.g., Python, React, SQL) and press Enter" />
            <button type="button" id="add-skill-btn" class="btn btn-secondary">Add</button>
          </div>

          <div class="skill-chip-list" id="analyzer-skills-list" style="margin-top:12px;">
            ${
              f.skills.length
                ? f.skills
                    .map(
                      (sk, idx) => `
                  <span class="skill-chip">
                    ${escapeHtml(sk)}
                    <button type="button" data-remove-skill="${idx}" aria-label="Remove ${escapeHtml(sk)}">×</button>
                  </span>
                `
                    )
                    .join('')
                : '<span style="font-size:12.5px; color:var(--text-muted);">No skills added yet. Click quick-add suggestions below or type above.</span>'
            }
          </div>

          <div class="preset-chips">
            ${SKILL_SUGGESTIONS.filter(
              (s) => !f.skills.some((existing) => existing.toLowerCase() === s.toLowerCase())
            )
              .slice(0, 12)
              .map(
                (s) => `<button type="button" class="preset-chip" data-quick-skill="${escapeHtml(s)}">+ ${escapeHtml(s)}</button>`
              )
              .join('')}
          </div>
        </div>

        <div style="display:flex; gap:12px; align-items:center; flex-wrap:wrap;">
          <button type="submit" class="btn btn-primary" ${state.loading.analyze ? 'disabled' : ''}>
            ${state.loading.analyze ? '<span class="spinner"></span> Analyzing with Gemini AI...' : 'Run AI Skill Gap Analysis'}
          </button>
          <span style="font-size:12px; color:var(--text-muted);">Results are saved to MongoDB and update your dashboard automatically.</span>
        </div>
      </form>
    </div>

    ${a ? renderAnalysisResultCard(a) : ''}
  `;
}

function renderAnalysisResultCard(a) {
  return `
    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">Analysis Report — ${escapeHtml(a.careerGoal)} (${escapeHtml(a.experienceLevel)})</h3>
          <p class="card-subtitle">Generated on ${new Date(a.createdAt).toLocaleString('en-IN')} using ${escapeHtml(a.aiModel || 'Gemini AI')}</p>
        </div>
        <button class="btn btn-primary btn-sm" id="generate-roadmap-from-analysis-btn" ${state.loading.roadmap ? 'disabled' : ''}>
          ${state.loading.roadmap ? '<span class="spinner"></span> Generating...' : 'Generate Roadmap from Gaps →'}
        </button>
      </div>

      <div class="grid-asymmetric" style="margin-bottom:20px;">
        <div class="card-elevated">
          <div class="gauge-wrap">
            ${renderRadialGauge({ value: a.matchPercentage, label: 'Skill Match', sublabel: a.experienceLevel })}
            <div>
              <h4 style="font-size:14.5px; margin-bottom:6px;">Transparent Scoring Explanation</h4>
              <p style="font-size:13px; color:var(--text-secondary); line-height:1.6;">${escapeHtml(a.scoringExplanation)}</p>
            </div>
          </div>
        </div>

        <div class="card-elevated">
          <h4 style="font-size:14px; margin-bottom:12px;">Weighted Score Breakdown</h4>
          ${renderScoreBars(a.scoreBreakdown)}
        </div>
      </div>

      <div style="margin-bottom:20px;">
        <h4 style="font-size:14px; margin-bottom:10px;">Matched Skills (${a.matchedSkills?.length || 0})</h4>
        <div class="skill-chip-list">
          ${
            a.matchedSkills?.length
              ? a.matchedSkills.map((s) => `<span class="badge badge-emerald">✓ ${escapeHtml(s)}</span>`).join('')
              : '<span style="font-size:13px; color:var(--text-muted);">No direct skill matches yet — your roadmap will start from fundamentals.</span>'
          }
        </div>
      </div>

      <div class="grid-2" style="margin-bottom:18px;">
        <div>
          <h4 style="font-size:14px; margin-bottom:10px;">Missing Skills (${a.missingSkills?.length || 0})</h4>
          <div style="display:grid; gap:10px;">
            ${(a.missingSkills || [])
              .map(
                (m) => `
              <div class="card-elevated" style="padding:13px;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:5px;">
                  <strong>${escapeHtml(m.name)}</strong>
                  <div style="display:flex; gap:6px;">
                    <span class="badge badge-neutral">${escapeHtml(m.category)}</span>
                    <span class="badge badge-${m.priority.toLowerCase()}">${escapeHtml(m.priority)} Priority</span>
                  </div>
                </div>
                <p style="font-size:12.5px;">${escapeHtml(m.reason)}</p>
              </div>
            `
              )
              .join('')}
          </div>
        </div>

        <div>
          <h4 style="font-size:14px; margin-bottom:10px;">Skills to Improve (${a.skillsToImprove?.length || 0})</h4>
          <div style="display:grid; gap:10px;">
            ${
              a.skillsToImprove?.length
                ? a.skillsToImprove
                    .map(
                      (s) => `
                  <div class="card-elevated" style="padding:13px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:5px;">
                      <strong>${escapeHtml(s.name)}</strong>
                      <span class="badge badge-${s.priority.toLowerCase()}">${escapeHtml(s.priority)}</span>
                    </div>
                    <div style="font-size:11.5px; color:var(--royal-400); margin-bottom:4px;">
                      ${escapeHtml(s.currentLevel)} → ${escapeHtml(s.targetLevel)}
                    </div>
                    <p style="font-size:12.5px;">${escapeHtml(s.guidance)}</p>
                  </div>
                `
                    )
                    .join('')
                : '<p style="font-size:13px;">No existing skills flagged for immediate upgrade.</p>'
            }
          </div>
        </div>
      </div>

      <div class="card-elevated">
        <h4 style="font-size:14px; margin-bottom:8px;">Personalized Recommendations</h4>
        <ul class="clean-list">
          ${(a.recommendations || []).map((r) => `<li>${escapeHtml(r)}</li>`).join('')}
        </ul>
      </div>
    </div>
  `;
}

function renderRoadmapView() {
  const rm = state.roadmap;
  const rp = state.roadmapProgress || {};
  const canGenerate = Boolean(state.latestAnalysis?.careerGoal || state.user?.careerGoal);

  const headerCard = `
    <div class="card">
      <div class="card-header" style="margin-bottom:0;">
        <div>
          <h3 class="card-title">${rm ? escapeHtml(rm.title) : 'Personalized Learning Roadmap'}</h3>
          <p class="card-subtitle">
            ${
              rm
                ? `${escapeHtml(rm.careerGoal)} • ${escapeHtml(rm.experienceLevel)} • Est. ${rm.totalEstimatedWeeks} weeks (${rp.totalHours || 0} hrs)`
                : 'Generate a structured, week-by-week learning roadmap powered by Gemini AI'
            }
          </p>
        </div>
        <div style="display:flex; gap:10px; flex-wrap:wrap;">
          <button class="btn btn-primary" id="generate-roadmap-btn" ${state.loading.roadmap ? 'disabled' : ''}>
            ${state.loading.roadmap ? '<span class="spinner"></span> Building Roadmap...' : rm ? 'Regenerate Roadmap' : 'Generate My Roadmap'}
          </button>
        </div>
      </div>
      ${rm?.summary ? `<p style="margin-top:12px; font-size:13.5px;">${escapeHtml(rm.summary)}</p>` : ''}
      ${
        !canGenerate
          ? `<p style="margin-top:10px; font-size:12.5px; color:var(--amber);">Tip: Run a Skill Gap Analysis or set your career goal in Profile first for best results.</p>`
          : ''
      }
    </div>
  `;

  if (!rm) {
    return `
      ${headerCard}
      <div class="empty-state">
        <h3>No Active Learning Roadmap</h3>
        <p>Click "Generate My Roadmap" above to create a step-by-step plan with learning objectives, suggested projects, and progress tracking.</p>
        <button class="btn btn-secondary" data-go-view="analyzer">Run Skill Gap Analysis First</button>
      </div>
    `;
  }

  // Group steps by phase
  const phases = new Map();
  for (const step of rm.steps || []) {
    if (!phases.has(step.phase)) phases.set(step.phase, []);
    phases.get(step.phase).push(step);
  }

  const phasesHtml = Array.from(phases.entries())
    .map(([phaseName, steps]) => {
      const doneInPhase = steps.filter((s) => s.status === 'completed').length;
      return `
        <div class="phase-block">
          <div class="phase-header">
            <h3 style="font-size:15.5px;">${escapeHtml(phaseName)}</h3>
            <span class="badge badge-royal">${doneInPhase}/${steps.length} Completed</span>
          </div>
          ${steps
            .map(
              (step) => `
            <div class="roadmap-step-card ${step.status}">
              <div class="step-top">
                <div>
                  <div class="step-title-group">
                    <span class="step-number">Step ${step.stepNumber}</span>
                    <h4 style="font-size:16px;">${escapeHtml(step.skillName)}</h4>
                    <span class="badge badge-${step.priority.toLowerCase()}">${escapeHtml(step.priority)}</span>
                    <span class="badge badge-neutral">⏱ ${escapeHtml(step.estimatedDuration)} (~${step.estimatedHours}h)</span>
                  </div>
                  <p style="margin-top:8px; font-size:13px;"><strong>Why it matters:</strong> ${escapeHtml(step.whyItMatters)}</p>
                </div>

                <div class="step-status-actions">
                  ${['pending', 'in_progress', 'completed']
                    .map(
                      (st) => `
                    <button
                      type="button"
                      class="status-pill-btn ${step.status === st ? `active-${st}` : ''}"
                      data-step-status="${st}"
                      data-roadmap-id="${rm._id}"
                      data-step-id="${step._id}"
                    >
                      ${st === 'pending' ? 'Pending' : st === 'in_progress' ? 'In Progress' : '✓ Done'}
                    </button>
                  `
                    )
                    .join('')}
                </div>
              </div>

              <div class="grid-2">
                <div class="card-elevated" style="padding:12px 14px;">
                  <strong style="font-size:12px; color:var(--royal-400); display:block; margin-bottom:6px;">LEARNING OBJECTIVES</strong>
                  <ul class="clean-list">
                    ${(step.learningObjectives || []).map((obj) => `<li>${escapeHtml(obj)}</li>`).join('')}
                  </ul>
                </div>

                <div class="card-elevated" style="padding:12px 14px;">
                  <strong style="font-size:12px; color:var(--emerald); display:block; margin-bottom:6px;">SUGGESTED MINI-PROJECTS &amp; RESOURCES</strong>
                  <ul class="clean-list">
                    ${(step.suggestedProjects || []).map((proj) => `<li><strong>Project:</strong> ${escapeHtml(proj)}</li>`).join('')}
                    ${(step.resources || [])
                      .map(
                        (res) =>
                          `<li><strong>${escapeHtml(res.type)}:</strong> ${escapeHtml(res.title)} <span style="color:var(--text-muted);">(${escapeHtml(res.searchQuery)})</span></li>`
                      )
                      .join('')}
                  </ul>
                </div>
              </div>
            </div>
          `
            )
            .join('')}
        </div>
      `;
    })
    .join('');

  return `
    ${headerCard}
    <div class="card">
      <div class="bar-row-head" style="margin-bottom:8px;">
        <span>Overall Roadmap Completion</span>
        <strong style="font-family:var(--font-mono);">${rp.completionPercentage || 0}% (${rp.completedSteps || 0}/${rp.totalSteps || 0} steps • ${rp.completedHours || 0}/${rp.totalHours || 0} hrs)</strong>
      </div>
      <div class="bar-track" style="height:10px;">
        <div class="bar-fill emerald" style="width:${rp.completionPercentage || 0}%"></div>
      </div>
    </div>
    ${phasesHtml}
  `;
}

function renderProgressView() {
  const p = state.progressData;
  if (!p || p.totalSteps === 0) {
    return `
      <div class="empty-state">
        <h3>No Progress Data Recorded Yet</h3>
        <p>Generate your Personalized Learning Roadmap and mark tasks as In Progress or Done to track your completion analytics here.</p>
        <button class="btn btn-primary" data-go-view="roadmap">Go to Learning Roadmap</button>
      </div>
    `;
  }

  return `
    <div class="grid-4">
      <div class="kpi-card">
        <span class="kpi-label">Completion Rate</span>
        <div class="kpi-value" style="color:var(--emerald);">${p.completionPercentage}%</div>
        <span class="kpi-meta">${p.completedSteps} of ${p.totalSteps} milestones</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Hours Invested</span>
        <div class="kpi-value" style="color:var(--royal-400);">${p.completedHours}h</div>
        <span class="kpi-meta">${p.remainingHours}h remaining of ${p.totalHours}h</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">In Progress</span>
        <div class="kpi-value" style="color:var(--amber);">${p.inProgressSteps}</div>
        <span class="kpi-meta">Active skills being learned</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Pending Skills</span>
        <div class="kpi-value">${p.pendingSteps}</div>
        <span class="kpi-meta">Upcoming roadmap modules</span>
      </div>
    </div>

    <div class="grid-2">
      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Phase-by-Phase Progress</h3>
            <p class="card-subtitle">${escapeHtml(p.roadmapTitle || p.careerGoal)}</p>
          </div>
        </div>
        ${(p.phaseBreakdown || [])
          .map(
            (ph) => `
          <div class="bar-row">
            <div class="bar-row-head">
              <span>${escapeHtml(ph.phase)} (${ph.completed}/${ph.total})</span>
              <strong style="font-family:var(--font-mono);">${ph.percentage}%</strong>
            </div>
            <div class="bar-track">
              <div class="bar-fill emerald" style="width:${ph.percentage}%"></div>
            </div>
          </div>
        `
          )
          .join('')}
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Skill Match History</h3>
            <p class="card-subtitle">Saved scores across your past skill evaluations</p>
          </div>
        </div>
        ${renderMatchTrend(p.matchTrend || [])}
      </div>
    </div>

    <div class="grid-2">
      <div class="card">
        <h3 class="card-title" style="margin-bottom:12px;">Completed Skills (${p.completedSkills.length})</h3>
        <div class="skill-chip-list">
          ${
            p.completedSkills.length
              ? p.completedSkills.map((s) => `<span class="badge badge-emerald">✓ ${escapeHtml(s)}</span>`).join('')
              : '<p style="font-size:13px;">No completed skills yet. Mark steps done in your Learning Roadmap.</p>'
          }
        </div>
      </div>
      <div class="card">
        <h3 class="card-title" style="margin-bottom:12px;">Remaining &amp; Active Skills (${p.inProgressSkills.length + p.pendingSkills.length})</h3>
        <div class="skill-chip-list">
          ${p.inProgressSkills.map((s) => `<span class="badge badge-amber">◐ ${escapeHtml(s)}</span>`).join('')}
          ${p.pendingSkills.map((s) => `<span class="badge badge-neutral">○ ${escapeHtml(s)}</span>`).join('')}
        </div>
      </div>
    </div>
  `;
}

function renderProjectsView() {
  const rec = state.projectRec;

  const header = `
    <div class="card">
      <div class="card-header" style="margin-bottom:0;">
        <div>
          <h3 class="card-title">AI Portfolio Project Engine</h3>
          <p class="card-subtitle">Practical projects designed specifically to bridge your missing skills and strengthen your resume</p>
        </div>
        <button class="btn btn-primary" id="generate-projects-btn" ${state.loading.projects ? 'disabled' : ''}>
          ${state.loading.projects ? '<span class="spinner"></span> Recommending...' : rec ? 'Refresh Recommendations' : 'Recommend Portfolio Projects'}
        </button>
      </div>
    </div>
  `;

  if (!rec || !rec.projects?.length) {
    return `
      ${header}
      <div class="empty-state">
        <h3>No Portfolio Projects Generated Yet</h3>
        <p>Generate tailored, industry-grade project ideas based on your career goal (${escapeHtml(state.user?.careerGoal || 'not set yet')}) and skill gaps.</p>
      </div>
    `;
  }

  return `
    ${header}
    <div class="grid-2">
      ${rec.projects
        .map(
          (proj) => `
        <div class="card" style="display:flex; flex-direction:column; gap:14px;">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px;">
            <div>
              <h3 style="font-size:17px;">${escapeHtml(proj.title)}</h3>
              <p style="font-size:12.5px; color:var(--royal-400); margin-top:2px;">${escapeHtml(proj.tagline)}</p>
            </div>
            <span class="badge badge-${proj.difficulty === 'Advanced' ? 'high' : proj.difficulty === 'Intermediate' ? 'medium' : 'low'}">
              ${escapeHtml(proj.difficulty)} • ~${proj.estimatedHours}h
            </span>
          </div>

          <p style="font-size:13px;">${escapeHtml(proj.description)}</p>

          <div>
            <strong style="font-size:11.5px; color:var(--text-muted); display:block; margin-bottom:6px;">SKILL GAPS CLOSED</strong>
            <div class="skill-chip-list">
              ${(proj.skillsClosed || []).map((s) => `<span class="badge badge-royal">${escapeHtml(s)}</span>`).join('')}
              ${(proj.requiredSkills || []).map((s) => `<span class="badge badge-neutral">${escapeHtml(s)}</span>`).join('')}
            </div>
          </div>

          <div class="card-elevated" style="padding:12px 14px;">
            <strong style="font-size:11.5px; color:var(--emerald); display:block; margin-bottom:5px;">EXPECTED OUTCOMES</strong>
            <ul class="clean-list">
              ${(proj.projectOutcomes || []).map((o) => `<li>${escapeHtml(o)}</li>`).join('')}
            </ul>
          </div>

          ${
            proj.resumeBulletExample
              ? `<div style="padding:10px 12px; border-radius:8px; background:var(--bg-input); border:1px solid var(--border-subtle); font-size:12px;">
                  <strong style="color:var(--text-primary);">Resume Bullet:</strong>
                  <span style="color:var(--text-secondary);">${escapeHtml(proj.resumeBulletExample)}</span>
                </div>`
              : ''
          }

          <div style="display:flex; gap:6px; margin-top:auto; padding-top:8px; border-top:1px solid var(--border-subtle);">
            ${['saved', 'in_progress', 'completed']
              .map(
                (st) => `
              <button
                type="button"
                class="status-pill-btn ${proj.status === st ? `active-${st === 'saved' ? 'pending' : st}` : ''}"
                data-project-status="${st}"
                data-rec-id="${rec._id}"
                data-project-id="${proj._id}"
              >
                ${st === 'saved' ? 'Saved' : st === 'in_progress' ? 'Building' : '✓ Completed'}
              </button>
            `
              )
              .join('')}
          </div>
        </div>
      `
        )
        .join('')}
    </div>
  `;
}

function renderMentorView() {
  const starters = MENTOR_STARTERS[state.mentorLanguage] || MENTOR_STARTERS.English;

  return `
    <div class="mentor-layout">
      <div class="card" style="display:flex; flex-direction:column; gap:16px;">
        <div>
          <h3 class="card-title" style="margin-bottom:4px;">Mentor Context</h3>
          <p class="card-subtitle">Your AI Mentor adapts to your saved profile &amp; roadmap</p>
        </div>

        <div class="card-elevated" style="padding:12px; display:grid; gap:6px; font-size:12.5px;">
          <div><span style="color:var(--text-muted);">Goal:</span> <strong>${escapeHtml(state.user?.careerGoal || 'Not set')}</strong></div>
          <div><span style="color:var(--text-muted);">Level:</span> <strong>${escapeHtml(state.user?.experienceLevel || 'Beginner')}</strong></div>
          <div><span style="color:var(--text-muted);">Skills:</span> <span>${escapeHtml((state.user?.currentSkills || []).slice(0, 5).join(', ') || 'None yet')}</span></div>
        </div>

        <div>
          <label>Mentor Language</label>
          <div class="segmented-control" style="width:100%;">
            <button type="button" class="segmented-btn ${state.mentorLanguage === 'English' ? 'active' : ''}" style="flex:1;" data-mentor-lang="English">English</button>
            <button type="button" class="segmented-btn ${state.mentorLanguage === 'Hindi' ? 'active' : ''}" style="flex:1;" data-mentor-lang="Hindi">हिंदी (Hindi)</button>
          </div>
        </div>

        <div>
          <label>Suggested Prompts</label>
          <div style="display:grid; gap:8px;">
            ${starters
              .map(
                (q) => `<button type="button" class="prompt-chip-btn" data-starter-prompt="${escapeHtml(q)}">${escapeHtml(q)}</button>`
              )
              .join('')}
          </div>
        </div>

        <button type="button" id="clear-mentor-btn" class="btn btn-ghost btn-sm" style="margin-top:auto;">
          Clear Conversation
        </button>
      </div>

      <div class="card mentor-chat-card">
        <div class="mentor-chat-header">
          <div>
            <h3 class="card-title">SkillBridge AI Career Mentor</h3>
            <p class="card-subtitle">Mode: ${escapeHtml(state.mentorLanguage)} • Powered by Gemini</p>
          </div>
          <span class="badge badge-royal">Bilingual Support</span>
        </div>

        <div class="mentor-messages" id="mentor-messages">
          ${
            state.mentorMessages.length
              ? state.mentorMessages
                  .map(
                    (msg) => `
                <div class="chat-bubble ${msg.role}">
                  ${msg.role === 'model' ? formatMarkdown(msg.content) : escapeHtml(msg.content)}
                </div>
              `
                  )
                  .join('')
              : `
            <div class="empty-state" style="margin:auto; max-width:520px; border:none; background:transparent;">
              <h3>Ask Anything About Your Career or Code</h3>
              <p>Ask for technical explanations, mock interview questions, project feedback, or weekly roadmap coaching in English or हिंदी.</p>
            </div>
          `
          }
          ${
            state.loading.mentor
              ? `<div class="chat-bubble model"><span class="spinner"></span> Thinking...</div>`
              : ''
          }
        </div>

        <form id="mentor-form" class="mentor-input-bar">
          <input
            type="text"
            id="mentor-input"
            placeholder="${
              state.mentorLanguage === 'Hindi'
                ? 'अपना career, project या interview सवाल हिंदी या English में पूछें...'
                : 'Ask about your roadmap, technical concepts, projects, or interviews...'
            }"
            required
          />
          <button type="submit" class="btn btn-primary" ${state.loading.mentor ? 'disabled' : ''}>
            Send
          </button>
        </form>
      </div>
    </div>
  `;
}

function getCompanyEntry(companyId) {
  const saved = state.companiesTracker[companyId] || {};
  const company = PREDEFINED_COMPANIES.find((item) => item.id === companyId);
  return {
    role: typeof saved.role === 'string' && saved.role
      ? saved.role
      : (company?.jobTitle || ''),
    status: COMPANY_STATUSES.includes(saved.status) ? saved.status : 'Interested',
  };
}

function getCompanyStatusBadgeClass(status) {
  switch (status) {
    case 'Applied': return 'badge-amber';
    case 'Interview': return 'badge-interview';
    case 'Offer': return 'badge-emerald';
    case 'Rejected': return 'badge-rose';
    default: return 'badge-royal';
  }
}

function renderCompaniesSummaryHtml() {
  const counts = {
    total: PREDEFINED_COMPANIES.length,
    Interested: 0,
    Applied: 0,
    Interview: 0,
    Offer: 0,
  };

  for (const company of PREDEFINED_COMPANIES) {
    const { status } = getCompanyEntry(company.id);
    if (counts[status] !== undefined) counts[status] += 1;
  }

  return `
    <div class="kpi-card">
      <span class="kpi-label">Sample Roles</span>
      <div class="kpi-value">${counts.total}</div>
      <span class="kpi-meta">Curated role ideas</span>
    </div>
    <div class="kpi-card">
      <span class="kpi-label">Interested</span>
      <div class="kpi-value" style="color:var(--royal-400);">${counts.Interested}</div>
      <span class="kpi-meta">Roles shortlisted</span>
    </div>
    <div class="kpi-card">
      <span class="kpi-label">Applied</span>
      <div class="kpi-value" style="color:var(--amber);">${counts.Applied}</div>
      <span class="kpi-meta">Applications tracked</span>
    </div>
    <div class="kpi-card">
      <span class="kpi-label">Interviews / Offers</span>
      <div class="kpi-value" style="color:#67e8f9;">${counts.Interview + counts.Offer}</div>
      <span class="kpi-meta">${counts.Interview} interviews · ${counts.Offer} offers</span>
    </div>
  `;
}

function renderCompaniesGridHtml() {
  const query = state.companySearch.trim().toLowerCase();
  const filtered = PREDEFINED_COMPANIES.filter((company) => {
    const searchable = [company.name, company.jobTitle, company.location]
      .join(' ')
      .toLowerCase();
    return searchable.includes(query);
  });

  if (!filtered.length) {
    return `
      <div class="empty-state" style="grid-column:1 / -1;">
        <h3>No matching roles found</h3>
        <p>Try another company name, job title, or location.</p>
      </div>
    `;
  }

  return filtered.map((company) => {
    const entry = getCompanyEntry(company.id);
    return `
      <article class="card company-card" data-company-card="${company.id}">
        <div class="company-card-head">
          <div>
            <span class="badge badge-royal">Sample role idea</span>
            <h3 class="job-role-title">${escapeHtml(company.jobTitle)}</h3>
            <p class="job-company">${escapeHtml(company.name)}</p>
          </div>
          <span class="badge ${getCompanyStatusBadgeClass(entry.status)}" data-company-badge="${company.id}">
            ${escapeHtml(entry.status)}
          </span>
        </div>

        <p class="company-desc">${escapeHtml(company.description)}</p>
        <p class="job-location">⌖ ${escapeHtml(company.location)}</p>

        <div class="company-fields">
          <div class="form-group">
            <label for="company-status-${company.id}">Application Status</label>
            <select id="company-status-${company.id}" data-company-status="${company.id}">
              ${COMPANY_STATUSES.map((status) =>
                `<option value="${status}" ${entry.status === status ? 'selected' : ''}>${status}</option>`
              ).join('')}
            </select>
          </div>
        </div>

        <div class="company-card-footer">
          <span style="font-size:11.5px;color:var(--text-muted);">Official career portal</span>
          <a href="${escapeHtml(company.careersUrl)}"
             target="_blank"
             rel="noopener noreferrer"
             class="btn btn-secondary btn-sm">
            View Jobs ↗
          </a>
        </div>
      </article>
    `;
  }).join('');
}

function renderCompaniesView() {
  return `
    <div class="grid-4" id="companies-summary-grid">
      ${renderCompaniesSummaryHtml()}
    </div>

    <div class="card">
      <div class="companies-toolbar">
        <div class="companies-search-wrap">
          <label for="companies-search-input">Search Jobs & Companies</label>
          <input
            type="search"
            id="companies-search-input"
            value="${escapeHtml(state.companySearch)}"
            placeholder="Search Software Engineer, Google, TCS..."
          />
        </div>
        <p class="companies-note">
          These are sample role ideas, not verified live vacancies. Check the official career portal for current openings and eligibility. Application status is saved in this browser.
        </p>
      </div>
    </div>

    <div class="companies-grid" id="companies-grid">
      ${renderCompaniesGridHtml()}
    </div>
  `;
}

function attachCompaniesGridListeners() {
  document.querySelectorAll('[data-company-status]').forEach((select) => {
    select.addEventListener('change', () => {
      const id = select.dataset.companyStatus;
      const current = getCompanyEntry(id);
      const nextStatus = select.value;

      state.companiesTracker[id] = { ...current, status: nextStatus };
      saveCompaniesTrackerState(state.companiesTracker);

      const badge = document.querySelector(`[data-company-badge="${id}"]`);
      if (badge) {
        badge.className = `badge ${getCompanyStatusBadgeClass(nextStatus)}`;
        badge.textContent = nextStatus;
      }

      const summaryGrid = el('companies-summary-grid');
      if (summaryGrid) {
        summaryGrid.innerHTML = renderCompaniesSummaryHtml();
      }

      if (typeof showToast === 'function') {
        showToast('Application status updated');
      }
    });
  });
}

function renderProfileView() {
  const u = state.user || {};
  return `
    <div class="card" style="max-width:740px;">
      <div class="card-header">
        <div>
          <h3 class="card-title">Student Profile &amp; Preferences</h3>
          <p class="card-subtitle">Saved securely in MongoDB and shared across your dashboard, roadmap, and AI Mentor</p>
        </div>
      </div>

      <form id="profile-form">
        <div class="form-row-2">
          <div class="form-group">
            <label for="prof-name">Full Name</label>
            <input type="text" id="prof-name" value="${escapeHtml(u.name || '')}" required />
          </div>
          <div class="form-group">
            <label for="prof-college">College / Institution</label>
            <input type="text" id="prof-college" value="${escapeHtml(u.college || '')}" placeholder="e.g., VIT Vellore" />
          </div>
        </div>

        <div class="form-row-2">
          <div class="form-group">
            <label for="prof-goal">Target Career Goal</label>
            <input type="text" id="prof-goal" list="career-roles-datalist" value="${escapeHtml(u.careerGoal || '')}" />
          </div>
          <div class="form-group">
            <label for="prof-level">Experience Level</label>
            <select id="prof-level">
              ${['Beginner', 'Intermediate', 'Advanced']
                .map((l) => `<option value="${l}" ${u.experienceLevel === l ? 'selected' : ''}>${l}</option>`)
                .join('')}
            </select>
          </div>
        </div>

        <div class="form-row-2">
          <div class="form-group">
            <label for="prof-lang">Preferred AI Mentor Language</label>
            <select id="prof-lang">
              <option value="English" ${u.preferredLanguage === 'English' ? 'selected' : ''}>English</option>
              <option value="Hindi" ${u.preferredLanguage === 'Hindi' ? 'selected' : ''}>Hindi (हिंदी)</option>
            </select>
          </div>
          <div class="form-group">
            <label for="prof-email">Email (Read-Only)</label>
            <input type="email" id="prof-email" value="${escapeHtml(u.email || '')}" disabled />
          </div>
        </div>

        <div class="form-group">
          <label for="prof-skills">Current Skills (comma-separated)</label>
          <input type="text" id="prof-skills" value="${escapeHtml((u.currentSkills || []).join(', '))}" placeholder="HTML, CSS, JavaScript, Git" />
        </div>

        <button type="submit" class="btn btn-primary">Save Profile Changes</button>
      </form>
    </div>
  `;
}

/* ==================== VIEW EVENT HANDLERS ==================== */

function attachViewListeners() {
  document.querySelectorAll('[data-go-view]').forEach((btn) => {
    btn.addEventListener('click', () => setActiveView(btn.dataset.goView));
  });

  // Analyzer listeners
  document.querySelectorAll('[data-pick-role]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.analyzerForm.careerGoal = btn.dataset.pickRole;
      renderCurrentView();
    });
  });

  const goalInput = el('analyzer-goal-input');
  if (goalInput) {
    goalInput.addEventListener('input', (e) => {
      state.analyzerForm.careerGoal = e.target.value;
    });
  }

  document.querySelectorAll('[data-pick-level]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.analyzerForm.experienceLevel = btn.dataset.pickLevel;
      renderCurrentView();
    });
  });

  const addSkillFromInput = () => {
    const input = el('skill-chip-input');
    if (!input) return;
    const raw = input.value
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!raw.length) return;
    for (const s of raw) {
      if (!state.analyzerForm.skills.some((x) => x.toLowerCase() === s.toLowerCase())) {
        state.analyzerForm.skills.push(s);
      }
    }
    input.value = '';
    renderCurrentView();
  };

  const skillInput = el('skill-chip-input');
  if (skillInput) {
    skillInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ',') {
        e.preventDefault();
        addSkillFromInput();
      }
    });
  }
  el('add-skill-btn')?.addEventListener('click', addSkillFromInput);

  document.querySelectorAll('[data-remove-skill]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.removeSkill);
      state.analyzerForm.skills.splice(idx, 1);
      renderCurrentView();
    });
  });

  document.querySelectorAll('[data-quick-skill]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sk = btn.dataset.quickSkill;
      if (!state.analyzerForm.skills.some((x) => x.toLowerCase() === sk.toLowerCase())) {
        state.analyzerForm.skills.push(sk);
        renderCurrentView();
      }
    });
  });

  el('analyzer-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const goal = (el('analyzer-goal-input')?.value || '').trim();
    if (!goal) {
      showToast('Please select or enter a target career goal.', 'error');
      return;
    }

    state.loading.analyze = true;
    renderCurrentView();
    try {
      const res = await api.analyzeSkills({
        careerGoal: goal,
        existingSkills: state.analyzerForm.skills,
        experienceLevel: state.analyzerForm.experienceLevel,
      });
      state.latestAnalysis = res.analysis;
      state.user.careerGoal = goal;
      state.user.experienceLevel = state.analyzerForm.experienceLevel;
      state.user.currentSkills = [...state.analyzerForm.skills];
      syncUserHeader();
      showToast('Skill gap analysis complete!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      state.loading.analyze = false;
      renderCurrentView();
    }
  });

  el('generate-roadmap-from-analysis-btn')?.addEventListener('click', async () => {
    await triggerGenerateRoadmap(true);
  });

  el('generate-roadmap-btn')?.addEventListener('click', async () => {
    await triggerGenerateRoadmap(false);
  });

  // Roadmap step status toggles
  document.querySelectorAll('[data-step-status]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const { roadmapId, stepId, stepStatus } = btn.dataset;
      try {
        const res = await api.updateRoadmapStep(roadmapId, stepId, { status: stepStatus });
        state.roadmap = res.roadmap;
        state.roadmapProgress = res.progress;
        showToast(res.message, 'success');
        renderCurrentView();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  // Projects listeners
  el('generate-projects-btn')?.addEventListener('click', async () => {
    state.loading.projects = true;
    renderCurrentView();
    try {
      const res = await api.recommendProjects({});
      state.projectRec = res.recommendation;
      showToast('Portfolio projects generated!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      state.loading.projects = false;
      renderCurrentView();
    }
  });

  document.querySelectorAll('[data-project-status]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const { recId, projectId, projectStatus } = btn.dataset;
      try {
        const res = await api.updateProjectStatus(recId, projectId, projectStatus);
        state.projectRec = res.recommendation;
        showToast(res.message, 'success');
        renderCurrentView();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  if (state.currentView === "portfolio-maker") attachPortfolioMakerListeners(state, renderCurrentView);

  // Mentor listeners
  document.querySelectorAll('[data-mentor-lang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.mentorLanguage = btn.dataset.mentorLang;
      renderCurrentView();
    });
  });

  document.querySelectorAll('[data-starter-prompt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const input = el('mentor-input');
      if (input) {
        input.value = btn.dataset.starterPrompt;
        input.focus();
      }
    });
  });

  el('clear-mentor-btn')?.addEventListener('click', async () => {
    try {
      await api.clearMentorHistory();
      state.mentorMessages = [];
      showToast('Conversation cleared.', 'info');
      renderCurrentView();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  el('mentor-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = el('mentor-input');
    const message = (input?.value || '').trim();
    if (!message) return;

    state.mentorMessages.push({ role: 'user', content: message, language: state.mentorLanguage });
    state.loading.mentor = true;
    renderCurrentView();
    scrollMentorToBottom();

    try {
      const res = await api.sendMentorMessage({
        message,
        language: state.mentorLanguage,
      });
      state.mentorMessages = res.messages;
    } catch (err) {
      state.mentorMessages.pop();
      showToast(err.message, 'error');
    } finally {
      state.loading.mentor = false;
      renderCurrentView();
      scrollMentorToBottom();
    }
  });

  if (state.currentView === 'mentor') {
    scrollMentorToBottom();
  }

  // Companies Tracker listeners
  const companySearchInput = el('companies-search-input');
  if (companySearchInput) {
    companySearchInput.addEventListener('input', (e) => {
      state.companySearch = e.target.value;
      const grid = el('companies-grid');
      if (grid) {
        grid.innerHTML = renderCompaniesGridHtml();
        attachCompaniesGridListeners();
      }
    });
    attachCompaniesGridListeners();
  }

  // Profile form
  el('profile-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await api.updateProfile({
        name: el('prof-name').value.trim(),
        college: el('prof-college').value.trim(),
        careerGoal: el('prof-goal').value.trim(),
        experienceLevel: el('prof-level').value,
        preferredLanguage: el('prof-lang').value,
        currentSkills: el('prof-skills').value,
      });
      state.user = res.user;
      state.mentorLanguage = res.user.preferredLanguage || 'English';
      syncUserHeader();
      showToast('Profile saved to MongoDB.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

function scrollMentorToBottom() {
  const box = el('mentor-messages');
  if (box) {
    box.scrollTop = box.scrollHeight;
  }
}

async function triggerGenerateRoadmap(switchToRoadmapView) {
  state.loading.roadmap = true;
  renderCurrentView();
  try {
    const res = await api.generateRoadmap({
      analysisId: state.latestAnalysis?._id,
    });
    state.roadmap = res.roadmap;
    state.roadmapProgress = res.progress;
    showToast('Personalized learning roadmap created!', 'success');
    if (switchToRoadmapView) {
      state.loading.roadmap = false;
      setActiveView('roadmap');
      return;
    }
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    state.loading.roadmap = false;
    renderCurrentView();
  }
}

/* ==================== AUTH & BOOTSTRAP ==================== */

function setupAuthListeners() {
  document.querySelectorAll('[data-auth-tab]').forEach((tab) => {
    tab.addEventListener('click', () => {
      const target = tab.dataset.authTab;
      document.querySelectorAll('[data-auth-tab]').forEach((t) =>
        t.classList.toggle('active', t.dataset.authTab === target)
      );
      el('login-form').classList.toggle('hidden', target !== 'login');
      el('register-form').classList.toggle('hidden', target !== 'register');
      el('login-error').classList.add('hidden');
      el('register-error').classList.add('hidden');
    });
  });

  el('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errBox = el('login-error');
    const btn = el('login-submit-btn');
    errBox.classList.add('hidden');
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> Signing in...';

    try {
      const res = await api.login({
        email: el('login-email').value.trim(),
        password: el('login-password').value,
      });
      setStoredToken(res.token);
      state.user = res.user;
      showAppShell();
      setActiveView('dashboard');
      showToast(`Welcome back, ${res.user.name}!`, 'success');
    } catch (err) {
      errBox.textContent = err.message;
      errBox.classList.remove('hidden');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Sign In to Dashboard';
    }
  });

  el('register-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errBox = el('register-error');
    const btn = el('register-submit-btn');
    errBox.classList.add('hidden');
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> Creating account...';

    try {
      const res = await api.register({
        name: el('reg-name').value.trim(),
        college: el('reg-college').value.trim(),
        email: el('reg-email').value.trim(),
        password: el('reg-password').value,
        experienceLevel: el('reg-level').value,
        careerGoal: el('reg-goal').value.trim(),
      });
      setStoredToken(res.token);
      state.user = res.user;
      showAppShell();
      setActiveView('dashboard');
      showToast('Account created successfully!', 'success');
    } catch (err) {
      errBox.textContent = err.message;
      errBox.classList.remove('hidden');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Create Account';
    }
  });
}

function setupShellListeners() {
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => setActiveView(btn.dataset.view));
  });

  el('logout-btn').addEventListener('click', () => {
    clearStoredToken();
    state.user = null;
    state.dashboard = null;
    state.latestAnalysis = null;
    state.roadmap = null;
    state.projectRec = null;
    state.mentorMessages = [];
    showAuthView();
    showToast('Signed out safely.', 'info');
  });

  el('open-sidebar-btn').addEventListener('click', openMobileSidebar);
  el('close-sidebar-btn').addEventListener('click', closeMobileSidebar);
  el('sidebar-backdrop').addEventListener('click', closeMobileSidebar);

  window.addEventListener('skillbridge:unauthorized', () => {
    state.user = null;
    showAuthView();
    showToast('Session expired. Please sign in again.', 'error');
  });
}

async function bootstrap() {
  setupAuthListeners();
  setupShellListeners();
  await fetchHealth();

  const token = getStoredToken();
  if (!token) {
    showAuthView();
    return;
  }

  try {
    const res = await api.getMe();
    state.user = res.user;
    showAppShell();
    setActiveView('dashboard');
  } catch {
    clearStoredToken();
    showAuthView();
  }
}

bootstrap();
