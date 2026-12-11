import ja from './messages/ja.json';
import fr from './messages/fr.json';
import de from './messages/de.json';
import es from './messages/es.json';
import ptBR from './messages/pt-BR.json';
import ko from './messages/ko.json';
import zhHans from './messages/zh-Hans.json';
import { getLanguage, onLanguageChange, type GameLanguage } from './locale';

export { getLanguage, LANGUAGES, languageCodes, onLanguageChange, setLanguage } from './locale';
export type { GameLanguage } from './locale';

export type Message = keyof typeof ja;
type Values = Readonly<Record<string, string | number>>;
const catalogs: Record<Exclude<GameLanguage, 'en'>, Record<Message, string>> = {
  ja, fr, de, es, 'pt-BR': ptBR, ko, 'zh-Hans': zhHans,
};
const keys = new Map(Object.keys(ja).map(key => [key.toLowerCase(), key as Message]));

/** Data-driven names (including user-authored levels) retain their source text if unlisted. */
export function label(source: string): string {
  const language = getLanguage();
  if (language === 'en') return source;
  const key = keys.get(source.toLowerCase());
  if (!key) return source;
  const value = catalogs[language][key];
  const words = source.replace(/\{\w+\}/g, '');
  // Preserve authored headline casing without changing interpolation or input tokens.
  return /[A-Z]/.test(words) && words === words.toUpperCase()
    ? value.replace(/\{\w+\}|[^{}]+/g, part => part.startsWith('{') ? part : part.toLocaleUpperCase(language))
    : value;
}

/** Keep a persistent plain-text control in the selected language. */
export function bindLabel(element: HTMLElement, source: string): () => void {
  const refresh = () => { element.textContent = label(source); };
  refresh();
  return onLanguageChange(refresh);
}

/** English source messages are also the offline fallback. Named slots can move in translation. */
export function t(source: Message, values?: Values): string {
  const translated = label(source);
  return values ? translated.replace(/\{(\w+)\}/g, (token, key: string) =>
    Object.prototype.hasOwnProperty.call(values, key) ? String(values[key]) : token) : translated;
}
