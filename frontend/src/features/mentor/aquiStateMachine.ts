import type { MentorReply } from '../../types/api';

export type AquiState =
  | 'idle'
  | 'greeting'
  | 'listening'
  | 'thinking'
  | 'speaking'
  | 'success'
  | 'uncertain'
  | 'error';

export type AquiTransientState = 'greeting' | 'speaking' | 'success' | 'uncertain';

export interface AquiStateSignals {
  isSending: boolean;
  hasError: boolean;
  isTyping: boolean;
  transientState: AquiTransientState | null;
}

export interface EyeGazeOffset {
  x: number;
  y: number;
}

/**
 * Pure deterministic priority resolver for AQUI's animation state.
 * Backend pending ('thinking') and recoverable failure ('error') always take precedence
 * over ambient or transient gestures so AQUI never falsely celebrates or appears to know
 * an answer before the backend responds.
 */
export function resolveAquiState(signals: AquiStateSignals): AquiState {
  if (signals.isSending) return 'thinking';
  if (signals.hasError) return 'error';
  if (signals.transientState) return signals.transientState;
  if (signals.isTyping) return 'listening';
  return 'idle';
}

/**
 * Determines the honest post-speaking settle state based strictly on the real
 * backend MentorReply basis and limitation evidence.
 * Never triggers 'success' randomly.
 */
export function derivePostReplyState(reply: MentorReply): 'uncertain' | 'success' | null {
  const hasLimitedEvidence =
    reply.basis.includes('limited_evidence') ||
    Boolean(reply.limitation_note && reply.limitation_note.trim().length > 0 && reply.sources.length === 0 && !reply.basis.includes('farm_records'));

  if (hasLimitedEvidence) {
    return 'uncertain';
  }

  const isGrounded =
    reply.basis.includes('farm_records') ||
    reply.basis.includes('retrieved_knowledge') ||
    reply.basis.includes('saved_simulation');

  if (isGrounded) {
    return 'success';
  }

  return null;
}

/**
 * Computes clamped eye gaze coordinates inside AQUI's faceplate visor bounds.
 */
export function computeEyeGaze(
  state: AquiState,
  pointerOffset: EyeGazeOffset | null
): EyeGazeOffset {
  if (state === 'thinking') {
    return { x: 2.2, y: -2.0 };
  }
  if (state === 'error') {
    return { x: 0, y: 1.4 };
  }
  if (state === 'uncertain') {
    return { x: -1.6, y: -1.0 };
  }
  if (state === 'listening' && !pointerOffset) {
    // Attentively look slightly toward the chat input / user conversation
    return { x: 2.2, y: 1.6 };
  }
  if (!pointerOffset) {
    return { x: 0, y: 0 };
  }

  const maxX = 3.2;
  const maxY = 2.4;
  return {
    x: Math.max(-maxX, Math.min(maxX, pointerOffset.x * maxX)),
    y: Math.max(-maxY, Math.min(maxY, pointerOffset.y * maxY)),
  };
}
