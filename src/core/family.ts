import * as T from 'three';
/* Joins surfaces that differ only in how they paint themselves into one shader. Each keeps its own code, word for word, in a function of its own; the light that falls on
   them, by far the largest part, is there once. A number per material says whose function runs. Sixteen separate shaders cost a first visitor sixteen times 0.3 s of the
   driver's time, joined they cost about three times.
   A member may edit the standard shader in its declarations, in its vertex part, and between `logdepthbuf_fragment` and the lights. Anything else throws. */
const LIB=T.ShaderLib.standard,FROM='#include <logdepthbuf_fragment>',TO='#include <lights_physical_fragment>';
type Decl=Map<string,string>;
interface Part{pars:string;body:string}
/** What a member added to the standard text: walk both, keep what the standard one does not have. */
function added(own:string,std:string){let o='',rest=own;for(const l of std.split('\n')){const t=l.trim();if(!t)continue;const i=rest.indexOf(t);if(i<0)throw new Error('family: a member removed '+t);o+=rest.slice(0,i)+'\n';rest=rest.slice(i+t.length)}return o+rest}
/** Splits declarations into those shared with other shaders' stages (kept by name) and the member's own names. */
function sort(pars:string,io:Decl,uni:Decl,own:Set<string>){let out='',st='',d=0,p=0;const s=pars.replace(/\/\*[\s\S]*?\*\//g,'').replace(/\/\/.*$/gm,'');
  const end=()=>{const t=st.trim();st='';if(!t)return;let m=/^((?:flat\s+)?(?:varying|in|out|attribute))\s+(?:(?:highp|mediump|lowp)\s+)?(\w+)\s+([\s\S]+);$/.exec(t);if(m){for(const n of m[3].split(',')){const k=n.trim(),ty=m[1]+' '+m[2],was=io.get(k);if(was&&was!==ty)throw new Error(`family: ${k} is ${was} and ${ty}`);io.set(k,ty)}return}
    m=/^uniform\s+(?:(?:highp|mediump|lowp)\s+)?(\w+)\s+([\s\S]+);$/.exec(t);if(m){for(const n of m[2].split(',')){const k=n.trim(),was=uni.get(k);if(was&&was!==m[1])throw new Error(`family: ${k} is ${was} and ${m[1]}`);uni.set(k,m[1])}return}
    if(/^precision/.test(t)){out+=t+'\n';return}
    m=/^(?:const\s+)?\w+(?:\[\d+\])?\s+(\w+)\s*\([^)]*\)\s*\{/.exec(t);if(m){own.add(m[1]);out+=t+'\n';return}
    m=/^(?:const\s+)?(?:float|int|bool|vec\d|ivec\d|mat\d)\s+([\s\S]+);$/.exec(t);if(!m)throw new Error('family: cannot read '+t.slice(0,80));let q=0,n='';for(const c of m[1]+','){if(c==='('||c==='[')q++;if(c===')'||c===']')q--;if(c===','&&!q){own.add(/^\s*(\w+)/.exec(n)![1]);n=''}else n+=c}out+=t+'\n'};
  for(const line of s.split('\n')){if(!d&&/^\s*#/.test(line)){const m=/^\s*#define\s+(\w+)/.exec(line);if(m)own.add(m[1]);end();out+=line+'\n';continue}
    for(const c of line+'\n'){st+=c;if(c==='(')p++;else if(c===')')p--;else if(c==='{')d++;else if(c==='}'){d--;if(!d)end()}else if(c===';'&&!d&&!p)end()}}
  end();return out}
const rename=(s:string,own:Set<string>,i:number)=>own.size?s.replace(new RegExp(`(^|[^.\\w])(${[...own].join('|')})\\b`,'g'),`$1$2q${i}`):s;
const cut=(s:string)=>{const i=s.indexOf('void main() {'),e=s.lastIndexOf('}');if(i<0)throw new Error('family: no main');return[s.slice(0,i),s.slice(i+13,e)]};
const before=new WeakMap<T.Material,T.Material['onBeforeCompile']>();
/** A joined surface's own edits, for a relation that adds to them. */
export const editsOf=(m:T.Material)=>before.get(m)??m.onBeforeCompile;
/** `list` must be complete before any of them is drawn, and all alike in side, blending, maps and defines. */
export function family(name:string,list:T.MeshStandardMaterial[]){if(list.length<2)return;let made:{v:string;f:string;u:Record<string,any>[];all:Record<string,any>}|null=null;const edits=list.map(m=>m.onBeforeCompile),keys=list.map(m=>m.customProgramCacheKey()),kinds=[...new Set(keys)],kind=keys.map(k=>kinds.indexOf(k)),a=list[0];
  for(const m of list)if(m.side!==a.side||m.flatShading!==a.flatShading||m.fog!==a.fog||m.transparent!==a.transparent||m.vertexColors!==a.vertexColors||m.alphaTest!==a.alphaTest||m.map||m.emissiveMap||JSON.stringify(m.defines)!==JSON.stringify(a.defines))throw new Error(`family ${name}: ${m.name} is of another kind`);
  const make=(r:T.WebGLRenderer)=>{const io:Decl=new Map(),uni:Decl=new Map(),u:Record<string,any>[]=[],V:Part[]=[],F:Part[]=[],[vh,vm]=cut(LIB.vertexShader),[fh,fm]=cut(LIB.fragmentShader),i0=fm.indexOf(FROM),i1=fm.indexOf(TO);if(i0<0||i1<0)throw new Error('family: three has changed');
    list.forEach((m,i)=>{const sh:any={vertexShader:LIB.vertexShader,fragmentShader:LIB.fragmentShader,uniforms:{}};edits[i].call(m,sh,r);u.push(sh.uniforms);const k=kind[i];if(V[k])return;const[a,b]=cut(sh.vertexShader),[c,d]=cut(sh.fragmentShader),j0=d.indexOf(FROM),j1=d.indexOf(TO);
      if(d.slice(0,j0)!==fm.slice(0,i0)||d.slice(j1)!==fm.slice(i1))throw new Error(`family ${name}: ${m.name} edits the light`);
      const vo=new Set<string>(),fo=new Set<string>(),vp=sort(added(a,vh),io,uni,vo),fp=sort(added(c,fh),io,uni,fo);V[k]={pars:rename(vp,vo,k),body:rename(b,vo,k)};F[k]={pars:rename(fp,fo,k),body:rename(d.slice(j0,j1),fo,k)}});void vm;
    const head=(frag:boolean)=>`uniform int uFam;\n${[...uni].map(([k,t])=>`uniform ${/^sampler.*Array/.test(t)?'highp ':''}${t} ${k};`).join('\n')}\n${[...io].filter(([,t])=>!(frag&&/attribute/.test(t))).map(([k,t])=>`${t} ${k};`).join('\n')}\n`,pick=(f:(i:number)=>string)=>kinds.map((_,i)=>i<kinds.length-1?`if(uFam==${i})${f(i)}else `:f(i)).join('');
    const v=vh+head(false)+V.map((p,i)=>`${p.pars}\nvoid sgV${i}(){
${p.body}\n}`).join('\n')+`\nvoid main() {${pick(i=>`sgV${i}();`)}}`;
    const f=fh+head(true)+F.map((p,i)=>`${p.pars}\nvoid sgF${i}(inout vec4 diffuseColor,inout vec3 totalEmissiveRadiance,out float o0,out float o1,out float o2,out vec3 o3,out vec3 o4){
${p.body}\no0=roughnessFactor;o1=metalnessFactor;o2=faceDirection;o3=normal;o4=nonPerturbedNormal;}`).join('\n')+`\nvoid main() {
${fm.slice(0,i0)}float roughnessFactor,metalnessFactor,faceDirection;vec3 normal,nonPerturbedNormal;\n${pick(i=>`sgF${i}(diffuseColor,totalEmissiveRadiance,roughnessFactor,metalnessFactor,faceDirection,normal,nonPerturbedNormal);`)}\n${fm.slice(i1)}}`;
    // Every picture the shader can read must be bound, whoever's turn it is.
    return made={v,f,u,all:Object.assign({},...u)}};
  list.forEach((m,i)=>{before.set(m,edits[i]);m.onBeforeCompile=(sh,r)=>{const q=made??make(r);sh.vertexShader=q.v;sh.fragmentShader=q.f;Object.assign(sh.uniforms,q.all,q.u[i],{uFam:{value:kind[i]}})};m.customProgramCacheKey=()=>'sg-family-'+name})}
