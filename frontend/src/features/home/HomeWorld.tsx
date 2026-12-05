import React from 'react';
import { ArrowRight } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useFarm } from '../../context/FarmContext';
import { useAuth } from '../../context/AuthContext';
import { SpeciesIllustration } from '../../components/SpeciesArtwork';
import { MEKONG_ASSETS } from '../../assets/mekongAssets';
import { UnderwaterHeroScene } from './UnderwaterHeroScene';

export function HomeWorld() {
  const { lang, t } = useLanguage();
  const { navigate, speciesCatalog, selectedFarm, selectedCycle, farmMap, selectedUnit, selectedSpecies } = useFarm();
  const { mode } = useAuth();

  return (
    <div className="bg-[#F5F8F3] pb-20 md:pb-8">
      <UnderwaterHeroScene />

      {/* Explore the 4 Interconnected Environments — Illustrated World Portals */}
      <section className="mx-auto max-w-[1440px] px-4 py-14 sm:px-6 md:py-20">
        <div className="max-w-2xl">
          <h2
            className="text-2xl font-bold tracking-tight text-[#102F36] sm:text-3xl"
            style={{ textWrap: 'balance' }}
          >
            {t('home.modulesTitle')}
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[#4A666B]">
            {t('home.modulesSubtitle')}
          </p>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-12">
          {/* 1. AquaFarm — Featured 2.5D Farm World Portal */}
          <article className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-[#102F36]/12 bg-white shadow-xs transition-all duration-200 hover:border-[#197E83]/60 hover:shadow-md lg:col-span-7">
            <button
              type="button"
              onClick={() => navigate('farm')}
              className="relative block h-64 w-full overflow-hidden border-b border-[#102F36]/10 bg-[#102F36] text-left"
            >
              <img
                src={MEKONG_ASSETS.farmPreview}
                alt={
                  lang === 'vi'
                    ? 'Bản đồ trang trại nuôi thủy sản 2.5D'
                    : 'Illustrated 2.5D aquaculture farm world preview'
                }
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#102F36]/80 via-[#102F36]/10 to-transparent"
              />
              <div className="absolute inset-x-5 bottom-4 flex flex-wrap items-end justify-between gap-2 text-[#F5F8F3]">
                <div>
                  <p className="font-mono text-[11px] tracking-wide text-[#83C9B0]">
                    {mode === 'connected' ? (selectedFarm ? `${farmMap?.units.length ?? 0} ${lang === 'vi' ? 'đơn vị' : 'units'}` : (lang === 'vi' ? 'CẢNH MINH HỌA · CHƯA CHỌN TRẠI' : 'ILLUSTRATION · NO FARM SELECTED')) : 'A01–A05 · P01 · P02 · C01'}
                  </p>
                  <p className="text-sm font-semibold">
                    {mode === 'connected' ? (selectedFarm?.name ?? (lang === 'vi' ? 'Trại của bạn sẽ xuất hiện tại đây' : 'Your farm will appear here')) : (lang === 'vi' ? 'Trang trại Lươn Đồng Long An · 8 đơn vị tương tác' : 'Long An Mekong Farm · 8 Interactive Farming Units')}
                  </p>
                </div>
                <span className="font-mono text-xs text-[#D79560]">2.5D Map</span>
              </div>
            </button>

            <div className="flex flex-1 flex-col justify-between p-6">
              <div>
                <p className="text-xs font-semibold tracking-wide text-[#197E83]">
                  01 · AquaFarm
                </p>
                <h3 className="mt-1.5 text-xl font-bold text-[#102F36]">
                  {t('home.modFarmTitle')}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#4A666B]">
                  {t('home.modFarmDesc')}
                </p>
              </div>
              <div className="mt-5">
                <button
                  type="button"
                  onClick={() => navigate('farm')}
                  className="inline-flex items-center gap-2 text-sm font-semibold text-[#197E83] transition-colors hover:text-[#102F36]"
                >
                  {t('home.modFarmCta')}
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </button>
              </div>
            </div>
          </article>

          {/* 2. AquaSim — Interactive 2D Tank Cutaway Game Portal */}
          <article className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-[#102F36]/15 bg-[#102F36] text-[#F5F8F3] shadow-xs transition-all duration-200 hover:border-[#83C9B0]/60 hover:shadow-md lg:col-span-5">
            <button
              type="button"
              onClick={() => navigate('simulation', { simMode: 'new_trial' })}
              className="relative block h-64 w-full overflow-hidden border-b border-white/10 bg-[#0C242A] text-left"
            >
              <img
                src={MEKONG_ASSETS.simCutaway}
                alt={
                  lang === 'vi'
                    ? 'Mặt cắt bể mô phỏng nuôi lươn không bùn 2D'
                    : '2D cutaway view of mud-free eel simulation tank'
                }
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#102F36]/90 via-[#102F36]/15 to-transparent"
              />
              {/* Animated illustrated eel gliding inside the tank cutaway */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-[48%] left-[22%] animate-aqua-swim-slow"
              >
                <SpeciesIllustration group="eel" className="h-10 w-24 drop-shadow" />
              </div>
              <div className="absolute inset-x-5 bottom-4 space-y-1.5">
                <div className="flex items-center justify-between font-mono text-[11px] text-[#83C9B0]">
                  <span>
                    {lang === 'vi' ? 'Ngày 1 → Ngày 45 → Ngày 90' : 'Day 1 → Day 45 → Day 90'}
                  </span>
                  <span className="text-[#D79560]">FCR · ±10%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                  <div className="h-full w-2/3 rounded-full bg-[#83C9B0]" />
                </div>
              </div>
            </button>

            <div className="flex flex-1 flex-col justify-between p-6">
              <div>
                <p className="text-xs font-semibold tracking-wide text-[#83C9B0]">
                  02 · AquaSim
                </p>
                <h3 className="mt-1.5 text-xl font-bold text-white">
                  {t('home.modSimTitle')}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#F5F8F3]/80">
                  {t('home.modSimDesc')}
                </p>
              </div>
              <div className="mt-5">
                <button
                  type="button"
                  onClick={() => navigate('simulation', { simMode: 'new_trial' })}
                  className="inline-flex items-center gap-2 text-sm font-semibold text-[#83C9B0] transition-colors hover:text-white"
                >
                  {t('home.modSimCta')}
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </button>
              </div>
            </div>
          </article>

          {/* 3. AquaMentor — Illustrated Mekong Companion Portal */}
          <article className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-[#102F36]/12 bg-[#F3EFE4] shadow-xs transition-all duration-200 hover:border-[#197E83]/60 hover:shadow-md lg:col-span-5">
            <div className="border-b border-[#102F36]/10 bg-gradient-to-br from-[#EDF5F0] to-[#F3EFE4] p-6">
              <div className="flex items-start gap-4">
                <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl border-2 border-[#D79560]/70 bg-[#102F36] shadow-md">
                  <img
                    src={MEKONG_ASSETS.mentorCompanion}
                    alt="AquaMentor"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="space-y-1.5 text-xs text-[#102F36]">
                  <p className="font-semibold text-[#197E83]">
                    {mode === 'connected' ? (selectedUnit ? `${lang === 'vi' ? 'Bể đang chọn' : 'Selected Unit'} · ${selectedUnit.name}` : (lang === 'vi' ? 'Chưa chọn bể nuôi' : 'No farming unit selected')) : (lang === 'vi' ? 'Ngữ cảnh đang mở · Bể A05' : 'Active Context · Tank A05')}
                  </p>
                  <p className="rounded-xl border border-[#102F36]/8 bg-white px-3.5 py-2.5 leading-relaxed text-[#102F36] shadow-xs">
                    {mode === 'connected' ? (lang === 'vi' ? 'Dữ liệu thật của bể được đọc khi bạn mở AquaMentor và đặt câu hỏi có ngữ cảnh.' : 'Real farm records are retrieved when you open AquaMentor and ask a contextual question.') : (lang === 'vi' ? '“Bể A05 đã ghi nhận 4,8 kg thức ăn trong 3 lần gần nhất. Lần đo nước ngày 04/12: 28,1°C · pH 7,0 · DO 5,2 mg/L.”' : '“Tank A05 logged 4.8 kg across its last 3 feedings. Latest water check (Dec 4): 28.1°C · pH 7.0 · DO 5.2 mg/L.”')}
                  </p>
                </div>
              </div>
            </div>
            <div className="flex flex-1 flex-col justify-between p-6">
              <div>
                <p className="text-xs font-semibold tracking-wide text-[#197E83]">
                  03 · AquaMentor
                </p>
                <h3 className="mt-1.5 text-xl font-bold text-[#102F36]">
                  {t('home.modMentorTitle')}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#4A666B]">
                  {t('home.modMentorDesc')}
                </p>
              </div>
              <div className="mt-5">
                <button
                  type="button"
                  onClick={() => navigate('mentor')}
                  className="inline-flex items-center gap-2 text-sm font-semibold text-[#197E83] transition-colors hover:text-[#102F36]"
                >
                  {t('home.modMentorCta')}
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </button>
              </div>
            </div>
          </article>

          {/* 4. Stock Passport — Mekong Waterway Identity & Journey Portal */}
          <article className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-[#102F36]/12 bg-white shadow-xs transition-all duration-200 hover:border-[#197E83]/60 hover:shadow-md lg:col-span-7">
            <div className="border-b border-[#102F36]/10 bg-[#EDF5F0]">
              <div className="relative h-28 overflow-hidden bg-[#102F36]">
                <img
                  src={MEKONG_ASSETS.passportBanner}
                  alt={
                    lang === 'vi'
                      ? 'Kênh rạch và trang trại thủy sản Đồng bằng sông Cửu Long'
                      : 'Mekong Delta aquaculture waterway banner'
                  }
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-r from-[#102F36]/85 via-[#102F36]/45 to-transparent"
                />
                <div className="absolute inset-y-0 left-5 flex flex-col justify-center text-[#F5F8F3]">
                  <p className="font-mono text-[11px] text-[#83C9B0]">
                    {mode === 'connected' ? (selectedCycle ? `CYCLE-${selectedCycle.id}` : (lang === 'vi' ? 'HỒ SƠ · CHƯA CHỌN VỤ NUÔI' : 'PASSPORT · NO CYCLE SELECTED')) : 'LA-A05-2026-C02'}
                  </p>
                  <p className="text-base font-bold">
                    {mode === 'connected' ? (selectedSpecies ? `${lang === 'vi' ? selectedSpecies.common_name_vi : selectedSpecies.common_name_en} · ${selectedSpecies.scientific_name ?? ''}` : (lang === 'vi' ? 'Hồ sơ vụ nuôi của bạn' : 'Your production-cycle passport')) : (lang === 'vi' ? 'Lươn đồng · Monopterus albus' : 'Asian Swamp Eel · Monopterus albus')}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-4 sm:items-center">
                <div className="h-14 w-20 overflow-hidden rounded-lg border border-[#102F36]/12 bg-[#102F36]">
                  <img
                    src={MEKONG_ASSETS.speciesEel}
                    alt="Monopterus albus"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="text-xs">
                  <p className="text-[#4A666B]">{t('farm.startDate')}</p>
                  <p className="font-mono font-semibold text-[#102F36] tabular-nums">
                    {mode === 'connected' ? (selectedCycle?.start_date ?? '—') : '2026-10-18'}
                  </p>
                </div>
                <div className="text-xs">
                  <p className="text-[#4A666B]">{t('farm.stockedCount')}</p>
                  <p className="font-mono font-semibold text-[#102F36] tabular-nums">
                    {mode === 'connected' ? (selectedCycle ? selectedCycle.stocked_count.toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US') : '—') : '1,000'}
                  </p>
                </div>
                <div className="text-xs">
                  <p className="text-[#4A666B]">{t('journal.latestGrowth')}</p>
                  <p className="font-mono font-semibold text-[#197E83] tabular-nums">
                    {mode === 'connected' ? '—' : '96 g'}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-1 flex-col justify-between p-6">
              <div>
                <p className="text-xs font-semibold tracking-wide text-[#197E83]">
                  04 · Stock Passport
                </p>
                <h3 className="mt-1.5 text-xl font-bold text-[#102F36]">
                  {t('home.modPassportTitle')}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#4A666B]">
                  {t('home.modPassportDesc')}
                </p>
              </div>
              <div className="mt-5">
                <button
                  type="button"
                  onClick={() => navigate('passport')}
                  className="inline-flex items-center gap-2 text-sm font-semibold text-[#197E83] transition-colors hover:text-[#102F36]"
                >
                  {t('home.modPassportCta')}
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </button>
              </div>
            </div>
          </article>
        </div>
      </section>

      {/* Catalog Species Overview Strip */}
      <section className="border-t border-[#102F36]/10 bg-[#EDF5F0]/75">
        <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6">
          <h2 className="text-lg font-bold text-[#102F36]">
            {t('home.speciesStripTitle')}
          </h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {speciesCatalog.map((sp) => (
              <div
                key={sp.id}
                className="flex flex-col justify-between rounded-xl border border-[#102F36]/10 bg-white p-4 transition-colors hover:border-[#197E83]/45"
              >
                <div className="flex items-center justify-between gap-2">
                  {sp.id === 'monopterus_albus' ? (
                    <div className="h-10 w-16 overflow-hidden rounded-lg border border-[#102F36]/10 bg-[#102F36]">
                      <img
                        src={MEKONG_ASSETS.speciesEel}
                        alt={lang === 'vi' ? sp.common_name_vi : sp.common_name_en}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    </div>
                  ) : (
                    <SpeciesIllustration group={sp.group_id} className="h-10 w-16" />
                  )}
                  <span
                    className={`text-[11px] font-medium ${
                      sp.support_level === 'operational_pilot'
                        ? 'text-[#197E83]'
                        : 'text-[#4A666B]'
                    }`}
                  >
                    {sp.support_level === 'operational_pilot'
                      ? t('home.speciesOperational')
                      : t('home.speciesCatalog')}
                  </span>
                </div>
                <div className="mt-3">
                  <p className="text-sm font-semibold text-[#102F36]">
                    {lang === 'vi' ? sp.common_name_vi : sp.common_name_en}
                  </p>
                  {sp.scientific_name && (
                    <p className="text-xs italic text-[#4A666B]">
                      {sp.scientific_name}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-[#102F36]/10 bg-[#F5F8F3]">
        <div className="mx-auto max-w-[1440px] px-4 py-6 text-xs text-[#4A666B] sm:px-6">
          {t('home.footerNote')}
        </div>
      </footer>
    </div>
  );
}
