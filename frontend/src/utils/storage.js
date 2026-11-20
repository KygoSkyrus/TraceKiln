const TOKEN_KEY = 'tcm_token';
const PROJECT_KEY = 'tcm_project';
const THEME_KEY = 'tcm_theme';

export const storage = {
  getToken: () => localStorage.getItem(TOKEN_KEY),
  setToken: (token) => localStorage.setItem(TOKEN_KEY, token),
  clearToken: () => localStorage.removeItem(TOKEN_KEY),
  getProject: () => localStorage.getItem(PROJECT_KEY),
  setProject: (id) => localStorage.setItem(PROJECT_KEY, String(id)),
  getTheme: () => localStorage.getItem(THEME_KEY),
  setTheme: (theme) => localStorage.setItem(THEME_KEY, theme),
};
