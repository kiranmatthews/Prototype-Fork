export const LANGUAGES = {
  en: 'English', ja: '日本語', fr: 'Français', de: 'Deutsch', es: 'Español',
  'pt-BR': 'Português (Brasil)', ko: '한국어', 'zh-Hans': '简体中文',
} as const;
export type GameLanguage = keyof typeof LANGUAGES;
export const languageCodes = Object.keys(LANGUAGES) as GameLanguage[];
const storageKey = 'solProtoLanguage';
const supported = (value: unknown): value is GameLanguage =>
  typeof value === 'string' && Object.prototype.hasOwnProperty.call(LANGUAGES, value);

export function preferredLanguage(saved: unknown, preferred: readonly string[]): GameLanguage {
  if (supported(saved)) return saved;
  for (const tag of preferred) {
    if (!tag) continue;
    const [base, ...parts] = tag.toLowerCase().split('-');
    if (base === 'pt') return 'pt-BR';
    if (base === 'zh') {
      if (parts.includes('hans') || !parts.some(p => ['hant', 'tw', 'hk', 'mo'].includes(p))) return 'zh-Hans';
    } else if (supported(base)) return base;
  }
  return 'en';
}

// Only the game and its production-menu preview opt into the player's setting.
const gameDocument = typeof document === 'undefined' || !!document.documentElement?.hasAttribute?.('data-game-localization');

function initialLanguage(): GameLanguage {
  if (!gameDocument) return 'en';
  let saved: string | null = null;
  try { saved = localStorage.getItem(storageKey); } catch { /* storage is optional */ }
  return preferredLanguage(saved, typeof navigator === 'undefined' ? [] : navigator.languages ?? [navigator.language]);
}
let current = initialLanguage();
const listeners = new Set<() => void>();
export const getLanguage = (): GameLanguage => current;
function updateDocument(): void {
  if (typeof document === 'undefined' || !document.documentElement) return;
  document.documentElement.lang = current;
  if (!gameDocument) document.documentElement.translate = false;
}
updateDocument();

export function setLanguage(language: GameLanguage): void {
  if (!gameDocument || !supported(language)) return;
  try { localStorage.setItem(storageKey, language); } catch { /* keep the choice for this session */ }
  if (language === current) return;
  current = language;
  updateDocument();
  for (const refresh of listeners) refresh();
}

export function onLanguageChange(refresh: () => void): () => void {
  listeners.add(refresh);
  return () => { listeners.delete(refresh); };
}
