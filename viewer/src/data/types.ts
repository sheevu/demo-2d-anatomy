export interface Structure {
  id: string; name: string; hindi: string; latin: string;
  system: string; region: string; color: string; note: string | null;
  center: [number, number, number]; size: [number, number, number];
  sourceFiles: string[]; conceptIds: string[];
  /** GLB name when it differs from the system name */
  asset?: string; source?: string;
  /** point visible from the front, where a leader line ends */
  tip?: [number, number, number];
  /** surface point for the selection ring */
  spot?: [number, number, number];
}
export type Lang = 'en' | 'hi';
export type View = 'front' | 'back' | 'left' | 'right' | 'top';
