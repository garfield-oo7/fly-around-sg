import type {Destination,Match} from '../destinations';
/* Finds places by name. Every word of the query has to match, or a query for somewhere else would still list places here.
   Nothing here touches the page or the network, so scripts/check/destinations.mjs runs it as it is. */

/** Letters and digits in lower case, words one space apart: "St. Andrew’s" is "st andrews". */
export const plain=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/['’`]/g,'').replace(/&/g,' and ').replace(/[^a-z0-9]+/g,' ').trim();

/** Words that stand for each other on signs, maps and in messages. */
const SAME:Record<string,string>=Object.fromEntries(([
  ['sungei','sungai','sg'],['bukit','bt'],['mount','mt'],['saint','st'],['centre','center','ctr'],['road','rd'],['street','str'],
  ['avenue','ave'],['jalan','jln'],['upper','upp'],['station','stn'],['park','pk'],['island','pulau','isle'],['mosque','masjid'],
  ['garden','gardens','gdn','gdns'],['kampong','kampung','kg'],['tanjong','tanjung','tg'],['neighbourhood','neighborhood','town','estate'],
  ['hospital','hosp'],['polytechnic','poly'],['reserve','reservation'],['trail','trails','hike'],['food','hawker'],['nature','natural'],['theatre','theater','theatres','theaters']
] as string[][]).flatMap(l=>l.map(w=>[w,l[0]])));
const alike=(w:string)=>Object.hasOwn(SAME,w)?SAME[w]:w,canon=(text:string)=>text.split(' ').map(alike).join(' ');

/** Towns people shorten to initials, for "cck park". The initials alone are other names of the towns. */
const LONG:Record<string,string>={amk:'ang mo kio',cck:'choa chu kang',tpy:'toa payoh'};

interface Name{text:string;joined:string;words:string[];/** Where words end in `joined`. */ends:number[]}
interface Row{place:Destination;names:Name[];kind:string;/** A town or a station: well enough known to forgive any wrong letter. */known:boolean;/** Kind and locality, so that "bedok mrt" and "park punggol" work. */around:string[]}
export type Catalogue=Row[];

const name=(s:string):Name=>{const text=plain(s);const words=text.split(' ');let at=0;return{text,joined:words.join(''),words,ends:words.map(w=>at+=w.length)}};
/** The letters of `q` run on over a gap between words of the name that the query does not have, and stop inside a word: "perth" in "Upper Thomson". */
function astray(q:Name,n:Name,from=0):boolean{
  const to=from+q.joined.length;
  return !n.ends.includes(to)&&n.ends.some(e=>e>from&&e<to&&!q.ends.includes(e-from))
}
/** Keep the order of `places`: it settles equal matches. */
export const catalogue=(places:Destination[]):Catalogue=>places.map(place=>({place,names:[place.name,...place.aliases??[]].map(name),kind:canon(plain(place.kind)),known:/^Neighbourhood$|station$/.test(place.kind),around:plain(place.kind+' '+place.locality+' singapore').split(' ')}));

const starts=(word:string,q:string)=>word.startsWith(q)||alike(word)===alike(q);
const KEYS=['qwertyuiop','asdfghjkl ','zxcvbnm   '],SOUNDS=['aeiouy','cksqxz','bp','dt','fv','gj','mn','lr','vw'];
/** One slip: a vowel for a vowel, a like sound, or the key beside it. */
const SLIP=new Set([...SOUNDS.flatMap(s=>[...s].flatMap(a=>[...s].map(b=>a+b))),
  ...KEYS.flatMap((r,y)=>[...r].flatMap((a,x)=>[r[x+1],KEYS[y+1]?.[x],KEYS[y+1]?.[x-1]].flatMap(b=>b?[a+b,b+a]:[])))]);
/** Letters added, dropped, changed or swapped, or more than `most`. The second number lets the word go on after the query.
    Unless `any`, a letter that is no likely slip counts twice: Batam is not Balam. */
function edits(q:string,word:string,most:number,any:boolean):[whole:number,part:number]{
  if(q[0]!==word[0]||q.length>word.length+most)return[NONE,NONE];
  let two:number[]=[],one=Array.from({length:word.length+1},(_,j)=>j);
  for(let i=1;i<=q.length;i++){
    const row=[i];
    for(let j=1;j<=word.length;j++){
      const d=q[i-1]===word[j-1]?0:any||SLIP.has(q[i-1]+word[j-1])?1:2;
      row[j]=Math.min(one[j]+1,row[j-1]+1,one[j-1]+d);
      if(d&&i>1&&j>1&&q[i-1]===word[j-2]&&q[i-2]===word[j-1])row[j]=Math.min(row[j],two[j-2]+1)
    }
    two=one;one=row
  }
  return[one[word.length],Math.min(...one)]
}
const slack=(q:string)=>q.length<4?0:q.length<8?1:2;
const NONE=1e3;

/** How far a name is from the query: 0 is the very name, `NONE` is no match. */
function strict(q:Name,row:Row,kind:string):number{
  // A walk can mention the station in its directions. An explicit station
  // name and line type should still take the player to the station itself.
  if(row.kind.endsWith(' station')){
    const stop=row.names[0].text,mode=row.kind.split(' ')[0];
    if(q.text===stop+' '+mode||q.text===stop+' '+row.kind||q.text===mode+' '+stop)return 2
  }
  // “Pasir Ris town” names the neighbourhood. Both the park and the
  // pond walk begin with the same words, but are more specific places.
  if(row.kind==='neighbourhood'&&kind===row.names[0].text+' neighbourhood')return 2;
  let best=NONE;
  row.names.forEach((n,k)=>{
    const alias=k?3:0;
    // An exact other name is as good as the name: "Botanic Gardens" is the park before it is the station.
    if(n.text===q.text)best=0;
    else if(n.joined===q.joined)best=Math.min(best,1);
    // Keep “Saint John's Island” in the same group as “St John's Island Trail”,
    // so the known island still comes first even with the abbreviation.
    else if(n.text.startsWith(q.text+' ')||n.words.length>=q.words.length&&q.words.every((w,i)=>alike(w)===alike(n.words[i])))best=Math.min(best,10+alias);
    else if(n.text.startsWith(q.text))best=Math.min(best,12+alias);
    else if(q.joined.length>2&&n.joined.startsWith(q.joined)&&!astray(q,n))best=Math.min(best,14+alias);
    else if(q.words.every(w=>n.words.some(v=>starts(v,w))))best=Math.min(best,20+alias+q.words.filter(w=>!n.words.some(v=>alike(v)===alike(w))).length);
    else if(q.joined.length>4&&n.joined.includes(q.joined)&&!astray(q,n,n.joined.indexOf(q.joined)))best=Math.min(best,40+alias)
  });
  // "park" or "nature reserve" asks for that sort of place, the best known first.
  if(row.kind===kind)best=Math.min(best,5);
  if(best<=30)return best;
  let own=0;
  for(const w of q.words){
    if(row.names.some(n=>n.words.some(v=>starts(v,w))))own++;
    else if(!row.around.some(v=>starts(v,w)))return best
  }
  return Math.min(best,own?30+q.words.length-own:50)
}
/** The same with slips of the finger, for queries that match nothing as typed. */
function loose(q:Name,row:Row):number{
  const last=q.words[q.words.length-1];
  let best=NONE;
  row.names.forEach((n,k)=>{
    const most=slack(q.joined),long=q.joined.length>5,[whole,part]=long?edits(q.joined,n.joined,most,row.known):[NONE,NONE];
    // The whole of another name is as good as the name, as it is in `strict`. A longer name comes after.
    if(whole<=most)best=Math.min(best,60+whole*4);
    // The very letters can only be here because they stop inside the next word: "tampinese" is Tampines before it is Tampines East.
    if(part<=most)best=Math.min(best,62+(part||2)*4+(k?3:0));
    let sum=0,own=0;
    for(const w of q.words){
      const m=slack(w);
      let e=NONE;
      for(const v of n.words)e=Math.min(e,starts(v,w)?0:m?edits(w,v,m,row.known)[w.length>4&&w===last?1:0]:NONE);
      if(e<=m)own++;
      else{e=NONE;for(const v of row.around)e=Math.min(e,starts(v,w)?0:m?edits(w,v,m,false)[0]:NONE);if(e>m)return}
      sum+=e
    }
    if(own)best=Math.min(best,64+sum*4+(q.words.length-own)*2+(k?3:0))
  });
  return best
}

/** A browser request such as “Chestnut hikes” or “walks in Rifle Range”.
 * An empty area means island-wide. A singular name such as “Forest Walk”
 * stays a normal place search, including places without a route. */
export function walkArea(query:string):string|undefined{
  const text=plain(query);
  const first=/^(?:(?:hiking|walking|nature) )?(?:trails|hikes?|walks)(?: (?:near me|nearby)| (?:in|at|on|near|around) (.+))?$/.exec(text);
  if(first)return first[1]??'';
  return /^(.+?) (?:(?:hiking|walking|nature) )?(?:trails|hikes?|walks)$/.exec(text)?.[1]
}
export function search(all:Catalogue,query:string,limit=12):Match[]{
  const area=walkArea(query),q=name(area??query);
  if(limit<1)return[];
  if(area!==undefined)all=all.filter(row=>row.place.trail);
  if(area==='')
    return all.map(r=>r.place)
      .sort((a,b)=>a.locality.localeCompare(b.locality,'en')||a.name.localeCompare(b.name,'en')).slice(0,limit);
  if(!q.text)return[];
  const rank=(score:(q:Name,row:Row,kind:string)=>number,term=q)=>{
    const kind=canon(term.text);
    return all.map((row,i)=>({row,i,s:score(term,row,kind)})).filter(r=>r.s<NONE).sort((a,b)=>a.s-b.s||a.i-b.i)
  };
  let found=rank(strict);
  if(!found.length){
    const long=q.words.map(w=>Object.hasOwn(LONG,w)?LONG[w]:w).join(' ');
    if(long!==q.text)found=rank(strict,name(long))
  }
  if(found.length)return found.slice(0,limit).map(r=>r.row.place);
  return rank(loose).slice(0,limit).map(r=>({...r.row.place,suggested:true}))
}
