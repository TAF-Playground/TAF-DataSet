'use client';

import Hyperspeed from '@/components/Hyperspeed';
import { hyperspeedEffectOptions } from '@/components/hyperspeed-options';

export default function HyperspeedBackground() {
  return (
    <div className="absolute inset-0 h-full w-full">
      <Hyperspeed effectOptions={hyperspeedEffectOptions} />
    </div>
  );
}
