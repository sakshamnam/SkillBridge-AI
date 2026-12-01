import { api } from './api.js';
import { escapeHtml, showToast } from './ui.js';

export function buildPortfolioDocument(p) {
  const safe = (v) => escapeHtml(String(v || ''));
  const skills = (p.skills || []).map(s => `<span>${safe(s)}</span>`).join('');
  const projects = (p.projects || []).map(x => `<article><h3>${safe(x.title)}</h3><p>${safe(x.description)}</p><small>${safe(x.technologies)}</small></article>`).join('');
  const link = (url, label) => /^https?:\/\//i.test(url || '') ? `<a href="${safe(url)}" target="_blank" rel="noopener noreferrer">${label}</a>` : '';
  const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email || '') ? `<a href="mailto:${safe(p.email)}">Email</a>` : '';

  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${safe(p.name)} | Portfolio</title><style>
  *{box-sizing:border-box}body{margin:0;background:#0b1020;color:#e8edff;font:16px/1.7 Arial,sans-serif}main{max-width:950px;margin:auto;padding:55px 24px}.hero{padding:45px 0;border-bottom:1px solid #29334d}.tag{color:#67e8f9;letter-spacing:3px}.hero h1{font-size:clamp(38px,7vw,66px);line-height:1.1}.hero h2{color:#a5b4fc;font-weight:500}.muted{color:#aab5cc}.section{padding:30px 0;border-bottom:1px solid #29334d}.skills{display:flex;flex-wrap:wrap;gap:10px}.skills span{background:#17233e;border:1px solid #344568;border-radius:30px;padding:6px 14px;color:#a5eaff}article{background:#121c32;border:1px solid #293a5d;padding:20px;border-radius:14px;margin:14px 0}article small{color:#67e8f9}a{color:#67e8f9;margin-right:18px}footer{padding:25px 0;color:#8995ad}
  </style></head><body><main><header class="hero"><div class="tag">DEVELOPER PORTFOLIO</div><h1>${safe(p.name)}</h1><h2>${safe(p.headline || p.tagline)}</h2><p class="muted">${safe(p.about || p.bio)}</p><p>${link(p.github,'GitHub')}${link(p.linkedin,'LinkedIn')}${email}</p></header>
  <section class="section"><h2>Skills</h2><div class="skills">${skills}</div></section>
  <section class="section"><h2>Projects</h2>${projects || '<p>No projects added yet.</p>'}</section>
  <section class="section"><h2>Education</h2><p>${safe(p.education)}</p></section>
  ${p.experience ? `<section class="section"><h2>Experience</h2><p>${safe(p.experience)}</p></section>` : ''}
  <footer>Created with SkillBridge AI · ${safe(p.name)}</footer></main></body></html>`;
}

export function renderPortfolioMakerView(state) {
  const p = state.portfolio;
  return `<div class="card"><div class="card-header"><div><h3 class="card-title">AI Portfolio Maker</h3><p class="card-subtitle">Enter your details and generate a personal developer website with Gemini.</p></div><span class="badge badge-royal">Gemini AI</span></div>
  <form id="portfolio-form">
  <div class="form-row-2">
  <div class="form-group"><label>Full Name *</label><input id="pm-name" required maxlength="100" value="${escapeHtml(state.user?.name || '')}" placeholder="Your name"></div>
  <div class="form-group"><label>Professional Headline *</label><input id="pm-headline" required maxlength="160" placeholder="Aspiring Full Stack Developer"></div></div>
  <div class="form-group"><label>About You *</label><textarea id="pm-bio" required rows="3" maxlength="1200" placeholder="Write a short professional introduction..."></textarea></div>
  <div class="form-group"><label>Skills</label><input id="pm-skills" value="${escapeHtml((state.user?.currentSkills || []).join(', '))}" placeholder="HTML, CSS, JavaScript, React"></div>
  <div class="form-row-2"><div class="form-group"><label>Education</label><textarea id="pm-education" rows="2" placeholder="Degree, college, year"></textarea></div><div class="form-group"><label>Experience (optional)</label><textarea id="pm-experience" rows="2" placeholder="Internship or experience"></textarea></div></div>
  <div class="form-group"><label>Projects (one per line)</label><textarea id="pm-projects" rows="4" placeholder="Project name — description — technologies"></textarea></div>
  <div class="form-row-2"><div class="form-group"><label>GitHub URL</label><input id="pm-github" type="url" placeholder="https://github.com/username"></div><div class="form-group"><label>LinkedIn URL</label><input id="pm-linkedin" type="url" placeholder="https://linkedin.com/in/username"></div></div>
  <div class="form-group"><label>Contact Email</label><input id="pm-email" type="email" placeholder="you@example.com"></div>
  <button class="btn btn-primary" id="pm-generate-btn" type="submit">✦ Generate My Portfolio</button></form></div>
  ${p ? `<div class="card"><div class="card-header"><div><h3 class="card-title">Live Portfolio Preview</h3></div><button class="btn btn-primary btn-sm" id="pm-download-btn" type="button">↓ Download Portfolio</button></div><iframe title="Portfolio preview" sandbox="" srcdoc="${escapeHtml(buildPortfolioDocument(p))}" style="width:100%;height:650px;border:1px solid var(--border-subtle);border-radius:12px;background:white"></iframe></div>` : ''}`;
}

export function attachPortfolioMakerListeners(state, rerender) {
  document.getElementById('portfolio-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('pm-generate-btn');
    btn.disabled = true;
    btn.textContent = 'Generating with Gemini...';
    const value = id => document.getElementById(id)?.value.trim() || '';
    const payload = {
      name: value('pm-name'), headline: value('pm-headline'), bio: value('pm-bio'),
      skills: value('pm-skills'), education: value('pm-education'),
      experience: value('pm-experience'), projects: value('pm-projects'),
      github: value('pm-github'), linkedin: value('pm-linkedin'), email: value('pm-email'),
    };
    try {
      const result = await api.generatePortfolio(payload);
      state.portfolio = { ...payload, ...result.portfolio };
      showToast('Portfolio generated successfully!', 'success');
      rerender();
    } catch (err) {
      showToast(err.message, 'error');
      btn.disabled = false;
      btn.textContent = '✦ Generate My Portfolio';
    }
  });

  document.getElementById('pm-download-btn')?.addEventListener('click', () => {
    if (!state.portfolio) return;
    const blob = new Blob([buildPortfolioDocument(state.portfolio)], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'my-portfolio.html';
    a.click();
    URL.revokeObjectURL(url);
  });
}
