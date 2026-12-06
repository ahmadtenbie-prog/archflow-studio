'use client';

import useSWR from 'swr';

const fetchCost = async (url: string): Promise<number> => {
  const res = await fetch(url, { method: 'GET' });
  if (!res.ok) throw new Error('Failed to load credit cost');
  const json = (await res.json()) as { credits?: number };
  if (typeof json.credits !== 'number') throw new Error('Invalid credit cost');
  return json.credits;
};

/** Reads the authoritative per-run credit cost from the API route (billingGuard). */
export function useServerCreditCost(endpoint: '/api/generate' | '/api/upscale', fallback: number) {
  const { data } = useSWR(endpoint, fetchCost, {
    revalidateOnFocus: false,
    dedupingInterval: 60_000,
  });
  return { cost: data ?? fallback, isServerValue: data !== undefined };
}
