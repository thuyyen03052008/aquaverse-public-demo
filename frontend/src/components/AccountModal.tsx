import React, { useState } from 'react';
import { Server, Sparkles, LogOut, CheckCircle2, RotateCcw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useFarm } from '../context/FarmContext';
import { demoAdapter } from '../demo/demoAdapter';
import { Modal } from './UiPrimitives';

export function AccountModal() {
  const {
    mode,
    setMode,
    apiBaseUrl,
    updateApiBaseUrl,
    user,
    authLoading,
    authError,
    signIn,
    startDemoSession,
    signOut,
    testHealth,
    accountModalOpen,
    setAccountModalOpen,
    pushToast,
  } = useAuth();
  const { t, lang } = useLanguage();
  const { refreshFarms } = useFarm();

  const [urlInput, setUrlInput] = useState(apiBaseUrl);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [healthChecked, setHealthChecked] = useState<boolean | null>(null);

  const handleSaveUrlAndCheck = async () => {
    updateApiBaseUrl(urlInput);
    const ok = await testHealth();
    setHealthChecked(ok);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    const ok = await signIn({ email: email.trim(), password });
    if (ok) {
      setPassword('');
      await refreshFarms();
    }
  };

  const handleResetDemo = () => {
    demoAdapter.reset();
    void refreshFarms();
    pushToast(
      'info',
      lang === 'vi'
        ? 'Đã khôi phục dữ liệu minh họa mặc định.'
        : 'Preview demonstration data restored.'
    );
  };

  return (
    <Modal
      open={accountModalOpen}
      onClose={() => setAccountModalOpen(false)}
      title={t('mode.switchTitle')}
      subtitle={
        mode === 'preview' ? t('mode.previewBadge') : t('mode.connectedBadge')
      }
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-6">
        {/* Mode Switcher */}
        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setMode('preview')}
            className={`flex flex-col items-start gap-1.5 rounded-xl border p-4 text-left transition-colors ${
              mode === 'preview'
                ? 'border-[#0F9F98] bg-[#EEF9F5]'
                : 'border-[#17343B]/15 bg-white hover:border-[#0F9F98]/50'
            }`}
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-[#072F3A]">
              <Sparkles className="h-4 w-4 text-[#0F9F98]" />
              {t('mode.usePreview')}
            </div>
            <p className="text-xs leading-relaxed text-[#4A6A72]">
              {t('mode.previewDesc')}
            </p>
          </button>

          <button
            type="button"
            onClick={() => setMode('connected')}
            className={`flex flex-col items-start gap-1.5 rounded-xl border p-4 text-left transition-colors ${
              mode === 'connected'
                ? 'border-[#0F9F98] bg-[#EEF9F5]'
                : 'border-[#17343B]/15 bg-white hover:border-[#0F9F98]/50'
            }`}
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-[#072F3A]">
              <Server className="h-4 w-4 text-[#0F9F98]" />
              {t('mode.useConnected')}
            </div>
            <p className="text-xs leading-relaxed text-[#4A6A72]">
              {t('mode.connectedDesc')}
            </p>
          </button>
        </div>

        {mode === 'preview' ? (
          <div className="space-y-4 rounded-xl border border-[#17343B]/12 bg-white p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs text-[#4A6A72]">{t('auth.signedInAs')}</p>
                <p className="text-sm font-semibold text-[#072F3A]">
                  {user?.display_name ?? 'Minh Khang (Demo)'}
                </p>
                <p className="text-xs text-[#4A6A72]">
                  {user?.email ?? 'demo@aquaverse.local'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleResetDemo}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#17343B]/15 px-3 py-2 text-xs font-medium text-[#17343B] transition-colors hover:bg-[#EEF9F5]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {t('common.reset')}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {/* API Base URL Config */}
            <div className="space-y-2 rounded-xl border border-[#17343B]/12 bg-white p-4">
              <label
                htmlFor="aquaverse-api-url"
                className="block text-xs font-semibold text-[#072F3A]"
              >
                {t('mode.apiBaseLabel')}
              </label>
              <div className="flex gap-2">
                <input
                  id="aquaverse-api-url"
                  type="url"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="http://localhost:8000"
                  className="flex-1 rounded-lg border border-[#17343B]/20 bg-[#F8FCFA] px-3 py-2 text-sm text-[#17343B]"
                />
                <button
                  type="button"
                  onClick={handleSaveUrlAndCheck}
                  className="rounded-lg bg-[#072F3A] px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap transition-colors hover:bg-[#0B2635]"
                >
                  {t('mode.checkHealth')}
                </button>
              </div>
              <p className="text-xs text-[#4A6A72]">{t('mode.apiBaseHint')}</p>
              {healthChecked !== null && (
                <p
                  className={`flex items-center gap-1.5 text-xs font-medium ${
                    healthChecked ? 'text-[#0A7D77]' : 'text-red-700'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {healthChecked ? t('mode.healthOk') : t('mode.healthFail')}
                </p>
              )}
            </div>

            {/* Session Auth */}
            {user ? (
              <div className="flex items-center justify-between gap-4 rounded-xl border border-[#17343B]/12 bg-white p-4">
                <div>
                  <p className="text-xs text-[#4A6A72]">{t('auth.signedInAs')}</p>
                  <p className="text-sm font-semibold text-[#072F3A]">
                    {user.display_name}
                  </p>
                  <p className="text-xs text-[#4A6A72]">{user.email}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  {t('auth.signOut')}
                </button>
              </div>
            ) : (
              <form
                onSubmit={handleLogin}
                className="space-y-3 rounded-xl border border-[#17343B]/12 bg-white p-4"
              >
                <p className="text-sm font-semibold text-[#072F3A]">
                  {t('auth.signIn')}
                </p>
                {authError && (
                  <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-800">
                    {authError}
                  </p>
                )}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="login-email"
                      className="mb-1 block text-xs font-medium text-[#4A6A72]"
                    >
                      {t('auth.email')}
                    </label>
                    <input
                      id="login-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full rounded-lg border border-[#17343B]/20 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="login-password"
                      className="mb-1 block text-xs font-medium text-[#4A6A72]"
                    >
                      {t('auth.password')}
                    </label>
                    <input
                      id="login-password"
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full rounded-lg border border-[#17343B]/20 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="submit"
                    disabled={authLoading}
                    className="rounded-lg bg-[#0F9F98] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0A7D77] disabled:opacity-50"
                  >
                    {t('auth.signIn')}
                  </button>
                  <button
                    type="button"
                    disabled={authLoading}
                    onClick={() => {
                    void startDemoSession().then((ok) => {
                      if (ok) void refreshFarms();
                    });
                  }}
                    className="rounded-lg border border-[#17343B]/20 px-3.5 py-2 text-xs font-semibold text-[#072F3A] transition-colors hover:bg-[#EEF9F5] disabled:opacity-50"
                  >
                    {t('auth.demoSession')}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
