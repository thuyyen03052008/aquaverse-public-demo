import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Send,
  Plus,
  Trash2,
  ExternalLink,
  Link2,
  Unlink,
  BookOpen,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  RotateCcw,
} from 'lucide-react';
import type {
  MentorBasisType,
  MentorConversation,
  MentorSavedMessage,
  MentorSourceItem,
  MentorStatusResponse,
} from '../../types/api';
import {
  askMentor,
  createMentorConversation,
  deleteMentorConversation,
  getMentorSources,
  getMentorStatus,
  listMentorConversations,
  listMentorMessages,
  saveMentorMessage,
} from '../../api/mentor';
import { useAuth } from '../../context/AuthContext';
import { useFarm } from '../../context/FarmContext';
import { useLanguage } from '../../context/LanguageContext';
import { ErrorPanel } from '../../components/UiPrimitives';
import { AquiCompanion, AquiPortrait } from './AquiCompanion';
import {
  derivePostReplyState,
  resolveAquiState,
  type AquiState,
  type AquiTransientState,
} from './aquiStateMachine';

interface MentorWorldProps {
  isActive?: boolean;
}

export function MentorWorld({ isActive = true }: MentorWorldProps) {
  const { lang, t } = useLanguage();
  const { mode, user, pushToast, formatApiError, setAccountModalOpen } = useAuth();
  const {
    selectedFarm,
    selectedUnit,
    selectedCycle,
    selectedSpecies,
    pendingIntent,
    consumeIntent,
  } = useFarm();

  const [status, setStatus] = useState<MentorStatusResponse | null>(null);
  const [catalogSources, setCatalogSources] = useState<MentorSourceItem[]>([]);
  const [conversations, setConversations] = useState<MentorConversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<number | null>(null);
  const [messages, setMessages] = useState<MentorSavedMessage[]>([]);
  const [attachFarmContext, setAttachFarmContext] = useState<boolean>(true);
  const [mentorScenarioIds, setMentorScenarioIds] = useState<[number, number] | null>(null);

  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFailedQuestion, setLastFailedQuestion] = useState<string | null>(null);
  const [mobileContextOpen, setMobileContextOpen] = useState(false);

  // AQUI event-driven animation signals
  const [isTyping, setIsTyping] = useState(false);
  const [transientState, setTransientState] = useState<AquiTransientState | null>(null);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const typingTimerRef = useRef<number | null>(null);
  const transientTimerRef = useRef<number | null>(null);
  const followUpTimerRef = useRef<number | null>(null);
  const wasActiveRef = useRef<boolean>(false);

  const clearTransientTimers = useCallback(() => {
    if (transientTimerRef.current !== null) {
      window.clearTimeout(transientTimerRef.current);
      transientTimerRef.current = null;
    }
    if (followUpTimerRef.current !== null) {
      window.clearTimeout(followUpTimerRef.current);
      followUpTimerRef.current = null;
    }
  }, []);

  const triggerTransient = useCallback(
    (
      next: AquiTransientState,
      durationMs: number,
      followUp?: { state: AquiTransientState; durationMs: number } | null
    ) => {
      clearTransientTimers();
      setTransientState(next);
      transientTimerRef.current = window.setTimeout(() => {
        if (followUp) {
          setTransientState(followUp.state);
          followUpTimerRef.current = window.setTimeout(() => {
            setTransientState(null);
          }, followUp.durationMs);
        } else {
          setTransientState(null);
        }
      }, durationMs);
    },
    [clearTransientTimers]
  );

  // Clean up all animation timers on unmount
  useEffect(() => {
    return () => {
      clearTransientTimers();
      if (typingTimerRef.current !== null) {
        window.clearTimeout(typingTimerRef.current);
      }
    };
  }, [clearTransientTimers]);

  // Greet smoothly when the user opens AquaMentor
  useEffect(() => {
    if (isActive && !wasActiveRef.current) {
      triggerTransient('greeting', 2400);
    }
    wasActiveRef.current = isActive;
  }, [isActive, triggerTransient]);

  const loadBootstrap = useCallback(async () => {
    if (mode === 'connected' && !user) {
      setStatus(null);
      setCatalogSources([]);
      setConversations([]);
      setActiveConvId(null);
      setMessages([]);
      setError(null);
      return;
    }
    setError(null);
    try {
      const [st, srcs, convs] = await Promise.all([
        getMentorStatus(mode),
        getMentorSources(mode).catch(() => [] as MentorSourceItem[]),
        listMentorConversations(mode).catch(() => [] as MentorConversation[]),
      ]);
      setStatus(st);
      setCatalogSources(srcs);
      setConversations(convs);
      if (convs.length > 0) {
        setActiveConvId((prev) =>
          prev && convs.some((c) => c.id === prev) ? prev : convs[0].id
        );
      } else {
        setActiveConvId(null);
      }
    } catch (err) {
      setError(formatApiError(err));
    }
  }, [mode, user?.id, formatApiError]);

  // Never retain another account's conversations in mounted React state.
  useEffect(() => {
    setConversations([]);
    setActiveConvId(null);
    setMessages([]);
    setMentorScenarioIds(null);
    void loadBootstrap();
  }, [loadBootstrap]);

  useEffect(() => {
    if ((mode === 'connected' && !user) || !activeConvId) {
      setMessages([]);
      return;
    }
    let active = true;
    listMentorMessages(mode, activeConvId)
      .then((list) => {
        if (active) setMessages(list);
      })
      .catch(() => {
        // Keep current messages on transient read error
      });
    return () => {
      active = false;
    };
  }, [mode, user?.id, activeConvId]);

  useEffect(() => {
    if (!pendingIntent) return;
    if (pendingIntent.mentorAttachContext !== undefined) {
      setAttachFarmContext(pendingIntent.mentorAttachContext);
    }
    if (pendingIntent.mentorScenarioIds) setMentorScenarioIds(pendingIntent.mentorScenarioIds);
    if (pendingIntent.mentorPrefill) {
      setInput(pendingIntent.mentorPrefill);
      setIsTyping(true);
    }
    consumeIntent();
  }, [pendingIntent, consumeIntent]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length, sending]);

  const handleInputChange = (value: string) => {
    setInput(value);
    if (error && value.trim().length > 0) {
      setError(null);
      setLastFailedQuestion(null);
    }
    if (typingTimerRef.current !== null) {
      window.clearTimeout(typingTimerRef.current);
      typingTimerRef.current = null;
    }
    if (value.trim().length > 0) {
      // If user starts typing while greeting/success is still playing, become attentive immediately
      if (transientState === 'greeting' || transientState === 'success') {
        clearTransientTimers();
        setTransientState(null);
      }
      setIsTyping(true);
      typingTimerRef.current = window.setTimeout(() => {
        setIsTyping(false);
      }, 3600);
    } else {
      setIsTyping(false);
    }
  };

  const handleNewConversation = async () => {
    if (mode === 'connected' && !user) { setAccountModalOpen(true); return; }
    const title = selectedUnit
      ? `${selectedUnit.name} · ${new Date().toLocaleDateString(lang === 'vi' ? 'vi-VN' : 'en-US')}`
      : t('mentor.newConversation');
    try {
      const created = await createMentorConversation(
        mode,
        title,
        attachFarmContext && selectedCycle ? selectedCycle.id : null
      );
      setConversations((prev) => [created, ...prev]);
      setActiveConvId(created.id);
      setMessages([]);
      setError(null);
      setLastFailedQuestion(null);
      triggerTransient('greeting', 1800);
    } catch (err) {
      pushToast('error', formatApiError(err));
    }
  };

  const handleDeleteConversation = async (id: number) => {
    try {
      await deleteMentorConversation(mode, id);
      const next = conversations.filter((c) => c.id !== id);
      setConversations(next);
      if (activeConvId === id) {
        setActiveConvId(next[0]?.id ?? null);
      }
    } catch (err) {
      pushToast('error', formatApiError(err));
    }
  };

  const submitQuestion = async (questionText: string) => {
    const clean = questionText.trim();
    if (clean.length < 3 || sending) return;

    if (typingTimerRef.current !== null) {
      window.clearTimeout(typingTimerRef.current);
      typingTimerRef.current = null;
    }
    setIsTyping(false);
    clearTransientTimers();
    setTransientState(null);
    setSending(true);
    setError(null);
    setLastFailedQuestion(null);
    setInput('');

    let convId = activeConvId;
    if (!convId) {
      try {
        const created = await createMentorConversation(
          mode,
          clean.slice(0, 60),
          attachFarmContext && selectedCycle ? selectedCycle.id : null
        );
        convId = created.id;
        setConversations((prev) => [created, ...prev]);
        setActiveConvId(created.id);
      } catch {
        // Proceed even if backend conversation persistence is unavailable
      }
    }

    const optimisticUserMsg: MentorSavedMessage = {
      id: Date.now(),
      conversation_id: convId ?? 0,
      role: 'user',
      content: clean,
      created_at: new Date().toISOString(),
    };

    const recentHistory = messages.slice(-6).map((m) => ({
      role: m.role,
      content: m.content.slice(0, 750),
    }));

    setMessages((prev) => [...prev, optimisticUserMsg]);

    try {
      if (convId) {
        await saveMentorMessage(mode, convId, 'user', clean).catch(() => null);
      }

      const reply = await askMentor(
        mode,
        {
          question: clean,
          species_id: selectedSpecies?.id ?? 'monopterus_albus',
          history: recentHistory,
          cycle_id: attachFarmContext && selectedCycle ? selectedCycle.id : null,
          scenario_ids: attachFarmContext && selectedCycle ? mentorScenarioIds : null,
        },
        lang
      );

      const assistantMsg: MentorSavedMessage = {
        id: Date.now() + 1,
        conversation_id: convId ?? 0,
        role: 'assistant',
        content: reply.answer,
        reply,
        created_at: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, assistantMsg]);

      setMentorScenarioIds(null); // Comparison IDs apply to a single explicit question only.
      const postReply = derivePostReplyState(reply);
      triggerTransient(
        'speaking',
        2500,
        postReply === 'uncertain'
          ? { state: 'uncertain', durationMs: 3200 }
          : postReply === 'success'
            ? { state: 'success', durationMs: 1800 }
            : null
      );

      if (convId) {
        await saveMentorMessage(
          mode,
          convId,
          'assistant',
          reply.answer,
          reply
        ).catch(() => null);
      }
    } catch (err) {
      const msg = formatApiError(err);
      setError(msg);
      setLastFailedQuestion(clean);
      pushToast('error', msg);
    } finally {
      setSending(false);
    }
  };

  const aquiState: AquiState = resolveAquiState({
    isSending: sending,
    hasError: Boolean(error),
    isTyping,
    transientState,
  });

  const aquiStateCaption: Record<AquiState, string> = {
    idle: t('mentor.aquiStateIdle'),
    greeting: t('mentor.aquiStateGreeting'),
    listening: t('mentor.aquiStateListening'),
    thinking: t('mentor.aquiStateThinking'),
    speaking: t('mentor.aquiStateSpeaking'),
    success: t('mentor.aquiStateSuccess'),
    uncertain: t('mentor.aquiStateUncertain'),
    error: t('mentor.aquiStateError'),
  };

  const latestCitedSources =
    [...messages]
      .reverse()
      .find((m) => m.reply?.sources && m.reply.sources.length > 0)?.reply
      ?.sources ?? [];

  const visibleSources =
    latestCitedSources.length > 0 ? latestCitedSources : catalogSources;

  const basisLabel = (b: MentorBasisType): string => {
    switch (b) {
      case 'farm_records':
        return t('mentor.basisFarm');
      case 'retrieved_knowledge':
        return t('mentor.basisKnowledge');
      case 'saved_simulation':
        return t('mentor.basisSim');
      case 'limited_evidence':
        return t('mentor.basisLimited');
      default:
        return t('mentor.basisGeneral');
    }
  };

  const statusText =
    status?.mode === 'preview_demo'
      ? t('mentor.statusPreview')
      : status?.mode === 'evidence_only'
        ? t('mentor.statusEvidenceOnly')
        : status?.mode === 'rag_connected'
          ? t('mentor.statusConnected')
          : t('mentor.statusUnavailable');

  const suggestions = [
    t('mentor.suggest1'),
    t('mentor.suggest2'),
    t('mentor.suggest3'),
    t('mentor.suggest4'),
    t('mentor.suggest5'),
  ];

  return (
    <div className="mx-auto max-w-[1440px] space-y-4 px-4 pt-5 pb-24 sm:px-6 md:pb-8">
      {/* Sleek Mekong Living World Header Bar (no cramped static square avatar) */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#102F36]/15 bg-gradient-to-r from-[#102F36] via-[#133D46] to-[#195E65] px-5 py-3.5 text-[#F5F8F3] shadow-sm">
        <div>
          <div className="flex flex-wrap items-baseline gap-2.5">
            <h1 className="text-xl font-bold text-white">{t('mentor.title')}</h1>
            <span className="font-mono text-xs font-semibold text-[#D79560]">
              {t('mentor.aquiName')} · {t('mentor.aquiRole')}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-[#F5F8F3]/80">{t('mentor.subtitle')}</p>
          <p className="mt-1 text-xs font-semibold text-[#83C9B0]">{statusText}</p>
        </div>

        <button
          type="button"
          onClick={() => void handleNewConversation()}
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#83C9B0]/40 bg-white/10 px-4 text-xs font-semibold text-white transition-colors hover:bg-white/20"
        >
          <Plus className="h-4 w-4 text-[#83C9B0]" />
          {t('mentor.newConversation')}
        </button>
      </div>

      {error && (
        <ErrorPanel
          message={error}
          onRetry={() => {
            if (lastFailedQuestion) {
              void submitQuestion(lastFailedQuestion);
            } else {
              void loadBootstrap();
            }
          }}
        />
      )}

      {/* Mobile Compact Animated AQUI Companion Strip (keeps chat & input immediately accessible) */}
      <div className="flex items-center gap-3 rounded-2xl border border-[#102F36]/15 bg-[#102F36] p-2.5 text-[#F5F8F3] shadow-sm lg:hidden">
        <div className="h-[78px] w-[96px] shrink-0 overflow-hidden rounded-xl border border-[#83C9B0]/25">
          <AquiCompanion
            state={aquiState}
            size="stage"
            showHabitat
            label={`${t('mentor.aquiName')} — ${aquiStateCaption[aquiState]}`}
            onInteract={() => {
              if (aquiState === 'idle') triggerTransient('greeting', 1700);
            }}
          />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold text-white">
            {t('mentor.aquiName')}{' '}
            <span className="font-normal text-[#83C9B0]">· {t('mentor.aquiRole')}</span>
          </p>
          <p className="mt-0.5 text-xs leading-snug text-[#F5F8F3]/85">
            {aquiStateCaption[aquiState]}
          </p>
          {aquiState === 'error' && lastFailedQuestion && (
            <button
              type="button"
              onClick={() => void submitQuestion(lastFailedQuestion)}
              className="mt-1.5 inline-flex items-center gap-1 rounded-lg bg-[#D79560] px-2.5 py-1 text-[11px] font-semibold text-[#102F36]"
            >
              <RotateCcw className="h-3 w-3" />
              {t('mentor.aquiRetry')}
            </button>
          )}
        </div>
      </div>

      {/* Mobile Collapsible Context & Sources Drawer */}
      <div className="lg:hidden">
        <button
          type="button"
          onClick={() => setMobileContextOpen((v) => !v)}
          className="flex w-full items-center justify-between rounded-xl border border-[#102F36]/12 bg-white px-4 py-3 text-xs font-semibold text-[#102F36]"
        >
          <span>
            {t('mentor.conversations')} & {t('mentor.sourcesTitle')}
          </span>
          {mobileContextOpen ? (
            <ChevronUp className="h-4 w-4" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* Main 3-Column Desktop Layout */}
      <div className="grid items-start gap-4 lg:grid-cols-12">
        {/* Left Column: Dedicated Desktop AQUI Aquatic Habitat Stage + Saved Conversations */}
        <aside
          aria-label={t('mentor.conversations')}
          className="space-y-4 lg:col-span-3"
        >
          {/* Dedicated Illustrated Aquatic Companion Stage (Desktop) */}
          <div
            data-testid="aqui-desktop-stage"
            className="hidden overflow-hidden rounded-2xl border border-[#102F36]/18 bg-[#102F36] text-[#F5F8F3] shadow-sm lg:block"
          >
            <div className="relative h-[206px] w-full">
              <AquiCompanion
                state={aquiState}
                size="stage"
                showHabitat
                label={`${t('mentor.aquiName')} — ${aquiStateCaption[aquiState]}`}
                onInteract={() => {
                  if (aquiState === 'idle') triggerTransient('greeting', 1700);
                }}
              />
              {/* Subtle top-left name watermark */}
              <div className="pointer-events-none absolute top-2.5 left-3 flex items-center gap-1.5 rounded-lg bg-[#102F36]/70 px-2 py-0.5 text-[11px] font-bold tracking-wide text-[#F5F8F3] backdrop-blur-xs">
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 rounded-full ${
                    aquiState === 'error'
                      ? 'bg-[#D79560]'
                      : aquiState === 'thinking'
                        ? 'bg-[#F0BC87] animate-pulse'
                        : 'bg-[#83C9B0]'
                  }`}
                />
                <span>{t('mentor.aquiName')}</span>
              </div>
            </div>

            <div className="space-y-2 border-t border-[#83C9B0]/15 bg-[#0D272E] px-3.5 py-2.5">
              <p
                data-testid="aqui-status-caption"
                className="text-xs font-medium leading-snug text-[#EDF5F0]"
              >
                {aquiStateCaption[aquiState]}
              </p>

              {aquiState === 'error' && lastFailedQuestion ? (
                <button
                  type="button"
                  onClick={() => void submitQuestion(lastFailedQuestion)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#D79560] px-3 py-1.5 text-xs font-semibold text-[#102F36] transition-colors hover:bg-[#E4A774]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {t('mentor.aquiRetry')}
                </button>
              ) : (
                <p className="text-[11px] text-[#83C9B0]/80">
                  {t('mentor.aquiTapHint')}
                </p>
              )}
            </div>
          </div>

          {/* Saved Conversations & Privacy Card */}
          <div
            className={`${mobileContextOpen ? 'block' : 'hidden'} rounded-2xl border border-[#102F36]/12 bg-white p-3.5 lg:block lg:max-h-[346px] lg:overflow-y-auto`}
          >
            <p className="px-1.5 text-xs font-bold text-[#102F36]">
              {t('mentor.conversations')}
            </p>
            <ul className="mt-2.5 space-y-1.5">
              {conversations.map((conv) => {
                const active = conv.id === activeConvId;
                return (
                  <li
                    key={conv.id}
                    className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 transition-colors ${
                      active ? 'bg-[#EDF5F0]' : 'hover:bg-[#F5F8F3]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveConvId(conv.id)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="truncate text-xs font-semibold text-[#102F36]">
                        {conv.title}
                      </p>
                    </button>
                    <button
                      type="button"
                      aria-label={`${t('common.delete')} ${conv.title}`}
                      onClick={() => void handleDeleteConversation(conv.id)}
                      className="rounded p-1 text-[#4A666B] hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                );
              })}
              {conversations.length === 0 && (
                <li className="px-2 py-4 text-xs text-[#4A666B]">{t('common.noData')}</li>
              )}
            </ul>

            {/* Privacy Notice */}
            <div className="mt-4 rounded-xl border border-[#102F36]/10 bg-[#F3EFE4]/75 p-3 text-[11px] leading-relaxed text-[#4A666B]">
              <div className="mb-1 flex items-center gap-1.5 font-semibold text-[#102F36]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#197E83]" />
                <span>{t('mentor.privacyTitle')}</span>
              </div>
              {t('mentor.privacyNotice')}
            </div>
          </div>
        </aside>

        {/* Main Conversation Area */}
        <section
          aria-label="Conversation"
          className="flex h-[430px] flex-col overflow-hidden rounded-2xl border border-[#102F36]/15 bg-white shadow-xs sm:h-[500px] lg:col-span-6 lg:h-[630px]"
        >
          {/* Active Shared Scope Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#102F36]/10 bg-[#EDF5F0]/80 px-4 py-2.5 text-xs">
            <div className="min-w-0">
              <span className="font-semibold text-[#102F36]">
                {t('mentor.contextTitle')}:{' '}
              </span>
              {attachFarmContext && selectedFarm && selectedUnit ? (
                <span className="font-medium text-[#197E83]">
                  {selectedFarm.name} / {selectedUnit.name}
                  {selectedCycle ? ` / #${selectedCycle.id}` : ''}
                </span>
              ) : (
                <span className="text-[#4A666B]">{t('mentor.contextNone')}</span>
              )}
            </div>

            {selectedCycle && (
              <button
                type="button"
                onClick={() => setAttachFarmContext((v) => !v)}
                className="inline-flex items-center gap-1 font-semibold text-[#102F36] underline-offset-2 hover:underline"
              >
                {attachFarmContext ? (
                  <>
                    <Unlink className="h-3.5 w-3.5 text-[#4A666B]" />
                    {t('mentor.clearContext')}
                  </>
                ) : (
                  <>
                    <Link2 className="h-3.5 w-3.5 text-[#197E83]" />
                    {t('mentor.attachContext')}
                  </>
                )}
              </button>
            )}
          </div>

          {/* Messages Stream — uses lightweight static AQUI portrait per assistant message */}
          <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  {!isUser && <AquiPortrait size="sm" />}
                  <div
                    className={`max-w-[85%] space-y-2 rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      isUser
                        ? 'bg-[#102F36] text-[#F5F8F3]'
                        : 'border border-[#102F36]/10 bg-[#F5F8F3] text-[#102F36]'
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{msg.content}</p>

                    {!isUser && msg.reply && (
                      <div className="border-t border-[#102F36]/10 pt-2 text-[11px] text-[#4A666B]">
                        <span>
                          {msg.reply.basis.map(basisLabel).join(' · ')}
                        </span>
                        {msg.reply.sources.length > 0 && (
                          <span>
                            {' · '}
                            {msg.reply.sources.length} {t('mentor.sourcesTitle').toLowerCase()}
                          </span>
                        )}
                        {msg.reply.limitation_note && (
                          <p className="mt-1 text-[#995621]">
                            {msg.reply.limitation_note}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {sending && (
              <div className="flex items-center gap-3">
                <AquiPortrait thinking size="sm" />
                <p className="rounded-2xl border border-[#102F36]/10 bg-[#EDF5F0] px-4 py-2.5 text-xs text-[#102F36]">
                  {t('mentor.thinking')}
                </p>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Suggested Questions Strip */}
          <div className="border-t border-[#102F36]/8 bg-[#F5F8F3] px-4 py-2.5">
            <div className="flex flex-wrap gap-1.5">
              {suggestions.slice(0, 3).map((sq) => (
                <button
                  key={sq}
                  type="button"
                  disabled={sending}
                  onClick={() => void submitQuestion(sq)}
                  className="rounded-lg border border-[#102F36]/15 bg-white px-2.5 py-1.5 text-left text-xs text-[#102F36] transition-colors hover:border-[#197E83] hover:bg-[#EDF5F0] disabled:opacity-50"
                >
                  {sq}
                </button>
              ))}
            </div>
          </div>

          {/* Chat Input Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submitQuestion(input);
            }}
            className="flex items-center gap-2 border-t border-[#102F36]/10 bg-white p-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => handleInputChange(e.target.value)}
              onBlur={() => {
                if (input.trim().length === 0) setIsTyping(false);
              }}
              placeholder={t('mentor.inputPlaceholder')}
              aria-label={t('mentor.inputPlaceholder')}
              className="flex-1 rounded-xl border border-[#102F36]/20 bg-[#F5F8F3] px-3.5 py-2.5 text-sm text-[#102F36]"
            />
            <button
              type="submit"
              disabled={sending || input.trim().length < 3}
              aria-label={t('mentor.send')}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#197E83] px-4 text-xs font-semibold text-white whitespace-nowrap transition-colors hover:bg-[#126166] disabled:opacity-45"
            >
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">{t('mentor.send')}</span>
            </button>
          </form>
        </section>

        {/* Sources & Evidence Panel */}
        <aside
          aria-label={t('mentor.sourcesTitle')}
          className={`${mobileContextOpen ? 'block' : 'hidden'} space-y-4 rounded-2xl border border-[#102F36]/12 bg-white p-4 lg:col-span-3 lg:block lg:h-[630px] lg:overflow-y-auto`}
        >
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-[#197E83]" />
            <h2 className="text-sm font-bold text-[#102F36]">
              {t('mentor.sourcesTitle')}
            </h2>
          </div>

          {visibleSources.length === 0 ? (
            <p className="text-xs text-[#4A666B]">{t('mentor.noSources')}</p>
          ) : (
            <ul className="space-y-3">
              {visibleSources.map((src) => (
                <li
                  key={src.id}
                  className="space-y-1.5 rounded-xl border border-[#102F36]/10 bg-[#F5F8F3] p-3.5 text-xs"
                >
                  <p className="font-semibold leading-snug text-[#102F36]">
                    {src.title}
                  </p>
                  <p className="text-[11px] text-[#4A666B]">
                    {[src.author, src.organization, src.year]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                  {src.excerpt && (
                    <p className="leading-relaxed text-[#102F36]/85">
                      {src.excerpt}
                    </p>
                  )}
                  <div className="flex items-center justify-between pt-1 text-[11px]">
                    {src.evidence_status && (
                      <span className="font-semibold text-[#197E83]">
                        {src.evidence_status === 'verified_guideline'
                          ? t('mentor.evidenceVerified')
                          : src.evidence_status === 'academic_reference'
                            ? t('mentor.evidenceAcademic')
                            : t('mentor.evidenceGeneral')}
                      </span>
                    )}
                    {src.url && (
                      <a
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-[#102F36] hover:text-[#197E83]"
                      >
                        <span>URL</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}
