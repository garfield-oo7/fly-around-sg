/* Where the map and the pictures are. In a build, the address of a file under /island or /tex carries a mark made from everything in that folder (vite.config.ts), so a browser may
   keep the file for good and never ask about it again. Change one file and the folder gets a new address, and the page, which is always asked for afresh, names the new one. */
declare const __MARKS__:Record<string,string>|undefined;
const marks:Record<string,string>=typeof __MARKS__==='undefined'?{}:__MARKS__;
export const packedMap=!!marks.island;
export const at=(url:string)=>{const m=marks[url.split('/')[1]];return m?'/v/'+m+url:url};
