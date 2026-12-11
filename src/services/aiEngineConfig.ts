const GEMINI_KEY_STORAGE = 'arena_gemini_api_key_v1';

export function getStoredGeminiApiKey(): string {
  try {
    const envKey = (import.meta as unknown as { env?: Record<string, string | undefined> }).env
      ?.VITE_GEMINI_API_KEY;
    if (envKey && envKey.trim().length > 0) return envKey.trim();
    if (typeof window !== 'undefined') {
      return window.localStorage.getItem(GEMINI_KEY_STORAGE)?.trim() ?? '';
    }
  } catch {
    // Ignore storage access errors
  }
  return '';
}

export function setStoredGeminiApiKey(key: string): void {
  try {
    if (typeof window === 'undefined') return;
    const clean = key.trim();
    if (clean) {
      window.localStorage.setItem(GEMINI_KEY_STORAGE, clean);
    } else {
      window.localStorage.removeItem(GEMINI_KEY_STORAGE);
    }
  } catch {
    // Ignore storage access errors
  }
}

export function hasCustomGeminiApiKey(): boolean {
  return getStoredGeminiApiKey().length > 10;
}
