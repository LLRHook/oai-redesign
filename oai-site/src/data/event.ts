// Atlanta was on EDT for both days. Archive after the last local calendar day,
// without claiming a particular closing time or a future edition.
export const startsAt = Date.parse('2026-03-30T09:00:00-04:00');
export const archiveAt = Date.parse('2026-04-01T00:00:00-04:00');

export function phaseAt(now: number) {
  if (now < startsAt) return 'upcoming';
  return now < archiveAt ? 'schedule' : 'archive';
}
