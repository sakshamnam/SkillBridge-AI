import { API_BASE_URL } from './config.js';

const TOKEN_KEY = 'skillbridge_auth_token';

export const getStoredToken = () => localStorage.getItem(TOKEN_KEY) || '';
export const setStoredToken = (token) => localStorage.setItem(TOKEN_KEY, token);
export const clearStoredToken = () => localStorage.removeItem(TOKEN_KEY);

export class ApiError extends Error {
  constructor(message, status, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request(endpoint, options = {}) {
  const token = getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
    });
  } catch (networkErr) {
    throw new ApiError(
      `Cannot reach SkillBridge backend at ${API_BASE_URL}. Ensure the server is running on port 5001.`,
      0,
      'NETWORK_ERROR'
    );
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const message = data?.message || `Request failed with status ${response.status}`;
    const code = data?.code || 'API_ERROR';
    if (response.status === 401 && endpoint !== '/auth/login' && endpoint !== '/auth/register') {
      clearStoredToken();
      window.dispatchEvent(new CustomEvent('skillbridge:unauthorized'));
    }
    throw new ApiError(message, response.status, code);
  }

  return data;
}

export const api = {
  health: () => request('/health', { method: 'GET' }),

  register: (payload) =>
    request('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) =>
    request('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  getMe: () => request('/auth/me', { method: 'GET' }),
  updateProfile: (payload) =>
    request('/auth/profile', { method: 'PUT', body: JSON.stringify(payload) }),

  getDashboard: () => request('/dashboard', { method: 'GET' }),

  analyzeSkills: (payload) =>
    request('/analysis/analyze', { method: 'POST', body: JSON.stringify(payload) }),
  getLatestAnalysis: () => request('/analysis/latest', { method: 'GET' }),
  getAnalysisHistory: () => request('/analysis/history', { method: 'GET' }),

  generateRoadmap: (payload = {}) =>
    request('/roadmap/generate', { method: 'POST', body: JSON.stringify(payload) }),
  getCurrentRoadmap: () => request('/roadmap/current', { method: 'GET' }),
  updateRoadmapStep: (roadmapId, stepId, payload) =>
    request(`/roadmap/${roadmapId}/steps/${stepId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getProgress: () => request('/progress', { method: 'GET' }),

  recommendProjects: (payload = {}) =>
    request('/projects/recommend', { method: 'POST', body: JSON.stringify(payload) }),
  getProjects: () => request('/projects', { method: 'GET' }),
  updateProjectStatus: (recId, projectId, status) =>
    request(`/projects/${recId}/items/${projectId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  generatePortfolio: (payload) => request('/portfolio/generate', { method: 'POST', body: JSON.stringify(payload) }),

  getMentorHistory: () => request('/mentor/history', { method: 'GET' }),
  sendMentorMessage: (payload) =>
    request('/mentor/chat', { method: 'POST', body: JSON.stringify(payload) }),
  clearMentorHistory: () => request('/mentor/history', { method: 'DELETE' }),
};
