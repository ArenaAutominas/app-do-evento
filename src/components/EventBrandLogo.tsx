import React from 'react';
import type { VerticalId } from '../types/participant';

interface EventBrandLogoProps {
  verticalId: VerticalId;
  size?: 'sm' | 'md';
  showWordmark?: boolean;
}

export const EventBrandLogo: React.FC<EventBrandLogoProps> = ({
  verticalId,
  size = 'md',
  showWordmark = true,
}) => {
  const iconBox = size === 'sm' ? 'w-6 h-6' : 'w-7 h-7';
  const textSize = size === 'sm' ? 'text-[13px]' : 'text-[15px]';

  if (verticalId === 'arena-auto') {
    return (
      <span className="inline-flex items-center gap-2 whitespace-nowrap shrink-0">
        <svg
          viewBox="0 0 36 36"
          className={`${iconBox} shrink-0`}
          fill="none"
          aria-hidden="true"
        >
          <rect width="36" height="36" rx="10" fill="url(#arenaAutoGrad)" />
          {/* Escudo aerodinâmico + pista em chevron */}
          <path
            d="M8.5 22.5C9.5 16.2 13.4 12.5 18 12.5C22.6 12.5 26.5 16.2 27.5 22.5"
            stroke="#FFFFFF"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M12.5 22.5L18 16.5L23.5 22.5"
            stroke="#6EE7B7"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="18" cy="23.5" r="2.1" fill="#FFFFFF" />
          <defs>
            <linearGradient id="arenaAutoGrad" x1="2" y1="2" x2="34" y2="34" gradientUnits="userSpaceOnUse">
              <stop stopColor="#0284C7" />
              <stop offset="1" stopColor="#0F172A" />
            </linearGradient>
          </defs>
        </svg>
        {showWordmark && (
          <span className={`${textSize} font-extrabold tracking-tight text-slate-900 dark:text-white`}>
            Arena <span className="text-sky-600 dark:text-sky-400">Auto</span>
          </span>
        )}
      </span>
    );
  }

  if (verticalId === 'summit-saas') {
    return (
      <span className="inline-flex items-center gap-2 whitespace-nowrap shrink-0">
        <svg
          viewBox="0 0 36 36"
          className={`${iconBox} shrink-0`}
          fill="none"
          aria-hidden="true"
        >
          <rect width="36" height="36" rx="10" fill="url(#summitSaasGrad)" />
          {/* Prisma hexagonal de dados e nuvem B2B */}
          <path
            d="M18 7.5L27 12.7V23.3L18 28.5L9 23.3V12.7L18 7.5Z"
            stroke="#FFFFFF"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path
            d="M18 7.5V18M18 18L27 12.7M18 18L9 12.7"
            stroke="#A5B4FC"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="18" cy="18" r="2.4" fill="#34D399" />
          <defs>
            <linearGradient id="summitSaasGrad" x1="2" y1="2" x2="34" y2="34" gradientUnits="userSpaceOnUse">
              <stop stopColor="#4F46E5" />
              <stop offset="1" stopColor="#1E1B4B" />
            </linearGradient>
          </defs>
        </svg>
        {showWordmark && (
          <span className={`${textSize} font-extrabold tracking-tight text-slate-900 dark:text-white`}>
            Summit <span className="text-indigo-600 dark:text-indigo-400">SaaS</span>
          </span>
        )}
      </span>
    );
  }

  if (verticalId === 'expo-morar') {
    return (
      <span className="inline-flex items-center gap-2 whitespace-nowrap shrink-0">
        <svg
          viewBox="0 0 36 36"
          className={`${iconBox} shrink-0`}
          fill="none"
          aria-hidden="true"
        >
          <rect width="36" height="36" rx="10" fill="url(#expoMorarGrad)" />
          {/* Arquitetura residencial contemporânea + cobertura */}
          <path
            d="M8.5 17.5L18 9.5L27.5 17.5"
            stroke="#FDE68A"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M12 16.5V26.5H24V16.5"
            stroke="#FFFFFF"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect x="16" y="20.5" width="4" height="6" rx="0.8" fill="#FDE68A" />
          <defs>
            <linearGradient id="expoMorarGrad" x1="2" y1="2" x2="34" y2="34" gradientUnits="userSpaceOnUse">
              <stop stopColor="#D97706" />
              <stop offset="1" stopColor="#78350F" />
            </linearGradient>
          </defs>
        </svg>
        {showWordmark && (
          <span className={`${textSize} font-extrabold tracking-tight text-slate-900 dark:text-white`}>
            Expo <span className="text-amber-600 dark:text-amber-400">Morar</span>
          </span>
        )}
      </span>
    );
  }

  // agrotech-campo
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap shrink-0">
      <svg
        viewBox="0 0 36 36"
        className={`${iconBox} shrink-0`}
        fill="none"
        aria-hidden="true"
      >
        <rect width="36" height="36" rx="10" fill="url(#agroTechGrad)" />
        {/* Folha de precisão + sulcos de lavoura */}
        <path
          d="M10.5 24.5C10.5 15.5 16.5 10 26 9.5C25.5 19 20 24.5 10.5 24.5Z"
          stroke="#FFFFFF"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path
          d="M10.5 24.5L21 14"
          stroke="#86EFAC"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M11 27.8H25"
          stroke="#86EFAC"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <defs>
          <linearGradient id="agroTechGrad" x1="2" y1="2" x2="34" y2="34" gradientUnits="userSpaceOnUse">
            <stop stopColor="#16A34A" />
            <stop offset="1" stopColor="#14532D" />
          </linearGradient>
        </defs>
      </svg>
      {showWordmark && (
        <span className={`${textSize} font-extrabold tracking-tight text-slate-900 dark:text-white`}>
          Agro<span className="text-green-700 dark:text-green-400">Tech</span>
        </span>
      )}
    </span>
  );
};
