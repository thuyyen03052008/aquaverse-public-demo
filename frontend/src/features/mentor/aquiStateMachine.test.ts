import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeEyeGaze,
  derivePostReplyState,
  resolveAquiState,
} from './aquiStateMachine';
import type { MentorReply } from '../../types/api';

test('resolveAquiState gives highest priority to pending backend requests (thinking)', () => {
  assert.equal(
    resolveAquiState({
      isSending: true,
      hasError: true,
      isTyping: true,
      transientState: 'success',
    }),
    'thinking'
  );
});

test('resolveAquiState surfaces error over transient or typing states when not sending', () => {
  assert.equal(
    resolveAquiState({
      isSending: false,
      hasError: true,
      isTyping: true,
      transientState: 'greeting',
    }),
    'error'
  );
});

test('resolveAquiState follows transient -> listening -> idle order cleanly', () => {
  assert.equal(
    resolveAquiState({
      isSending: false,
      hasError: false,
      isTyping: true,
      transientState: 'speaking',
    }),
    'speaking'
  );
  assert.equal(
    resolveAquiState({
      isSending: false,
      hasError: false,
      isTyping: true,
      transientState: null,
    }),
    'listening'
  );
  assert.equal(
    resolveAquiState({
      isSending: false,
      hasError: false,
      isTyping: false,
      transientState: null,
    }),
    'idle'
  );
});

test('derivePostReplyState returns uncertain for limited_evidence and success only for grounded replies', () => {
  const limitedReply: MentorReply = {
    answer: 'Chưa có đủ dữ liệu.',
    basis: ['limited_evidence'],
    sources: [],
    used_farm_context: false,
    limitation_note: 'Thiếu nhật ký đo nước.',
  };
  assert.equal(derivePostReplyState(limitedReply), 'uncertain');

  const groundedReply: MentorReply = {
    answer: 'Bể A05 ghi nhận 4.8 kg thức ăn.',
    basis: ['farm_records', 'retrieved_knowledge'],
    sources: [{ id: 's1', title: 'Hướng dẫn nuôi lươn' }],
    used_farm_context: true,
  };
  assert.equal(derivePostReplyState(groundedReply), 'success');

  const generalReply: MentorReply = {
    answer: 'Xin chào!',
    basis: ['general_explanation'],
    sources: [],
    used_farm_context: false,
  };
  assert.equal(derivePostReplyState(generalReply), null);
});

test('computeEyeGaze clamps pointer coordinates safely inside faceplate bounds', () => {
  const clamped = computeEyeGaze('idle', { x: 10, y: -10 });
  assert.equal(clamped.x, 3.2);
  assert.equal(clamped.y, -2.4);

  const listeningGaze = computeEyeGaze('listening', null);
  assert.ok(listeningGaze.x > 0 && listeningGaze.y > 0);
});
