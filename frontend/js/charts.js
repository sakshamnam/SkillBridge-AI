import { escapeHtml } from './ui.js';

export const renderRadialGauge = ({ value = 0, label = 'Match', sublabel = '', size = 148 }) => {
  const safeVal = Math.max(0, Math.min(100, Number(value) || 0));
  const strokeWidth = 11;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (safeVal / 100) * circumference;

  const strokeColor =
    safeVal >= 75 ? '#10B981' : safeVal >= 45 ? '#3B82F6' : '#F59E0B';

  return `
    <div style="position:relative; width:${size}px; height:${size}px; flex-shrink:0;">
      <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="transform:rotate(-90deg);">
        <circle
          cx="${size / 2}"
          cy="${size / 2}"
          r="${radius}"
          fill="none"
          stroke="rgba(148,163,184,0.14)"
          stroke-width="${strokeWidth}"
        />
        <circle
          cx="${size / 2}"
          cy="${size / 2}"
          r="${radius}"
          fill="none"
          stroke="${strokeColor}"
          stroke-width="${strokeWidth}"
          stroke-linecap="round"
          stroke-dasharray="${circumference}"
          stroke-dashoffset="${offset}"
          style="transition: stroke-dashoffset 0.5s ease;"
        />
      </svg>
      <div style="position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center;">
        <span style="font-family:var(--font-display); font-size:28px; font-weight:800; color:#F8FAFC;">${safeVal}%</span>
        <span style="font-size:11.5px; color:#94A3B8; font-weight:600;">${escapeHtml(label)}</span>
        ${sublabel ? `<span style="font-size:10.5px; color:#64748B;">${escapeHtml(sublabel)}</span>` : ''}
      </div>
    </div>
  `;
};

export const renderScoreBars = (breakdown) => {
  if (!breakdown) {
    return '<p style="font-size:13px;">Run a Skill Gap Analysis to see weighted sub-scores.</p>';
  }

  const rows = [
    { label: 'Core Role Skills (50% weight)', value: breakdown.coreSkillsScore ?? 0, tone: '' },
    { label: 'Tools & Ecosystem (30% weight)', value: breakdown.toolsAndEcosystemScore ?? 0, tone: 'emerald' },
    { label: 'Experience Alignment (20% weight)', value: breakdown.experienceAlignmentScore ?? 0, tone: 'amber' },
  ];

  return `
    <div>
      ${rows
        .map(
          (row) => `
          <div class="bar-row">
            <div class="bar-row-head">
              <span style="color:var(--text-secondary);">${escapeHtml(row.label)}</span>
              <strong style="font-family:var(--font-mono); color:var(--text-primary);">${row.value}%</strong>
            </div>
            <div class="bar-track">
              <div class="bar-fill ${row.tone}" style="width:${Math.max(0, Math.min(100, row.value))}%"></div>
            </div>
          </div>
        `
        )
        .join('')}
      ${
        breakdown.formulaSummary
          ? `<div style="margin-top:10px; padding:9px 12px; border-radius:8px; background:var(--bg-input); border:1px solid var(--border-subtle); font-family:var(--font-mono); font-size:11.5px; color:var(--royal-400);">${escapeHtml(breakdown.formulaSummary)}</div>`
          : ''
      }
    </div>
  `;
};

export const renderDonutChart = ({ completed = 0, inProgress = 0, pending = 0 }) => {
  const total = completed + inProgress + pending;
  const size = 134;
  const strokeWidth = 14;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  if (total === 0) {
    return `
      <div style="display:flex; align-items:center; gap:18px;">
        <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
          <circle cx="${size / 2}" cy="${size / 2}" r="${radius}" fill="none" stroke="rgba(148,163,184,0.14)" stroke-width="${strokeWidth}" />
        </svg>
        <div style="font-size:13px; color:var(--text-muted);">No roadmap generated yet.</div>
      </div>
    `;
  }

  const segments = [
    { label: 'Completed', count: completed, color: '#10B981' },
    { label: 'In Progress', count: inProgress, color: '#F59E0B' },
    { label: 'Pending', count: pending, color: '#3B82F6' },
  ];

  let accumulated = 0;
  const circles = segments
    .filter((s) => s.count > 0)
    .map((seg) => {
      const length = (seg.count / total) * circumference;
      const dashOffset = -accumulated;
      accumulated += length;
      return `
        <circle
          cx="${size / 2}"
          cy="${size / 2}"
          r="${radius}"
          fill="none"
          stroke="${seg.color}"
          stroke-width="${strokeWidth}"
          stroke-dasharray="${length} ${circumference - length}"
          stroke-dashoffset="${dashOffset}"
        />
      `;
    })
    .join('');

  const pct = Math.round((completed / total) * 100);

  return `
    <div style="display:flex; align-items:center; gap:20px; flex-wrap:wrap;">
      <div style="position:relative; width:${size}px; height:${size}px; flex-shrink:0;">
        <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="transform:rotate(-90deg);">
          <circle cx="${size / 2}" cy="${size / 2}" r="${radius}" fill="none" stroke="rgba(148,163,184,0.12)" stroke-width="${strokeWidth}" />
          ${circles}
        </svg>
        <div style="position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center;">
          <strong style="font-family:var(--font-display); font-size:22px;">${pct}%</strong>
          <span style="font-size:11px; color:var(--text-muted);">Done</span>
        </div>
      </div>
      <div style="display:grid; gap:8px; font-size:12.5px;">
        ${segments
          .map(
            (s) => `
          <div style="display:flex; align-items:center; gap:8px;">
            <span style="width:10px; height:10px; border-radius:3px; background:${s.color}; display:inline-block;"></span>
            <span style="color:var(--text-secondary); min-width:82px;">${s.label}</span>
            <strong style="font-family:var(--font-mono); color:var(--text-primary);">${s.count}</strong>
          </div>
        `
          )
          .join('')}
      </div>
    </div>
  `;
};

export const renderMatchTrend = (points = []) => {
  if (!points.length) {
    return '<p style="font-size:13px;">Run multiple skill analyses over time to track your readiness growth.</p>';
  }

  return `
    <div style="display:grid; gap:10px;">
      ${points
        .map((pt) => {
          const dateLabel = new Date(pt.date).toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short',
          });
          return `
            <div class="bar-row" style="margin-bottom:4px;">
              <div class="bar-row-head">
                <span style="color:var(--text-secondary);">${escapeHtml(pt.careerGoal)} <span style="color:var(--text-muted);">(${dateLabel})</span></span>
                <strong style="font-family:var(--font-mono);">${pt.matchPercentage}%</strong>
              </div>
              <div class="bar-track">
                <div class="bar-fill" style="width:${pt.matchPercentage}%"></div>
              </div>
            </div>
          `;
        })
        .join('')}
    </div>
  `;
};
