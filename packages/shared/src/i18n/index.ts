import type { Locale } from '../types';
import { en, type TranslationDict, type TranslationKey } from './en';
import { hi } from './hi';
import { hiLatn } from './hi-latn';

export const TRANSLATIONS: Record<Locale, TranslationDict> = {
  en,
  hi,
  'hi-Latn': hiLatn
};

export const LOCALE_LABELS: Record<Locale, string> = {
  en: 'English',
  hi: 'हिन्दी (Hindi)',
  'hi-Latn': 'Hinglish'
};

export function translate(locale: Locale, key: TranslationKey): string {
  return TRANSLATIONS[locale]?.[key] ?? en[key];
}

export type { TranslationKey, TranslationDict };
