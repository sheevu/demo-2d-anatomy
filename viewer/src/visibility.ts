import type { Structure } from './data/types';

/** Which structures (excluding the skin shell) are on screen for the current filters. */
export function visibleStructures(
  all: Structure[],
  f: { system: string; region: string; isolated: string | null; hidden: string[]; selected: string | null },
) {
  return all.filter((s) => {
    if (s.system === 'Skin') return false;
    if (f.isolated) return s.id === f.isolated;
    if (f.hidden.includes(s.id)) return false;
    if (s.id === f.selected) return true;
    if (f.region !== 'All' && s.region !== f.region) return false;
    if (f.system !== 'All') return s.system === f.system;
    // "All organs" keeps muscles off so they do not cover the organs, and bones only when they are the context.
    return s.system !== 'Muscular';
  });
}
