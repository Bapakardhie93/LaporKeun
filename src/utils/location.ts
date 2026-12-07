/** Minimum pergeseran sebelum UI menerima posisi baru, dalam meter. */
export function getAdaptiveDistanceInterval(
  platform: string,
  precise: boolean,
): number {
  if (!precise) return platform === 'ios' ? 60 : 100;
  return platform === 'ios' ? 20 : 30;
}
