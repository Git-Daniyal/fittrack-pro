import React from 'react';
import { Activity } from 'lucide-react';

export const LoadingScreen: React.FC<{ label?: string }> = ({
  label = 'Loading FitTrack Pro...',
}) => (
  <div className="min-h-screen bg-[#0D1712] flex flex-col items-center justify-center gap-4 p-6">
    <div className="w-14 h-14 rounded-2xl bg-[#14231B] border border-[#2E9D63]/50 flex items-center justify-center shadow-lg">
      <Activity className="w-7 h-7 text-[#34D399] animate-pulse" />
    </div>
    <p className="text-sm font-medium text-[#9BB3A4]">{label}</p>
  </div>
);

export const SkeletonCards: React.FC<{ count?: number }> = ({ count = 4 }) => (
  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={idx}
        className="ft-card p-5 space-y-3 animate-pulse"
        aria-hidden="true"
      >
        <div className="h-3 w-24 rounded bg-[#233B2E]" />
        <div className="h-7 w-32 rounded bg-[#233B2E]" />
        <div className="h-2.5 w-full rounded bg-[#1A2C22]" />
      </div>
    ))}
  </div>
);
