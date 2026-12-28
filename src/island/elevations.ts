/** Consecutive rows often have almost the same slope. Store the change in
 * slope as a signed byte, with an escape for the occasional larger step.
 * Arithmetic on the original tenths of metres is exact, including at sea. */
export function encodeHeights(grid:Int16Array,width:number){
  const bytes=new Uint8Array(grid.length*3);
  let end=0;
  for(let i=0;i<grid.length;i++){
    const above=i>=width?grid[i-width]:0;
    const previous=i%width?grid[i-1]-(i>=width?grid[i-width-1]:0):0;
    const step=grid[i]-above-previous;
    if(Math.abs(step)<128)bytes[end++]=step;
    else{
      bytes[end++]=128;
      bytes[end++]=grid[i];
      bytes[end++]=grid[i]>>8
    }
  }
  return bytes.subarray(0,end)
}

export function decodeHeights(data:ArrayBuffer,width:number,height:number){
  const bytes=new Int8Array(data),row=new Int16Array(width),metres=new Float32Array(width*height);
  let at=0,i=0;
  for(let z=0;z<height;z++){
    let previous=0;
    for(let x=0;x<width;x++){
      const above=row[x],step=bytes[at++];
      const value=step===-128?(bytes[at++]&255)|(bytes[at++]<<8):above+previous+step;
      previous=value-above;
      row[x]=value;
      metres[i++]=value/10
    }
  }
  if(at!==bytes.length)throw new Error('Incomplete terrain grid');
  return metres
}
