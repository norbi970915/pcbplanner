import type { DataSource } from './source';

export type LaminateClass = 'Standard FR-4' | 'Mid loss' | 'Low loss' | 'Very low loss' | 'Ultra-low loss' | 'RF laminate' | 'Flex materials';

export interface Laminate {
  id: string;
  name: string;
  vendor: string;
  cls: LaminateClass;
  dk: number;
  df: number;
  fGHz: number; // frequency of the datasheet Dk/Df
  tg?: number; // °C (DSC unless noted)
  note: string; // construction / method the value refers to
  src: number; // index into LAMINATE_SOURCES
}

export interface Foil {
  id: string;
  name: string;
  rq: number; // RMS roughness, µm
  rz: number; // ten-point height, µm
  note: string;
}

export const LAMINATES: Laminate[] = [];
export const MASKS: Laminate[] = [];
export const LAMINATE_SOURCES: DataSource[] = [];
export const FOILS: Foil[] = [{id:'custom',name:'User-entered roughness',rq:0,rz:0,note:'Enter the RMS roughness from your own fabrication data.'}];
export const HURAY_SR = (14 * 4 * Math.PI) / 36;
export const hurayRadius = (rz: number) => 0.06 * rz;
export const laminateById = (id: string) => LAMINATES.find(l=>l.id===id);
export const maskById = (id: string) => MASKS.find(l=>l.id===id);
