import React from 'react';
import { Mark } from '@gitroom/frontend/components/new-layout/logo';

// Postloom wordmark (replaces the upstream wordmark at build time, see branding/apply.mjs)
export const LogoTextComponent = () => {
  return (
    <svg
      width="140"
      height="33"
      viewBox="0 0 140 33"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Postloom"
    >
      <g transform="scale(0.55)">
        <Mark />
      </g>
      <text x="40" y="23" fontSize="20" fontWeight="700" fill="currentColor">
        Postloom
      </text>
    </svg>
  );
};
