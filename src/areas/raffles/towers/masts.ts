import {centroid} from '../../../core/geo';
import type {Building,Pt} from '../../../core/types';

/** Footprint centroid of a tall CBD building that carries a rooftop mast and aviation light. */
export function mastAnchor(b:Pick<Building,'part'|'h'|'poly'>):Pt|null{
  if(b.part||b.h<150||b.poly.length<3)return null;
  const p=centroid(b.poly);
  return p[0]>-230&&p[1]<500?null:p
}
