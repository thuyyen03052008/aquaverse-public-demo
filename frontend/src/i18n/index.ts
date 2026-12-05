import type { LanguageCode } from '../types/api';
import { vi, type TranslationKey } from './vi';
import { en } from './en';

export type { TranslationKey };

export const dictionaries: Record<LanguageCode, Record<TranslationKey, string>> = {
  vi,
  en,
};

export function translate(
  lang: LanguageCode,
  key: TranslationKey,
  vars?: Record<string, string | number>
): string {
  const dict = dictionaries[lang] ?? vi;
  let text = dict[key] ?? vi[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      text = text.replace(new RegExp(`\\{\\{${k}\\}\\}`, 'g'), String(v));
    }
  }
  return text;
}

export function getIntlLocale(lang: LanguageCode): string {
  return lang === 'vi' ? 'vi-VN' : 'en-US';
}

export function formatNumber(
  value: number | null | undefined,
  lang: LanguageCode,
  maxFractionDigits = 1
): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '—';
  }
  return new Intl.NumberFormat(getIntlLocale(lang), {
    maximumFractionDigits: maxFractionDigits,
  }).format(value);
}

/**
 * Always preserves VND amount without arbitrary currency conversion.
 */
export function formatVnd(value: number | null | undefined, lang: LanguageCode): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '—';
  }
  const formatted = new Intl.NumberFormat(getIntlLocale(lang), {
    maximumFractionDigits: 0,
  }).format(Math.round(value));
  return `${formatted} VND`;
}

export function formatDate(isoDate: string | null | undefined, lang: LanguageCode): string {
  if (!isoDate) return '—';
  const parsed = new Date(isoDate.length === 10 ? `${isoDate}T00:00:00` : isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat(getIntlLocale(lang), {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(parsed);
}

export function daysSince(startDateIso: string, referenceDate = new Date()): number {
  const start = new Date(`${startDateIso.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(start.getTime())) return 1;
  const diffMs = referenceDate.getTime() - start.getTime();
  return Math.max(1, Math.floor(diffMs / (1000 * 60 * 60 * 24)) + 1);
}
