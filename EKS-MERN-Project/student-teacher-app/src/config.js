// Runtime config injected via public/env-config.js takes precedence over build-time env vars.
export const API_BASE_URL =
  (typeof window !== 'undefined' &&
    window.__ENV__ &&
    window.__ENV__.REACT_APP_API_BASE_URL) ||
  process.env.REACT_APP_API_BASE_URL ||
  '/backend';
