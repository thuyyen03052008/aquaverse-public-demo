import React from 'react';
import { useLanguage } from '../context/LanguageContext';

export function LanguageSwitcher() {
  const { lang, setLang, t } = useLanguage();

  return (
    <div
      role="group"
      aria-label={t('nav.languageLabel')}
      className="inline-flex shrink-0 items-center rounded-lg border border-[#102F36]/15 bg-[#EDF5F0] p-0.5 text-xs font-semibold"
    >
      <button
        type="button"
        onClick={() => setLang('vi')}
        aria-pressed={lang === 'vi'}
        className={`rounded-md px-2.5 py-1.5 whitespace-nowrap transition-colors duration-150 ${
          lang === 'vi'
            ? 'bg-[#102F36] text-[#F5F8F3]'
            : 'text-[#102F36]/75 hover:text-[#102F36]'
        }`}
      >
        VI
      </button>
      <button
        type="button"
        onClick={() => setLang('en')}
        aria-pressed={lang === 'en'}
        className={`rounded-md px-2.5 py-1.5 whitespace-nowrap transition-colors duration-150 ${
          lang === 'en'
            ? 'bg-[#102F36] text-[#F5F8F3]'
            : 'text-[#102F36]/75 hover:text-[#102F36]'
        }`}
      >
        EN
      </button>
    </div>
  );
}
