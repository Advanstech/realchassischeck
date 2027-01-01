'use client';

import { useSyncExternalStore } from 'react';

function subscribe() {
  return () => {};
}

const serverHydration = () => false;
const clientHydration = () => true;

/**
 * False during SSR and hydration, true afterwards.
 * The CSP in src/proxy.ts is nonce-only for style-src, so server-rendered inline
 * style attributes are blocked. Motion transforms therefore attach after
 * hydration, where they are written through the CSSOM and remain allowed.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(subscribe, clientHydration, serverHydration);
}
