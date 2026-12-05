import React, { useEffect, useId, useRef, useState } from 'react';
import {
  computeEyeGaze,
  type AquiState,
  type EyeGazeOffset,
} from './aquiStateMachine';

export interface AquiCompanionProps {
  state?: AquiState;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'stage';
  showHabitat?: boolean;
  interactive?: boolean;
  label?: string;
  onInteract?: () => void;
  className?: string;
}

/**
 * AQUI — Official animated full-body 2D aquatic AI companion for AQUAVERSE.
 *
 * Layered, independently articulated SVG character:
 * - Rounded Mekong teal & seafoam hydrodynamic body with ceramic shading and warm amber trim
 * - Cream-colored recessed faceplate framing a Deep River curved digital visor
 * - Expressive state-driven digital eyes with natural blinking & subtle pointer tracking
 * - Independently rigged dorsal sensor antenna, left/right flexible fins, and translucent aquatic tail
 * - Optional Mekong underwater nook habitat with sunlight rays, water reflections, and gentle reeds
 */
export function AquiCompanion({
  state = 'idle',
  size = 'lg',
  showHabitat = false,
  interactive = true,
  label = 'AQUI aquatic companion',
  onInteract,
  className = '',
}: AquiCompanionProps) {
  const uid = useId().replace(/:/g, '');
  const rootRef = useRef<HTMLDivElement | null>(null);

  const [reducedMotion, setReducedMotion] = useState(false);
  const [isBlinking, setIsBlinking] = useState(false);
  const [idleTiltDeg, setIdleTiltDeg] = useState(0);
  const [pointerOffset, setPointerOffset] = useState<EyeGazeOffset | null>(null);
  const [hoverReaction, setHoverReaction] = useState(false);

  const hoverTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(mq.matches);
    update();
    mq.addEventListener?.('change', update);
    return () => mq.removeEventListener?.('change', update);
  }, []);

  // Natural blinking loop (respects reduced motion, cleans up strictly on unmount)
  useEffect(() => {
    if (reducedMotion) return;
    let blinkTimeout: number | null = null;
    let unblinkTimeout: number | null = null;
    let cancelled = false;

    const scheduleBlink = () => {
      const waitMs = 3100 + Math.floor(Math.random() * 2400);
      blinkTimeout = window.setTimeout(() => {
        if (cancelled) return;
        setIsBlinking(true);
        unblinkTimeout = window.setTimeout(() => {
          if (cancelled) return;
          setIsBlinking(false);
          scheduleBlink();
        }, 145);
      }, waitMs);
    };

    scheduleBlink();
    return () => {
      cancelled = true;
      if (blinkTimeout !== null) window.clearTimeout(blinkTimeout);
      if (unblinkTimeout !== null) window.clearTimeout(unblinkTimeout);
    };
  }, [reducedMotion]);

  // Occasional subtle curious head tilt only during calm idle state
  useEffect(() => {
    if (reducedMotion || state !== 'idle') {
      setIdleTiltDeg(0);
      return;
    }
    let tiltTimeout: number | null = null;
    let resetTimeout: number | null = null;
    let cancelled = false;

    const scheduleTilt = () => {
      const waitMs = 5600 + Math.floor(Math.random() * 3400);
      tiltTimeout = window.setTimeout(() => {
        if (cancelled) return;
        setIdleTiltDeg(Math.random() > 0.5 ? 5.5 : -5.5);
        resetTimeout = window.setTimeout(() => {
          if (cancelled) return;
          setIdleTiltDeg(0);
          scheduleTilt();
        }, 1700);
      }, waitMs);
    };

    scheduleTilt();
    return () => {
      cancelled = true;
      if (tiltTimeout !== null) window.clearTimeout(tiltTimeout);
      if (resetTimeout !== null) window.clearTimeout(resetTimeout);
    };
  }, [reducedMotion, state]);

  useEffect(() => {
    return () => {
      if (hoverTimerRef.current !== null) {
        window.clearTimeout(hoverTimerRef.current);
      }
    };
  }, []);

  const triggerHoverWave = () => {
    if (!interactive || state === 'thinking' || state === 'error') return;
    setHoverReaction(true);
    if (hoverTimerRef.current !== null) {
      window.clearTimeout(hoverTimerRef.current);
    }
    hoverTimerRef.current = window.setTimeout(() => {
      setHoverReaction(false);
    }, 1550);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive || reducedMotion || !rootRef.current) return;
    const rect = rootRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    setPointerOffset({ x: nx, y: ny });
  };

  const handlePointerLeave = () => {
    setPointerOffset(null);
  };

  const handleClick = () => {
    triggerHoverWave();
    onInteract?.();
  };

  // Visual posture computed from state + micro-reaction
  const effectiveWave =
    state === 'greeting' || (hoverReaction && state !== 'thinking' && state !== 'error');

  const gaze = computeEyeGaze(state, pointerOffset);

  const postureTransform = (() => {
    if (state === 'listening') return 'translate(3px, 2px) rotate(4deg) scale(1.03)';
    if (state === 'uncertain') return 'translate(0px, 1px) rotate(-8deg)';
    if (state === 'greeting' || hoverReaction) return 'translate(0px, -2px) rotate(3deg)';
    if (state === 'error') return 'translate(0px, 3px) rotate(-3deg)';
    if (state === 'thinking') return 'translate(-1px, -2px) rotate(-4deg)';
    if (idleTiltDeg !== 0) return `rotate(${idleTiltDeg}deg)`;
    return 'rotate(0deg)';
  })();

  const floatClass =
    state === 'success'
      ? 'aqui-float-bounce'
      : state === 'error'
        ? 'aqui-error-nudge'
        : state === 'thinking'
          ? 'aqui-float-slow'
          : 'aqui-float-idle';

  const tailClass =
    state === 'thinking'
      ? 'aqui-tail-slow'
      : state === 'greeting' || state === 'success' || hoverReaction
        ? 'aqui-tail-joy'
        : 'aqui-tail-idle';

  const leftFinClass =
    state === 'speaking'
      ? 'aqui-fin-speak-l'
      : state === 'success'
        ? 'aqui-fin-celebrate-l'
        : 'aqui-fin-left-idle';

  const rightFinClass = effectiveWave
    ? 'aqui-fin-wave'
    : state === 'speaking'
      ? 'aqui-fin-speak-r'
      : state === 'success'
        ? 'aqui-fin-celebrate-r'
        : 'aqui-fin-right-idle';

  const sizeClass =
    size === 'xs'
      ? 'h-12 w-12'
      : size === 'sm'
        ? 'h-16 w-16'
        : size === 'md'
          ? 'h-24 w-24'
          : size === 'stage'
            ? 'h-full w-full'
            : 'h-36 w-36';

  const eyeColor =
    state === 'error'
      ? '#E5A168'
      : state === 'success' || state === 'greeting'
        ? '#9EE2C7'
        : '#83C9B0';

  const showBlink =
    isBlinking &&
    !reducedMotion &&
    state !== 'greeting' &&
    state !== 'success' &&
    state !== 'error';

  return (
    <div
      ref={rootRef}
      data-testid="aqui-companion"
      data-aqui-state={state}
      data-aqui-waving={effectiveWave ? 'true' : 'false'}
      onPointerMove={handlePointerMove}
      onPointerEnter={triggerHoverWave}
      onPointerLeave={handlePointerLeave}
      onClick={handleClick}
      className={`relative select-none ${sizeClass} ${interactive ? 'cursor-pointer' : ''} ${className}`}
    >
      <svg
        viewBox={showHabitat ? '0 0 320 210' : '0 0 180 185'}
        preserveAspectRatio={showHabitat ? 'xMidYMid slice' : 'xMidYMid meet'}
        role="img"
        aria-label={label}
        className="h-full w-full overflow-visible"
      >
        <defs>
          {/* Illustrated aquatic habitat backdrop gradients */}
          <linearGradient id={`${uid}-water`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1B797E" />
            <stop offset="52%" stopColor="#134C56" />
            <stop offset="100%" stopColor="#0D2C34" />
          </linearGradient>
          <linearGradient id={`${uid}-ray`} x1="0" y1="0" x2="0.2" y2="1">
            <stop offset="0%" stopColor="#E6F8F0" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#83C9B0" stopOpacity="0" />
          </linearGradient>

          {/* AQUI layered ceramic teal-seafoam shell */}
          <linearGradient id={`${uid}-shell`} x1="0.18" y1="0.06" x2="0.86" y2="0.96">
            <stop offset="0%" stopColor="#7AD0B8" />
            <stop offset="38%" stopColor="#269294" />
            <stop offset="100%" stopColor="#12555E" />
          </linearGradient>
          <linearGradient id={`${uid}-shell-belly`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#B8E6D7" />
            <stop offset="100%" stopColor="#6BB8A6" />
          </linearGradient>
          <linearGradient id={`${uid}-cream`} x1="0.2" y1="0" x2="0.8" y2="1">
            <stop offset="0%" stopColor="#FBF8EE" />
            <stop offset="65%" stopColor="#EFE7D4" />
            <stop offset="100%" stopColor="#DCCFB3" />
          </linearGradient>
          <linearGradient id={`${uid}-visor`} x1="0.2" y1="0" x2="0.8" y2="1">
            <stop offset="0%" stopColor="#174049" />
            <stop offset="55%" stopColor="#102F36" />
            <stop offset="100%" stopColor="#091D23" />
          </linearGradient>
          <linearGradient id={`${uid}-amber`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#F0BC87" />
            <stop offset="55%" stopColor="#D79560" />
            <stop offset="100%" stopColor="#A66534" />
          </linearGradient>
          <linearGradient id={`${uid}-fin`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#94DBC3" stopOpacity="0.95" />
            <stop offset="55%" stopColor="#2A9696" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#135A63" stopOpacity="0.96" />
          </linearGradient>
          <linearGradient id={`${uid}-tail`} x1="0" y1="0" x2="1" y2="0.9">
            <stop offset="0%" stopColor="#208589" />
            <stop offset="55%" stopColor="#72C6B0" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#B5EAD9" stopOpacity="0.86" />
          </linearGradient>
          <radialGradient id={`${uid}-glow`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#F2C38E" stopOpacity="0.95" />
            <stop offset="55%" stopColor="#D79560" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#D79560" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* OPTIONAL ILLUSTRATED MEKONG AQUATIC HABITAT */}
        {showHabitat && (
          <g aria-hidden="true">
            <rect
              x="0"
              y="0"
              width="320"
              height="210"
              fill={`url(#${uid}-water)`}
            />

            {/* Soft descending tropical sunlight rays */}
            <polygon points="48,0 104,0 144,210 72,210" fill={`url(#${uid}-ray)`} className="animate-aqua-ray" />
            <polygon points="162,0 220,0 264,210 186,210" fill={`url(#${uid}-ray)`} className="animate-aqua-ray" />

            {/* Water-surface reflection shimmer */}
            <path
              d="M -6 17 Q 48 11, 102 17 T 212 17 T 326 15"
              fill="none"
              stroke="#B8EBDC"
              strokeWidth="2.2"
              strokeLinecap="round"
              className="aqui-water-surface"
            />
            <path
              d="M 24 26 Q 92 21, 160 26 T 296 25"
              fill="none"
              stroke="#83C9B0"
              strokeWidth="1.2"
              strokeLinecap="round"
              opacity="0.45"
              className="aqui-water-surface"
            />

            {/* Soft sandy riverbed shelf */}
            <path
              d="M 0 186 Q 96 174, 190 183 T 320 178 L 320 210 L 0 210 Z"
              fill="#0A232A"
              opacity="0.72"
            />
            <ellipse cx="160" cy="186" rx="50" ry="7.5" fill="#07181E" opacity="0.52" />

            {/* Subtle freshwater reeds framing the corners */}
            <g className="animate-aqua-sway" style={{ transformOrigin: '28px 206px' }}>
              <path
                d="M 28 206 Q 18 172, 30 142"
                fill="none"
                stroke="#467C6B"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <path
                d="M 28 206 Q 40 176, 44 152"
                fill="none"
                stroke="#6F8E64"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
            </g>
            <g className="animate-aqua-sway" style={{ transformOrigin: '292px 206px' }}>
              <path
                d="M 292 206 Q 302 172, 290 144"
                fill="none"
                stroke="#467C6B"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <path
                d="M 292 206 Q 278 178, 274 156"
                fill="none"
                stroke="#6F8E64"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </g>

            {/* 3 minimal ambient water motes */}
            <circle cx="64" cy="94" r="2.2" fill="#B8EBDC" opacity="0.42" />
            <circle cx="258" cy="76" r="2.8" fill="#B8EBDC" opacity="0.34" />
            <circle cx="242" cy="138" r="1.8" fill="#D79560" opacity="0.38" />
          </g>
        )}

        {/* FULL-BODY ARTICULATED AQUI RIG */}
        <g transform={showHabitat ? 'translate(70, 14)' : 'translate(0, 4)'}>
          {/* Ground/water buoyant shadow for non-habitat (floating) mode */}
          {!showHabitat && (
            <ellipse cx="90" cy="168" rx="34" ry="6.5" fill="#102F36" opacity="0.22" />
          )}

          {/* Layer 1: Primary buoyant float / celebratory bounce wrapper */}
          <g className={floatClass}>
            {/* Layer 2: Expressive body tilt & forward-lean posture */}
            <g
              style={{
                transformOrigin: '90px 104px',
                transform: postureTransform,
                transition: reducedMotion ? 'none' : 'transform 340ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              {/* === ARTICULATED AQUATIC TAIL (curves from lower rear torso) === */}
              <g
                className={tailClass}
                style={{ transformOrigin: '90px 136px' }}
              >
                {/* Warm amber tail cuff connector */}
                <path
                  d="M 80 132 Q 90 139, 100 132 L 97 143 Q 90 147, 83 143 Z"
                  fill={`url(#${uid}-amber)`}
                  stroke="#102F36"
                  strokeWidth="1.5"
                />
                {/* Articulated tail stem & twin graceful fluke lobes */}
                <path
                  d="M 84 141 C 82 152, 66 158, 52 153 C 62 164, 77 167, 89 158 C 101 168, 118 165, 128 153 C 113 158, 98 152, 96 141 Z"
                  fill={`url(#${uid}-tail)`}
                  stroke="#102F36"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
                {/* Delicate translucent fin ray details */}
                <path
                  d="M 86 146 Q 74 156, 61 156 M 94 146 Q 106 156, 119 156 M 90 145 L 90 156"
                  fill="none"
                  stroke="#D9F5EC"
                  strokeWidth="1.15"
                  strokeLinecap="round"
                  opacity="0.72"
                />
              </g>

              {/* === LEFT ARTICULATED SIDE FIN === */}
              <g
                className={leftFinClass}
                style={{
                  transformOrigin: '48px 104px',
                  transform:
                    state === 'listening'
                      ? 'rotate(14deg)'
                      : state === 'uncertain'
                        ? 'rotate(24deg)'
                        : state === 'error'
                          ? 'rotate(-10deg)'
                          : undefined,
                }}
              >
                {/* Flexible seafoam flipper-fin */}
                <path
                  d="M 50 96 C 32 94, 18 106, 22 118 C 26 128, 42 123, 52 114 Z"
                  fill={`url(#${uid}-fin)`}
                  stroke="#102F36"
                  strokeWidth="1.7"
                  strokeLinejoin="round"
                />
                <path
                  d="M 45 104 Q 34 108, 28 114"
                  fill="none"
                  stroke="#D9F5EC"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                  opacity="0.7"
                />
                {/* Amber shoulder joint rivet */}
                <circle
                  cx="48"
                  cy="104"
                  r="5.2"
                  fill={`url(#${uid}-amber)`}
                  stroke="#102F36"
                  strokeWidth="1.5"
                />
                <circle cx="47" cy="102.8" r="1.4" fill="#FFF3E2" opacity="0.8" />
              </g>

              {/* === RIGHT ARTICULATED SIDE FIN (waves on greeting & hover/tap) === */}
              <g
                className={rightFinClass}
                style={{
                  transformOrigin: '132px 104px',
                  transform:
                    state === 'listening' && !effectiveWave
                      ? 'rotate(-14deg)'
                      : state === 'error'
                        ? 'rotate(10deg)'
                        : undefined,
                }}
              >
                <path
                  d="M 130 96 C 148 94, 162 106, 158 118 C 154 128, 138 123, 128 114 Z"
                  fill={`url(#${uid}-fin)`}
                  stroke="#102F36"
                  strokeWidth="1.7"
                  strokeLinejoin="round"
                />
                <path
                  d="M 135 104 Q 146 108, 152 114"
                  fill="none"
                  stroke="#D9F5EC"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                  opacity="0.7"
                />
                <circle
                  cx="132"
                  cy="104"
                  r="5.2"
                  fill={`url(#${uid}-amber)`}
                  stroke="#102F36"
                  strokeWidth="1.5"
                />
                <circle cx="131" cy="102.8" r="1.4" fill="#FFF3E2" opacity="0.8" />
              </g>

              {/* === DORSAL SENSOR ANTENNA CREST === */}
              <g
                style={{
                  transformOrigin: '90px 44px',
                  transform:
                    state === 'listening'
                      ? 'rotate(7deg)'
                      : state === 'uncertain'
                        ? 'rotate(-10deg)'
                        : 'rotate(0deg)',
                  transition: reducedMotion ? 'none' : 'transform 260ms ease-out',
                }}
              >
                {/* Brushed amber base mount */}
                <path
                  d="M 81 44 Q 90 38, 99 44 L 96 49 L 84 49 Z"
                  fill={`url(#${uid}-amber)`}
                  stroke="#102F36"
                  strokeWidth="1.4"
                />
                {/* Curved aquatic hydro-sensor stalk */}
                <path
                  d="M 90 42 C 90 30, 96 22, 102 18"
                  fill="none"
                  stroke="#197E83"
                  strokeWidth="3.6"
                  strokeLinecap="round"
                />
                <path
                  d="M 90 42 C 90 30, 96 22, 102 18"
                  fill="none"
                  stroke="#83C9B0"
                  strokeWidth="1.3"
                  strokeLinecap="round"
                />
                {/* Glowing pearl sensor tip */}
                {(state === 'thinking' || state === 'greeting' || state === 'success') && (
                  <circle
                    cx="103"
                    cy="17"
                    r="11"
                    fill={`url(#${uid}-glow)`}
                    className={state === 'thinking' ? 'aqui-antenna-pulse' : ''}
                    style={{ transformOrigin: '103px 17px' }}
                  />
                )}
                <circle
                  cx="103"
                  cy="17"
                  r="5"
                  fill={state === 'error' ? '#D76A4E' : state === 'thinking' ? '#F5C487' : '#D79560'}
                  stroke="#102F36"
                  strokeWidth="1.5"
                />
                <circle cx="101.6" cy="15.4" r="1.6" fill="#FFF7EA" />
              </g>

              {/* === MAIN HYDRODYNAMIC COMPACT TORSO & HEAD SHELL === */}
              <g>
                {/* Outer rounded capsule-drop silhouette */}
                <path
                  d="M 90 44 C 122 44, 138 66, 136 97 C 134 121, 118 137, 90 137 C 62 137, 46 121, 44 97 C 42 66, 58 44, 90 44 Z"
                  fill={`url(#${uid}-shell)`}
                  stroke="#102F36"
                  strokeWidth="2"
                />

                {/* Soft upper ceramic highlight */}
                <path
                  d="M 66 53 C 77 47, 103 47, 114 53"
                  fill="none"
                  stroke="#C5F2E4"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  opacity="0.58"
                />

                {/* Subtle lower seafoam belly plating & amber chest emblem */}
                <path
                  d="M 60 118 C 72 126, 108 126, 120 118 C 114 130, 103 135, 90 135 C 77 135, 66 130, 60 118 Z"
                  fill={`url(#${uid}-shell-belly)`}
                  opacity="0.92"
                />
                {/* Warm amber collar trim arc */}
                <path
                  d="M 63 114 Q 90 123, 117 114"
                  fill="none"
                  stroke={`url(#${uid}-amber)`}
                  strokeWidth="3.2"
                  strokeLinecap="round"
                />
                {/* Tiny hydro-status indicator pearl on belly */}
                <circle
                  cx="90"
                  cy="126"
                  r="3.2"
                  fill={state === 'error' ? '#E07A55' : '#D79560'}
                  stroke="#102F36"
                  strokeWidth="1.2"
                />

                {/* Subtle side gill vents (authentic aquatic robot craftsmanship) */}
                <g stroke="#102F36" strokeWidth="1.3" strokeLinecap="round" opacity="0.45">
                  <path d="M 49 91 Q 52 93, 49 95" fill="none" />
                  <path d="M 50 98 Q 53 100, 50 102" fill="none" />
                  <path d="M 131 91 Q 128 93, 131 95" fill="none" />
                  <path d="M 130 98 Q 127 100, 130 102" fill="none" />
                </g>

                {/* === CREAM-COLORED RECESSED FACEPLATE === */}
                <rect
                  x="53"
                  y="56"
                  width="74"
                  height="54"
                  rx="24"
                  fill={`url(#${uid}-cream)`}
                  stroke="#102F36"
                  strokeWidth="1.8"
                />
                {/* Subtle inner warm cream rim bevel */}
                <rect
                  x="55.5"
                  y="58.5"
                  width="69"
                  height="49"
                  rx="21.5"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="1.2"
                  opacity="0.72"
                />

                {/* === DEEP RIVER CURVED DIGITAL VISOR === */}
                <rect
                  x="60"
                  y="63"
                  width="60"
                  height="40"
                  rx="17"
                  fill={`url(#${uid}-visor)`}
                  stroke="#102F36"
                  strokeWidth="1.2"
                />
                {/* Delicate curved glass sheen on visor */}
                <path
                  d="M 68 69 Q 90 65, 112 69"
                  fill="none"
                  stroke="#9EE2C7"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  opacity="0.22"
                />

                {/* Warm amber cheek blushes during greeting / success / speaking */}
                {(state === 'greeting' || state === 'success' || hoverReaction) && (
                  <g opacity="0.55">
                    <ellipse cx="67" cy="89" rx="4.2" ry="2.2" fill="#E69B66" />
                    <ellipse cx="113" cy="89" rx="4.2" ry="2.2" fill="#E69B66" />
                  </g>
                )}

                {/* === EXPRESSIVE DIGITAL EYES (with gaze tracking + natural blinking) === */}
                <g
                  style={{
                    transform: `translate(${gaze.x}px, ${gaze.y}px)`,
                    transition: reducedMotion ? 'none' : 'transform 160ms ease-out',
                  }}
                >
                  {state === 'greeting' || state === 'success' ? (
                    /* Happy curved joyful crescent eyes */
                    <g
                      fill="none"
                      stroke={eyeColor}
                      strokeWidth="3.2"
                      strokeLinecap="round"
                    >
                      <path d="M 71 82 Q 77 73, 83 82" />
                      <path d="M 97 82 Q 103 73, 109 82" />
                    </g>
                  ) : showBlink ? (
                    /* Natural gentle blink */
                    <g stroke={eyeColor} strokeWidth="2.6" strokeLinecap="round">
                      <line x1="71" y1="81" x2="82" y2="81" />
                      <line x1="98" y1="81" x2="109" y2="81" />
                    </g>
                  ) : state === 'error' ? (
                    /* Mildly concerned, calm recoverable expression */
                    <g>
                      <ellipse cx="77" cy="82" rx="4.6" ry="5.2" fill={eyeColor} />
                      <ellipse cx="103" cy="82" rx="4.6" ry="5.2" fill={eyeColor} />
                      <circle cx="75.6" cy="80.2" r="1.4" fill="#FFF7EA" />
                      <circle cx="101.6" cy="80.2" r="1.4" fill="#FFF7EA" />
                      {/* Concerned tilted brows */}
                      <path
                        d="M 70 74 L 82 77 M 110 74 L 98 77"
                        stroke="#F0BC87"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                    </g>
                  ) : state === 'uncertain' ? (
                    /* Curious asymmetric thoughtful eyes */
                    <g>
                      <ellipse cx="77" cy="81" rx="4.5" ry="5.6" fill={eyeColor} />
                      <ellipse cx="103" cy="82.5" rx="4.5" ry="4.2" fill={eyeColor} />
                      <circle cx="75.5" cy="79" r="1.5" fill="#F5F8F3" />
                      <circle cx="101.8" cy="81" r="1.3" fill="#F5F8F3" />
                      <path
                        d="M 71 72 Q 77 70, 82 73"
                        fill="none"
                        stroke="#83C9B0"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                      />
                      <path
                        d="M 98 76 L 109 75"
                        fill="none"
                        stroke="#83C9B0"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                      />
                    </g>
                  ) : state === 'listening' ? (
                    /* Attentive focused slightly widened eyes */
                    <g>
                      <rect x="72" y="74.5" width="9.5" height="12.5" rx="4.8" fill={eyeColor} />
                      <rect x="98.5" y="74.5" width="9.5" height="12.5" rx="4.8" fill={eyeColor} />
                      <circle cx="75.3" cy="78" r="1.8" fill="#F5F8F3" />
                      <circle cx="101.8" cy="78" r="1.8" fill="#F5F8F3" />
                      <circle cx="78.8" cy="83.5" r="0.9" fill="#F5F8F3" opacity="0.65" />
                      <circle cx="105.3" cy="83.5" r="0.9" fill="#F5F8F3" opacity="0.65" />
                    </g>
                  ) : state === 'thinking' ? (
                    /* Thoughtful slightly narrowed eyes glancing upward */
                    <g>
                      <rect x="72" y="76.5" width="9.5" height="9" rx="4.5" fill={eyeColor} />
                      <rect x="98.5" y="76.5" width="9.5" height="9" rx="4.5" fill={eyeColor} />
                      <circle cx="78" cy="78.5" r="1.7" fill="#FFF7EA" />
                      <circle cx="104.5" cy="78.5" r="1.7" fill="#FFF7EA" />
                    </g>
                  ) : (
                    /* Warm, friendly intelligent idle / speaking eyes */
                    <g>
                      <rect x="72.5" y="75.5" width="9" height="11.5" rx="4.5" fill={eyeColor} />
                      <rect x="98.5" y="75.5" width="9" height="11.5" rx="4.5" fill={eyeColor} />
                      <circle cx="75.5" cy="78.8" r="1.7" fill="#F5F8F3" />
                      <circle cx="101.5" cy="78.8" r="1.7" fill="#F5F8F3" />
                    </g>
                  )}
                </g>

                {/* === EXPRESSIVE FACEPLATE MOUTH / VOICE DISPLAY === */}
                {state === 'speaking' ? (
                  /* Organic subtle conversational waveform display (no fake phoneme lip-sync) */
                  <g fill="#83C9B0">
                    <rect
                      x="81"
                      y="91"
                      width="2.6"
                      height="6.5"
                      rx="1.3"
                      className="aqui-talk-bar-1"
                      style={{ transformOrigin: '82.3px 94.25px' }}
                    />
                    <rect
                      x="85.8"
                      y="89.8"
                      width="2.6"
                      height="8.8"
                      rx="1.3"
                      className="aqui-talk-bar-2"
                      style={{ transformOrigin: '87.1px 94.2px' }}
                    />
                    <rect
                      x="90.6"
                      y="89.4"
                      width="2.6"
                      height="9.4"
                      rx="1.3"
                      className="aqui-talk-bar-3"
                      style={{ transformOrigin: '91.9px 94.1px' }}
                    />
                    <rect
                      x="95.4"
                      y="91"
                      width="2.6"
                      height="6.5"
                      rx="1.3"
                      className="aqui-talk-bar-1"
                      style={{ transformOrigin: '96.7px 94.25px' }}
                    />
                  </g>
                ) : state === 'success' ? (
                  <path
                    d="M 82 91.5 Q 90 99, 98 91.5"
                    fill="none"
                    stroke="#9EE2C7"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                ) : state === 'greeting' || hoverReaction ? (
                  <path
                    d="M 83 92 Q 90 98, 97 92"
                    fill="none"
                    stroke="#9EE2C7"
                    strokeWidth="2.3"
                    strokeLinecap="round"
                  />
                ) : state === 'listening' ? (
                  <circle cx="90" cy="94" r="2.2" fill="#83C9B0" opacity="0.9" />
                ) : state === 'thinking' ? (
                  <path
                    d="M 84.5 94 Q 87.5 92.5, 90 94 T 95.5 94"
                    fill="none"
                    stroke="#F0BC87"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                ) : state === 'uncertain' ? (
                  <path
                    d="M 85 95 Q 90 93.2, 95 94.5"
                    fill="none"
                    stroke="#D79560"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                ) : state === 'error' ? (
                  <path
                    d="M 85 96.5 Q 90 93, 95 96.5"
                    fill="none"
                    stroke="#E5A168"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                  />
                ) : (
                  /* Calm, trustworthy gentle smile */
                  <path
                    d="M 84 92.5 Q 90 96.8, 96 92.5"
                    fill="none"
                    stroke="#83C9B0"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                  />
                )}
              </g>

              {/* === THOUGHT BUBBLES (visible ONLY while backend request is pending) === */}
              {state === 'thinking' && (
                <g aria-hidden="true">
                  <circle
                    cx="119"
                    cy="34"
                    r="3.2"
                    fill="#F5F8F3"
                    fillOpacity="0.9"
                    stroke="#197E83"
                    strokeWidth="1"
                    className="aqui-thought-1"
                  />
                  <circle
                    cx="129"
                    cy="24"
                    r="4.6"
                    fill="#F5F8F3"
                    fillOpacity="0.92"
                    stroke="#197E83"
                    strokeWidth="1"
                    className="aqui-thought-2"
                  />
                  <g className="aqui-thought-3">
                    <circle
                      cx="142"
                      cy="14"
                      r="7.2"
                      fill="#F5F8F3"
                      fillOpacity="0.95"
                      stroke="#197E83"
                      strokeWidth="1.1"
                    />
                    <circle cx="139" cy="14" r="1.1" fill="#197E83" />
                    <circle cx="142" cy="14" r="1.1" fill="#D79560" />
                    <circle cx="145" cy="14" r="1.1" fill="#197E83" />
                  </g>
                </g>
              )}

              {/* === SUBTLE CURIOUS '?' WATER DROPLET FOR UNCERTAIN / MISSING EVIDENCE === */}
              {state === 'uncertain' && (
                <g aria-hidden="true">
                  <circle
                    cx="132"
                    cy="38"
                    r="9.5"
                    fill="#F5F8F3"
                    fillOpacity="0.94"
                    stroke="#D79560"
                    strokeWidth="1.4"
                  />
                  <text
                    x="132"
                    y="42"
                    textAnchor="middle"
                    fill="#102F36"
                    fontSize="11.5"
                    fontWeight="700"
                    fontFamily="var(--font-mono)"
                  >
                    ?
                  </text>
                </g>
              )}
            </g>
          </g>
        </g>
      </svg>
    </div>
  );
}

interface AquiPortraitProps {
  size?: 'xs' | 'sm' | 'md';
  thinking?: boolean;
  className?: string;
}

/**
 * Simplified, lightweight static AQUI portrait used beside individual assistant chat messages.
 * Keeps individual chat rows clean and low-cost while the main full-body animated AQUI
 * lives in the dedicated companion stage.
 */
export function AquiPortrait({
  size = 'sm',
  thinking = false,
  className = '',
}: AquiPortraitProps) {
  const uid = useId().replace(/:/g, '');
  const dim =
    size === 'xs'
      ? 'h-7 w-7'
      : size === 'md'
        ? 'h-11 w-11'
        : 'h-9 w-9';

  return (
    <div
      className={`relative shrink-0 ${dim} ${className}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 64 64" className="h-full w-full">
        <defs>
          <linearGradient id={`${uid}-p-shell`} x1="0.15" y1="0.1" x2="0.85" y2="0.95">
            <stop offset="0%" stopColor="#7AD0B8" />
            <stop offset="50%" stopColor="#1F8A8C" />
            <stop offset="100%" stopColor="#104952" />
          </linearGradient>
        </defs>
        {/* Subtle aquatic aura circle */}
        <circle
          cx="32"
          cy="34"
          r="27"
          fill="#EDF5F0"
          stroke={thinking ? '#D79560' : '#83C9B0'}
          strokeWidth="2"
        />
        {/* Tiny dorsal antenna */}
        <path d="M 32 14 Q 33 8, 37 6" fill="none" stroke="#197E83" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="38" cy="6" r="3" fill={thinking ? '#F0BC87' : '#D79560'} stroke="#102F36" strokeWidth="1" />
        {/* Rounded head shell */}
        <path
          d="M 32 14 C 46 14, 53 24, 52 38 C 51 49, 44 55, 32 55 C 20 55, 13 49, 12 38 C 11 24, 18 14, 32 14 Z"
          fill={`url(#${uid}-p-shell)`}
          stroke="#102F36"
          strokeWidth="1.6"
        />
        {/* Cream faceplate */}
        <rect x="17" y="21" width="30" height="23" rx="10" fill="#F6F1E2" stroke="#102F36" strokeWidth="1.2" />
        {/* Deep river visor */}
        <rect x="20" y="24" width="24" height="17" rx="7.5" fill="#102F36" />
        {/* Expressive seafoam eyes */}
        <rect x="24.5" y="29" width="4" height="5.5" rx="2" fill="#83C9B0" />
        <rect x="35.5" y="29" width="4" height="5.5" rx="2" fill="#83C9B0" />
        {/* Warm gentle smile */}
        <path
          d={thinking ? 'M 29 37.5 L 35 37.5' : 'M 28.5 36.8 Q 32 39.5, 35.5 36.8'}
          fill="none"
          stroke={thinking ? '#F0BC87' : '#83C9B0'}
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
