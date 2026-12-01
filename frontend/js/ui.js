export const escapeHtml = (str) => {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

export const showToast = (message, type = 'info') => {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.remove();
  }, 4200);
};

export const formatMarkdown = (rawText) => {
  const escaped = escapeHtml(rawText || '');

  // Extract fenced code blocks safely
  const codeBlocks = [];
  let text = escaped.replace(/```(?:\w+)?\n?([\s\S]*?)```/g, (_, code) => {
    const idx = codeBlocks.length;
    codeBlocks.push(`<pre><code>${code.trim()}</code></pre>`);
    return `__CODE_BLOCK_${idx}__`;
  });

  // Inline code & bold
  text = text.replace(/`([^`]+)`/g, '<code>$1</code>');
  text = text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');

  const lines = text.split('\n');
  const htmlParts = [];
  let inList = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (/^[-*•]\s+/.test(trimmed)) {
      if (!inList) {
        htmlParts.push('<ul>');
        inList = true;
      }
      htmlParts.push(`<li>${trimmed.replace(/^[-*•]\s+/, '')}</li>`);
    } else if (/^\d+\.\s+/.test(trimmed)) {
      if (!inList) {
        htmlParts.push('<ul>');
        inList = true;
      }
      htmlParts.push(`<li>${trimmed.replace(/^\d+\.\s+/, '')}</li>`);
    } else {
      if (inList) {
        htmlParts.push('</ul>');
        inList = false;
      }
      if (trimmed) {
        htmlParts.push(`<p>${trimmed}</p>`);
      }
    }
  }
  if (inList) htmlParts.push('</ul>');

  let finalHtml = htmlParts.join('');
  codeBlocks.forEach((block, idx) => {
    finalHtml = finalHtml.replace(`__CODE_BLOCK_${idx}__`, block);
  });

  return finalHtml;
};

export const renderConfigAlert = (health) => {
  if (!health) {
    return `
      <div class="alert-banner error">
        <span>Backend API is unreachable. Start the Node server on port 5001 to load live data.</span>
      </div>
    `;
  }

  const missing = [];
  if (!health.dbConnected) missing.push('MongoDB connection (MONGODB_URI)');
  if (!health.config?.geminiConfigured) missing.push('GEMINI_API_KEY');

  if (!missing.length) return '';

  return `
    <div class="alert-banner">
      <span><strong>Configuration Required:</strong> ${escapeHtml(missing.join(' & '))} missing or disconnected in backend <code>.env</code>. AI/DB actions will return a configuration notice until set.</span>
    </div>
  `;
};
