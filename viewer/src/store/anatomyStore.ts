import { create } from 'zustand';
import type { Lang, View } from '../data/types';

interface State {
  lang: Lang; system: string; region: string;
  selected: string | null; isolated: string | null; hidden: string[];
  shell: number; labels: boolean; explode: boolean; view: View;
  /** bumps whenever the camera should re-frame */
  frame: number;
  set: (patch: Partial<State>) => void;
  focus: (patch: Partial<State>) => void;
  select: (id: string | null) => void;
  reset: () => void;
}

const initial = {
  system: 'All', region: 'All', selected: null, isolated: null, hidden: [] as string[],
  shell: 0.35, labels: true, explode: false, view: 'front' as View,
};

export const useAtlas = create<State>((set) => ({
  ...initial,
  lang: 'en',
  frame: 0,
  set: (patch) => set(patch),
  focus: (patch) => set((s) => ({ ...patch, frame: s.frame + 1 })),
  select: (id) => set((s) => ({ selected: id, isolated: id ? s.isolated : null, frame: s.frame + 1 })),
  reset: () => set((s) => ({ ...initial, frame: s.frame + 1 })),
}));
