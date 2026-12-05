import React from 'react';
import type { SpeciesGroupId } from '../types/api';

interface SpeciesIllustrationProps {
  group: SpeciesGroupId | string;
  className?: string;
}

/**
 * Illustrated anatomical freshwater aquaculture species artwork inspired by Mekong Delta farming:
 * - Monopterus albus (Asian Swamp Eel): natural tapered serpentine body, earthy mottled olive-ochre back,
 *   pale golden belly, blunt snout, gill fold, and defined eye.
 * - Oreochromis / Pangasius (Freshwater Fish): sculpted body profile, spiny dorsal fin, translucent caudal &
 *   pectoral fins, operculum, and sunlit scale shimmer.
 * - Litopenaeus / Macrobrachium (Shrimp / Prawn): curved segmented carapace, long sweeping antennae,
 *   rostrum, walking legs (pereiopods), and uropod tail fan.
 */
export function SpeciesIllustration({
  group,
  className = 'w-16 h-10',
}: SpeciesIllustrationProps) {
  if (group === 'eel' || group === 'monopterus_albus') {
    return (
      <svg
        viewBox="0 0 140 68"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="eelBodyGrad" x1="12" y1="20" x2="124" y2="44" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#6D582E" />
            <stop offset="48%" stopColor="#A67A39" />
            <stop offset="85%" stopColor="#B88740" />
            <stop offset="100%" stopColor="#7C5E2D" />
          </linearGradient>
          <linearGradient id="eelBellyGrad" x1="16" y1="40" x2="118" y2="30" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#DFC07D" />
            <stop offset="100%" stopColor="#F2DFAB" />
          </linearGradient>
        </defs>
        {/* Soft water shadow */}
        <path
          d="M16 48C32 39 50 51 70 43C88 36 105 42 122 36"
          stroke="#102F36"
          strokeWidth="6"
          strokeLinecap="round"
          opacity="0.14"
        />
        {/* Elongated natural swamp eel body */}
        <path
          d="M12 41C24 27 42 42 60 32C78 22 96 29 114 25C120 23.5 125 25.5 126 28.5C127 31.5 122 35 115 36.2C97 39.5 80 34 62 43.5C43 53.5 26 40 13 44.5C10 45.5 9.5 43.5 12 41Z"
          fill="url(#eelBodyGrad)"
          stroke="#102F36"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        {/* Pale golden underside */}
        <path
          d="M21 41C35 44.5 48 45.5 62 39.5C78 32.5 96 36.5 114 33.8C119 33 122 31.2 123 29.8"
          stroke="url(#eelBellyGrad)"
          strokeWidth="2.8"
          strokeLinecap="round"
          opacity="0.9"
        />
        {/* Subtle dark olive dorsal mottling spots */}
        <ellipse cx="44" cy="36" rx="3.2" ry="1.6" fill="#46381C" opacity="0.58" />
        <ellipse cx="64" cy="33" rx="3.6" ry="1.7" fill="#46381C" opacity="0.55" />
        <ellipse cx="83" cy="29" rx="3.4" ry="1.6" fill="#46381C" opacity="0.55" />
        <ellipse cx="100" cy="28.5" rx="3" ry="1.5" fill="#46381C" opacity="0.52" />
        {/* Head crease, gill vent & mouth line */}
        <path
          d="M106 27.5C107.8 30 107.5 33.2 105.6 35.2"
          stroke="#2A2413"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <path
          d="M125.5 30.8C122.8 32 119.5 32.2 116.5 31.8"
          stroke="#2A2413"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        {/* Eye with catchlight */}
        <circle cx="118.5" cy="27.8" r="2.1" fill="#102F36" />
        <circle cx="119.1" cy="27.2" r="0.65" fill="#F5F8F3" />
      </svg>
    );
  }

  if (
    group === 'shrimp_prawn' ||
    group === 'litopenaeus_vannamei' ||
    group === 'macrobrachium_rosenbergii'
  ) {
    return (
      <svg
        viewBox="0 0 140 68"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="shrimpShellGrad" x1="28" y1="22" x2="108" y2="42" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#C96D45" />
            <stop offset="50%" stopColor="#E19264" />
            <stop offset="100%" stopColor="#D1784D" />
          </linearGradient>
        </defs>
        {/* Long sweeping antennae */}
        <path
          d="M101 27C113 18 124 16 134 19M102 30C115 26 125 28 133 34M98 25C108 13 120 10 130 11"
          stroke="#A8522E"
          strokeWidth="1.4"
          strokeLinecap="round"
          opacity="0.85"
        />
        {/* Tail fan (uropods) */}
        <path
          d="M34 40L18 46L23 39L17 34L34 37Z"
          fill="#C5623B"
          stroke="#102F36"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        {/* Segmented arched shrimp body */}
        <path
          d="M32 39C28 29 37 19 54 18C70 17 86 21 98 27L108 24.5L101 32C90 38 71 36 53 40C42 42.5 35 43.5 32 39Z"
          fill="url(#shrimpShellGrad)"
          stroke="#102F36"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        {/* Carapace & abdominal segment lines */}
        <path
          d="M47 20C44 26 43 33 44 40M59 18.5C57 25 56 32 57 38.5M71 19.5C70 26 69 32 70 37.5M83 22C82 28 82 32.5 83 36.5"
          stroke="#FCE6D4"
          strokeWidth="1.35"
          strokeLinecap="round"
          opacity="0.82"
        />
        {/* Walking legs (pereiopods) & swimmerets */}
        <path
          d="M52 40L48 51M60 39L57 50M68 38L66 49M76 37.5L76 49M84 37L86 48M91 36L95 46"
          stroke="#102F36"
          strokeWidth="1.35"
          strokeLinecap="round"
        />
        {/* Stalked dark eye */}
        <circle cx="96" cy="26.5" r="2.2" fill="#102F36" />
        <circle cx="96.7" cy="25.8" r="0.65" fill="#F5F8F3" />
      </svg>
    );
  }

  // Freshwater fish (Tilapia / Pangasius)
  return (
    <svg
      viewBox="0 0 140 68"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="fishBodyGrad" x1="36" y1="16" x2="112" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#197E83" />
          <stop offset="48%" stopColor="#55A9A0" />
          <stop offset="100%" stopColor="#D7E9E2" />
        </linearGradient>
      </defs>
      {/* Dorsal fin */}
      <path
        d="M52 21C62 10 82 11 94 21L52 21Z"
        fill="#2B898C"
        stroke="#102F36"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {/* Ventral & anal fins */}
      <path
        d="M54 46L44 54L64 49Z"
        fill="#4F9D98"
        stroke="#102F36"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      {/* Caudal tail fin */}
      <path
        d="M38 34L17 20L23 34L17 48L38 34Z"
        fill="#399291"
        stroke="#102F36"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      {/* Sculpted fish body */}
      <path
        d="M35 34C48 15 88 13 115 33.5C88 54 48 53 35 34Z"
        fill="url(#fishBodyGrad)"
        stroke="#102F36"
        strokeWidth="1.9"
      />
      {/* Lateral line shimmer & subtle tilapia vertical bars */}
      <path
        d="M47 30C62 27 80 27.5 96 31"
        stroke="#F5F8F3"
        strokeWidth="1.6"
        strokeLinecap="round"
        opacity="0.72"
      />
      <path
        d="M62 21V36M72 19V37M82 20V36"
        stroke="#102F36"
        strokeWidth="1.3"
        strokeLinecap="round"
        opacity="0.18"
      />
      {/* Pectoral fin */}
      <path
        d="M84 36C77 38 73 42 75 45C80 45 85 41 87 37"
        fill="#83C9B0"
        stroke="#102F36"
        strokeWidth="1.35"
        strokeLinejoin="round"
      />
      {/* Gill operculum */}
      <path
        d="M91 25C87.5 30.5 87.5 36.5 91 42"
        stroke="#102F36"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      {/* Eye with golden iris ring */}
      <circle cx="101.5" cy="30.5" r="3" fill="#D79560" />
      <circle cx="101.8" cy="30.5" r="1.9" fill="#102F36" />
      <circle cx="102.4" cy="29.8" r="0.65" fill="#F5F8F3" />
    </svg>
  );
}

export function AquaverseMark({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      <rect width="36" height="36" rx="10" fill="#102F36" />
      <circle cx="25.5" cy="11" r="3.1" fill="#D79560" />
      <path
        d="M6.5 21.5C11 16.5 15.5 23.5 20.5 18.5C24.5 14.5 27.2 16.5 29.5 14.8"
        stroke="#83C9B0"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path
        d="M7.5 26.5C12.5 23 17 27.5 22 24C25.5 21.5 27.5 22.5 29.5 21"
        stroke="#197E83"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}
