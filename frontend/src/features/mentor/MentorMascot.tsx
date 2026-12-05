import React from 'react';
import { AquiPortrait } from './AquiCompanion';

interface MentorMascotProps {
  thinking?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

/**
 * Lightweight static AQUI portrait wrapper retained for individual assistant chat rows
 * and compact previews. Full animated character lives in <AquiCompanion />.
 */
export function MentorMascot({ thinking = false, size = 'sm' }: MentorMascotProps) {
  const mappedSize = size === 'sm' ? 'sm' : 'md';
  return <AquiPortrait thinking={thinking} size={mappedSize} />;
}
