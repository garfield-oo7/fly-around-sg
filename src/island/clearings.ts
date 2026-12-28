// A bit for each 16 m clearing. The 32 low bits of a row cover a tile
// from north to south, including rows with negative world coordinates.
export type Clearings=Map<number,number>;
export function clearCell(rows:Clearings,x:number,z:number){
  const k=Math.floor(x/16)*256+Math.floor(z/512);
  rows.set(k,(rows.get(k)??0)|(1<<(Math.floor(z/16)&31)))
}
export function cleared(rows:Clearings,i:number,j:number,x:number,z:number){
  const k=(i*32+Math.floor(x/16))*256+j+Math.floor(z/512);
  return !!((rows.get(k)??0)&(1<<(Math.floor(z/16)&31)))
}
