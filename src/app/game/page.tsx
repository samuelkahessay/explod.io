'use client';

import dynamic from 'next/dynamic';
import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';

// Dynamic import to avoid SSR issues with Three.js
const GameCanvas = dynamic(() => import('../../components/GameCanvas'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-dvh flex items-center justify-center bg-gray-900">
      <div className="text-center">
        <div className="w-16 h-16 border-4 border-red-500 border-t-transparent rounded-full animate-spin mb-4 mx-auto" />
        <p className="text-white text-xl">Loading game...</p>
      </div>
    </div>
  ),
});

function Session() {
  const daily = useSearchParams().get('mode') === 'daily';
  return <GameCanvas key={daily ? 'daily' : 'solo'} daily={daily} />;
}

export default function GamePage() {
  return (
    <main className="w-full h-dvh overflow-hidden">
      <Suspense fallback={<div className="grid h-dvh place-items-center">Loading game...</div>}>
        <Session />
      </Suspense>
    </main>
  );
}
