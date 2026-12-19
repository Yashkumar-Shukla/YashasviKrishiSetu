import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { en } from './en';
import { hi } from './hi';
import { CROP_HI } from '../lib/constants';

export type Lang = 'en' | 'hi';
const dicts: Record<Lang, Record<string, string>> = { en, hi };

interface I18n {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
  crop: (name: string) => string;
}

const Ctx = createContext<I18n | null>(null);
const STORAGE_KEY = 'yks.lang';

function initialLang(): Lang {
  try {
    const s = localStorage.getItem(STORAGE_KEY);
    if (s === 'en' || s === 'hi') return s;
  } catch { /* storage blocked */ }
  return typeof navigator !== 'undefined' && navigator.language?.startsWith('hi') ? 'hi' : 'en';
}

export function translate(lang: Lang, key: string, vars?: Record<string, string | number>) {
  let s = dicts[lang][key] ?? dicts.en[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

export function I18nProvider({ children, lang: forced }: { children: ReactNode; lang?: Lang }) {
  const [lang, setLangState] = useState<Lang>(forced ?? initialLang);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try { localStorage.setItem(STORAGE_KEY, l); } catch { /* ignore */ }
  }, []);
  const value = useMemo<I18n>(() => ({
    lang,
    setLang,
    t: (k, v) => translate(lang, k, v),
    crop: (name) => (lang === 'hi' && CROP_HI[name] ? `${CROP_HI[name]}` : name),
  }), [lang, setLang]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n(): I18n {
  const v = useContext(Ctx);
  if (!v) throw new Error('useI18n outside I18nProvider');
  return v;
}

export function LangSwitch() {
  const { lang, setLang } = useI18n();
  return (
    <button type="button" className="lang-switch" onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
      aria-label={lang === 'en' ? 'हिंदी में देखें' : 'View in English'}>
      {lang === 'en' ? 'हिंदी' : 'English'}
    </button>
  );
}
