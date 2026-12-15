import React from 'react';
import { SessionAffiliation, SpeakerGroup } from '../utils/reportHelpers';

export const CentralIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    className={className}
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    viewBox="0 0 24 24"
    aria-hidden="true"
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M3 21h18M4 21V10l8-6 8 6v11M9 21v-6h6v6M9 11h.01M15 11h.01"
    />
  </svg>
);

export const RegionalIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    className={className}
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    viewBox="0 0 24 24"
    aria-hidden="true"
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z"
    />
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z"
    />
  </svg>
);

export const MixedAffiliationIcon: React.FC<{ className?: string }> = ({
  className = 'w-4 h-4',
}) => (
  <svg
    className={className}
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    viewBox="0 0 24 24"
    aria-hidden="true"
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M7.5 21L3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5"
    />
  </svg>
);

export const AllGroupsIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    className={className}
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    viewBox="0 0 24 24"
    aria-hidden="true"
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M6.429 9.75L2.25 12l4.179 2.25m0-4.5l5.571 3 5.571-3m-11.142 0L2.25 7.5 12 2.25l9.75 5.25-4.179 2.25m0 0L21.75 12l-4.179 2.25m0 0l4.179 2.25L12 21.75 2.25 16.5l4.179-2.25m11.142 0l-5.571 3-5.571-3"
    />
  </svg>
);

export const SpeakerGroupBadge: React.FC<{
  group: SpeakerGroup;
  compact?: boolean;
  dark?: boolean;
}> = ({ group, compact = false, dark = false }) => {
  if (group === 'REGIONAL') {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-md font-display font-medium whitespace-nowrap border ${
          compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-[11px]'
        } ${
          dark
            ? 'bg-blue-500/20 text-blue-200 border-blue-400/40'
            : 'bg-blue-50 text-blue-800 border-blue-200'
        }`}
      >
        <RegionalIcon className={compact ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 shrink-0'} />
        ส่วนภูมิภาค
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md font-display font-medium whitespace-nowrap border ${
        compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-[11px]'
      } ${
        dark
          ? 'bg-rose-500/20 text-rose-200 border-rose-400/40'
          : 'bg-rose-50 text-rose-800 border-rose-200'
      }`}
    >
      <CentralIcon className={compact ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 shrink-0'} />
      ส่วนกลาง
    </span>
  );
};

export const SessionAffiliationBadge: React.FC<{
  affiliation: SessionAffiliation;
}> = ({ affiliation }) => {
  if (affiliation === 'REGIONAL') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-display font-medium bg-blue-50 text-blue-800 border border-blue-200 whitespace-nowrap">
        <RegionalIcon className="w-3.5 h-3.5 shrink-0" />
        ส่วนภูมิภาค
      </span>
    );
  }

  if (affiliation === 'MIXED') {
    return (
      <span
        title="มีวิทยากรสังกัดส่วนกลางและส่วนภูมิภาคบรรยายร่วมกัน"
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-display font-medium bg-amber-50 text-amber-800 border border-amber-200 whitespace-nowrap"
      >
        <MixedAffiliationIcon className="w-3.5 h-3.5 shrink-0" />
        ร่วม (กลาง+ภูมิภาค)
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-display font-medium bg-rose-50 text-rose-800 border border-rose-200 whitespace-nowrap">
      <CentralIcon className="w-3.5 h-3.5 shrink-0" />
      ส่วนกลาง
    </span>
  );
};
