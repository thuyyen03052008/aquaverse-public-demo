import type {
  AppMode,
  AskRequest,
  LanguageCode,
  MentorConversation,
  MentorReply,
  MentorSavedMessage,
  MentorSourceItem,
  MentorStatusResponse,
} from '../types/api';
import { demoAdapter } from '../demo/demoAdapter';
import { apiRequest } from './client';

export async function getMentorStatus(
  mode: AppMode
): Promise<MentorStatusResponse> {
  if (mode === 'preview') {
    return demoAdapter.getMentorStatus();
  }
  const raw = await apiRequest<Record<string, unknown>>('/api/mentor/status');
  const rawMode = String(raw.mode ?? (raw.llm_enabled ? 'rag_connected' : 'evidence_only'));
  return {
    mode:
      rawMode === 'rag_llm' ? 'rag_connected'
        : rawMode === 'rag_connected' || rawMode === 'evidence_only'
        ? rawMode
        : raw.available === false
          ? 'unavailable'
          : 'evidence_only',
    provider: typeof raw.provider === 'string' ? raw.provider : null,
    knowledge_ready: raw.knowledge_ready !== false,
    source_count: typeof raw.source_count === 'number' ? raw.source_count : 0,
  };
}

export async function getMentorSources(
  mode: AppMode
): Promise<MentorSourceItem[]> {
  if (mode === 'preview') {
    return demoAdapter.getMentorSources();
  }
  const raw = await apiRequest<Array<Record<string, unknown>> | { sources?: Array<Record<string, unknown>> }>(
    '/api/mentor/sources'
  );
  const list = Array.isArray(raw) ? raw : raw.sources ?? [];
  return list.map(source => ({
    id: String(source.id ?? ''), title: String(source.title ?? ''),
    author: Array.isArray(source.authors) ? source.authors.join(', ') : null,
    year: typeof source.year === 'number' || typeof source.year === 'string' ? source.year : null,
    url: typeof source.url === 'string' ? source.url : null,
    species_ids: source.species_id ? [String(source.species_id)] : [],
    evidence_status: typeof source.review_status === 'string' ? source.review_status : undefined,
    excerpt: typeof source.context === 'string' ? source.context : undefined,
  }));
}

export async function askMentor(
  mode: AppMode,
  req: AskRequest,
  lang: LanguageCode
): Promise<MentorReply> {
  if (mode === 'preview') {
    return demoAdapter.askMentor(req, lang);
  }
  const raw = await apiRequest<Record<string, unknown>>('/api/mentor/ask', {
    method: 'POST',
    body: {
      question: req.question,
      species_id: req.species_id ?? 'monopterus_albus',
      history: (req.history ?? []).slice(-6),
      cycle_id: req.cycle_id ?? null,
      scenario_ids: req.scenario_ids ?? null,
    },
  });

  const rawSources = Array.isArray(raw.sources) ? raw.sources
    : Array.isArray(raw.citations) ? raw.citations
    : Array.isArray(raw.evidence) ? raw.evidence : [];
  const sources: MentorSourceItem[] = rawSources
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map((item, index) => ({
      id: String(item.id ?? item.source_id ?? index),
      title: String(item.title ?? item.source_title ?? item.source ?? 'Referenced evidence'),
      url: typeof item.url === 'string' ? item.url : null,
      year: typeof item.year === 'number' || typeof item.year === 'string' ? item.year : null,
      excerpt: typeof item.excerpt === 'string' ? item.excerpt
        : typeof item.text === 'string' ? item.text : undefined,
      evidence_status: typeof item.review_status === 'string' ? item.review_status : undefined,
    }));
  const basis: MentorReply['basis'] = [];
  if (raw.farm_snapshot || raw.used_farm_context || raw.farm_context_used || raw.mode === 'farm_data') {
    basis.push('farm_records');
  }
  if (raw.intent === 'saved_simulation') basis.push('saved_simulation');
  if (sources.length > 0) basis.push('retrieved_knowledge');
  if (basis.length === 0) basis.push('general_explanation');
  return {
    answer: String(raw.answer ?? raw.response ?? ''),
    basis,
    used_farm_context: Boolean(raw.farm_snapshot || raw.used_farm_context || raw.farm_context_used),
    context_summary: typeof raw.context_summary === 'string' ? raw.context_summary : null,
    sources,
    limitation_note: typeof raw.warning === 'string' ? raw.warning
      : typeof raw.limitation_note === 'string' ? raw.limitation_note : null,
    mode: typeof raw.mode === 'string' ? raw.mode : undefined,
  };
}

export async function listMentorConversations(
  mode: AppMode
): Promise<MentorConversation[]> {
  if (mode === 'preview') return demoAdapter.listConversations();
  const raw = await apiRequest<MentorConversation[] | { conversations?: MentorConversation[] }>(
    '/api/mentor/conversations'
  );
  return Array.isArray(raw) ? raw : raw.conversations ?? [];
}

export async function createMentorConversation(
  mode: AppMode,
  title: string,
  cycleId: number | null
): Promise<MentorConversation> {
  if (mode === 'preview') return demoAdapter.createConversation(title, cycleId);
  return apiRequest<MentorConversation>('/api/mentor/conversations', {
    method: 'POST',
    body: { title, cycle_id: cycleId },
  });
}

export async function listMentorMessages(
  mode: AppMode,
  conversationId: number
): Promise<MentorSavedMessage[]> {
  if (mode === 'preview') return demoAdapter.listMessages(conversationId);
  const raw = await apiRequest<MentorSavedMessage[] | { messages?: MentorSavedMessage[] }>(
    `/api/mentor/conversations/${conversationId}/messages`
  );
  return Array.isArray(raw) ? raw : raw.messages ?? [];
}

export async function saveMentorMessage(
  mode: AppMode,
  conversationId: number,
  role: 'user' | 'assistant',
  content: string,
  reply?: MentorReply | null
): Promise<MentorSavedMessage> {
  if (mode === 'preview') {
    return demoAdapter.saveMessage(conversationId, role, content, reply);
  }
  return apiRequest<MentorSavedMessage>(
    `/api/mentor/conversations/${conversationId}/messages`,
    {
      method: 'POST',
      body: {
        role,
        content,
        reply: reply ?? null,
      },
    }
  );
}

export async function deleteMentorConversation(
  mode: AppMode,
  conversationId: number
): Promise<void> {
  if (mode === 'preview') {
    demoAdapter.deleteConversation(conversationId);
    return;
  }
  await apiRequest(`/api/mentor/conversations/${conversationId}`, {
    method: 'DELETE',
  });
}
