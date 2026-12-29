import * as T from 'three';
/* Pieces of a model become one shape. Corners that triangles share are stored once: a smooth pipe written as loose triangles would hold each of them six times over, in
   memory, on the way to the graphics card and in its work for every picture. The triangles and their order stay exactly the same. */
const mine=new WeakSet<T.BufferGeometry>();
/** Marks a shape made for one use, which `own` may hand back instead of a copy. */
export const once=<G extends T.BufferGeometry>(g:G)=>{mine.add(g);return g};
/** A copy that may be changed, unless it was made for `once`. With `plain`, or without normals (which are then flat), as loose triangles. */
export function own(g:T.BufferGeometry,plain=false):T.BufferGeometry{if(g.index&&(plain||!g.attributes.normal)){const o=g.toNonIndexed();if(mine.has(g))spendAll(g);return o}if(mine.has(g))return g;const o=new T.BufferGeometry();for(const k in g.attributes){const a=g.attributes[k] as T.BufferAttribute;o.setAttribute(k,(a as any).isInterleavedBufferAttribute?a.clone():new T.BufferAttribute(a.array.slice(),a.itemSize,a.normalized))}if(g.index)o.setIndex(g.index);return o}
/** Gives the memory of arrays nobody needs any more back at once. The browser would get to it much later: during a jump, the tile workers held 3 GB of such leftovers. */
export function spend(...l:(ArrayBufferView|undefined|null)[]){for(const a of l){const b=a?.buffer as any;if(b?.byteLength>2048&&b.transfer)b.transfer(0)}}
/** The same for the numbers of a shape. Its index may be shared with others, so that stays. */
export const spendAll=(g:T.BufferGeometry)=>{for(const k in g.attributes)spend((g.attributes[k] as T.BufferAttribute).array)};
const B = new T.BoxGeometry(1, 1, 1),
  BP = B.attributes.position.array as Float32Array,
  BN = B.attributes.normal.array as Float32Array,
  BU = B.attributes.uv.array as Float32Array,
  BI = new T.BufferAttribute(new Uint16Array(B.index!.array), 1),
  BIX = BI.array as Uint16Array;
/** T.BoxGeometry(w,h,d), quicker, for one use. */
export function boxOf(w: number, h: number, d: number) {
  const g = new T.BufferGeometry(),
    p = new Float32Array(72);
  for (let i = 0; i < 72; i += 3) {
    p[i] = BP[i] * w;
    p[i + 1] = BP[i + 1] * h;
    p[i + 2] = BP[i + 2] * d;
  }
  g.setAttribute('position', new T.BufferAttribute(p, 3));
  g.setAttribute('normal', new T.BufferAttribute(BN.slice(), 3));
  g.setAttribute('uv', new T.BufferAttribute(BU.slice(), 2));
  g.setIndex(BI);
  return once(g);
}
export const BOX_POS = BP;
type CylinderTemplate = {
  p: Float64Array;
  n: Float32Array;
  u: Float32Array;
  ix: Uint16Array | Uint32Array;
  sc: Float64Array;
  torso: number;
  v: number;
};
const CYLS = new Map<number, CylinderTemplate>();
// Cache topology and unscaled angles, not the final rounded positions.
// Rounding each unit-circle coordinate to float32 before scaling by a
// radius can move a vertex, even into the next 160 m cell.
export function cylinderTemplate(seg: number, open: boolean, top: boolean, bot: boolean): CylinderTemplate {
  if (!Number.isInteger(seg) || seg < 3 || seg > 64) throw new RangeError('Invalid cylinder template size');
  const k = seg * 8 + (open ? 4 : 0) + (top ? 2 : 0) + (bot ? 1 : 0);
  let t = CYLS.get(k);
  if (t) return t;
  const g = new T.CylinderGeometry(top ? 1 : 0, bot ? 1 : 0, 1, seg, 1, open),
    v = g.attributes.position.count,
    sc = new Float64Array((seg + 1) * 2),
    p = new Float64Array(v * 3),
    gp = g.attributes.position.array as Float32Array;
  for (let x = 0; x <= seg; x++) {
    const a = (x / seg) * Math.PI * 2;
    sc[x * 2] = Math.sin(a);
    sc[x * 2 + 1] = Math.cos(a);
  }
  for (let i = 0; i < v; i++) {
    const x = i % (seg + 1);
    if (i < 2 * (seg + 1)) {
      const r = i <= seg ? (top ? 1 : 0) : bot ? 1 : 0;
      p[i * 3] = r * sc[x * 2];
      p[i * 3 + 1] = i <= seg ? 0.5 : -0.5;
      p[i * 3 + 2] = r * sc[x * 2 + 1];
    } else {
      p[i * 3] = gp[i * 3];
      p[i * 3 + 1] = gp[i * 3 + 1];
      p[i * 3 + 2] = gp[i * 3 + 2];
    }
  }
  let o = 2 * (seg + 1);
  for (const c of [top && !open ? 1 : 0, bot && !open ? -1 : 0])
    if (c) {
      o += seg;
      for (let x = 0; x <= seg; x++, o++) {
        p[o * 3] = sc[x * 2];
        p[o * 3 + 1] = 0.5 * c;
        p[o * 3 + 2] = sc[x * 2 + 1];
      }
    }
  t = {
    p,
    n: new Float32Array(g.attributes.normal.array),
    u: new Float32Array(g.attributes.uv.array),
    ix: v < 65536 ? new Uint16Array(g.index!.array) : new Uint32Array(g.index!.array),
    sc,
    torso: 2 * (seg + 1),
    v
  };
  g.dispose();
  CYLS.set(k, t);
  return t;
}
const normalMatrix = new T.Matrix3(),
  EMPTY32 = new Uint32Array(0);
// Two common ways of cutting a quad in half. Reuse a corner only when
// every attribute agrees, including the UV and per-window lighting.
// With a single array, the write cursor can only trail the read cursor.
function shareTriangles(
  src: Float32Array[],
  out: Float32Array[],
  sizes: number[],
  fields: number,
  v: number,
  count: number,
  index: Uint32Array,
  k: number
) {
  const from = src === out ? v : 0,
    end = from + count;
  const same = (a: number, b: number) => {
    for (let q = 0; q < fields; q++) {
      const data = src[q],
        size = sizes[q];
      for (let j = 0; j < size; j++) if (data[a * size + j] !== data[b * size + j]) return false;
    }
    return true;
  };
  const put = (i: number) => {
    if (src !== out || v !== i)
      for (let q = 0; q < fields; q++) {
        const a = src[q],
          b = out[q],
          size = sizes[q];
        for (let j = 0; j < size; j++) b[v * size + j] = a[i * size + j];
      }
    return v++;
  };
  for (let i = from; i + 2 < end; ) {
    const left = i + 5 < end && same(i, i + 3) && same(i + 2, i + 4);
    const right = !left && i + 5 < end && same(i + 1, i + 3) && same(i + 2, i + 5);
    const a = put(i),
      b = put(i + 1),
      c = put(i + 2);
    index[k++] = a;
    index[k++] = b;
    index[k++] = c;
    if (left) {
      index[k++] = a;
      index[k++] = c;
      index[k++] = put(i + 5);
    }
    if (right) {
      index[k++] = b;
      index[k++] = put(i + 4);
      index[k++] = c;
    }
    i += left || right ? 6 : 3;
  }
  // Preserve incomplete tails in imported strips. They must not be read as
  // if there were another triangle, or reuse vertices from the previous piece.
  for (let i = end - (count % 3); i < end; i++) index[k++] = put(i);
  return v;
}
function copyPositions(dst: Float32Array, off: number, src: Float32Array, n3: number, m: T.Matrix4 | null, so = 0) {
  if (!m) {
    if (dst !== src || off !== so) dst.set(so === 0 && src.length === n3 ? src : src.subarray(so, so + n3), off);
    return;
  }
  const e = m.elements,
    aff = e[3] === 0 && e[7] === 0 && e[11] === 0 && e[15] === 1;
  for (let i = 0; i < n3; i += 3) {
    const x = src[so + i],
      y = src[so + i + 1],
      z = src[so + i + 2],
      iw = aff ? 1 : 1 / (e[3] * x + e[7] * y + e[11] * z + e[15]);
    dst[off + i] = (e[0] * x + e[4] * y + e[8] * z + e[12]) * iw;
    dst[off + i + 1] = (e[1] * x + e[5] * y + e[9] * z + e[13]) * iw;
    dst[off + i + 2] = (e[2] * x + e[6] * y + e[10] * z + e[14]) * iw;
  }
}
function copyNormals(dst: Float32Array, off: number, src: Float32Array, n3: number, m: T.Matrix4 | null, so = 0) {
  if (!m) {
    if (dst !== src || off !== so) dst.set(so === 0 && src.length === n3 ? src : src.subarray(so, so + n3), off);
    return;
  }
  const e = normalMatrix.getNormalMatrix(m).elements;
  for (let i = 0; i < n3; i += 3) {
    const a = src[so + i],
      b = src[so + i + 1],
      c = src[so + i + 2],
      x = e[0] * a + e[3] * b + e[6] * c,
      y = e[1] * a + e[4] * b + e[7] * c,
      z = e[2] * a + e[5] * b + e[8] * c,
      k = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
    dst[off + i] = x * k;
    dst[off + i + 1] = y * k;
    dst[off + i + 2] = z * k;
  }
}
// A sheet has the two faces ABD and BCD. Match computeVertexNormals:
// positions, then the cross product, then the unit vector each pass
// through float32 storage. A small crease needs two distinct normals.
const face0=new T.Vector3(), face1=new T.Vector3(),
  WA=[0,0,0], WB=[0,0,0], WC=[0,0,0], WD=[0,0,0];
function face(out:T.Vector3,a:readonly number[],b:readonly number[],c:readonly number[]){
  const f=Math.fround;
  const bx=f(b[0]),by=f(b[1]),bz=f(b[2]);
  const u=f(c[0])-bx,v=f(c[1])-by,w=f(c[2])-bz;
  const x=f(a[0])-bx,y=f(a[1])-by,z=f(a[2])-bz;
  out.set(f(v*z-w*y),f(w*x-u*z),f(u*y-v*x)).normalize();
  out.set(f(out.x),f(out.y),f(out.z));
}
function corner(P:Float32Array,N:Float32Array,U:Float32Array|undefined,i:number,
                point:readonly number[],n:T.Vector3,u:number,v:number){
  P[i*3]=point[0]; P[i*3+1]=point[1]; P[i*3+2]=point[2];
  n.toArray(N,i*3);
  if(U){U[i*2]=u; U[i*2+1]=v}
}

/** Growable direct-to-buffer mesh builder. Produces the exact same BufferGeometry as `join(list, names)`. */
export class StreamBin {
  private out: Float32Array[];
  private sz: number[];
  private idx: Uint32Array;
  private vCap: number;
  private kCap: number;
  private position: number;
  private normal: number;
  private color: number;
  private uv: number;
  private pane: number;
  private extra: boolean;
  private fields: Float32Array[] = [];
  private sizes: number[] = [];
  /** Next vertex and index in the final buffers. */
  private v = 0;
  private k = 0;
  get vertexCount() {
    return this.v;
  }
  get indexCount() {
    return this.k;
  }
  constructor(
    private readonly names: [string, number][],
    vCap = 64,
    kCap = 96
  ) {
    this.vCap = Math.max(1, vCap | 0);
    this.kCap = Math.max(1, kCap | 0);
    this.sz = names.map(([, s]) => s);
    this.out = this.sz.map((s) => new Float32Array(this.vCap * s));
    this.idx = new Uint32Array(this.kCap);
    this.position = names.findIndex(([k]) => k === 'position');
    this.normal = names.findIndex(([k]) => k === 'normal');
    this.color = names.findIndex(([k]) => k === 'color');
    this.uv = names.findIndex(([k]) => k === 'uv');
    this.pane = names.findIndex(([k]) => k === 'pane');
    this.extra =
      this.position < 0 ||
      this.normal < 0 ||
      this.sz[this.position] !== 3 ||
      this.sz[this.normal] !== 3 ||
      (this.color >= 0 && this.sz[this.color] !== 3) ||
      (this.uv >= 0 && this.sz[this.uv] !== 2) ||
      (this.pane >= 0 && this.sz[this.pane] !== 4) ||
      names.some(([k]) => k !== 'position' && k !== 'normal' && k !== 'color' && k !== 'uv' && k !== 'pane');
  }
  private grow(nv: number, nk: number) {
    if (nv > this.vCap) {
      let c = this.vCap;
      while (c < nv) c *= 2;
      for (let q = 0; q < this.out.length; q++) {
        const o = this.out[q],
          n = new Float32Array(c * this.sz[q]);
        n.set(o.subarray(0, this.v * this.sz[q]));
        spend(o);
        this.out[q] = n;
      }
      this.vCap = c;
    }
    if (nk > this.kCap) {
      let c = this.kCap;
      while (c < nk) c *= 2;
      const o = this.idx,
        n = new Uint32Array(c);
      n.set(o.subarray(0, this.k));
      spend(o);
      this.idx = n;
      this.kCap = c;
    }
  }
  private fillConst(
    v0: number,
    v1: number,
    col?: [number, number, number],
    pane?: [number, number, number, number],
    group = 0,
    zeroUv = false
  ) {
    if (col && this.color >= 0) {
      const a = this.out[this.color],
        r = col[0],
        g = col[1],
        b = col[2];
      for (let i = v0 * 3, e = v1 * 3; i < e; i += 3) {
        a[i] = r;
        a[i + 1] = g;
        a[i + 2] = b;
      }
    }
    if (pane && this.pane >= 0) {
      const a = this.out[this.pane],
        p0 = pane[0],
        p1 = pane[1],
        p2 = Math.fround(pane[2]) + group,
        p3 = pane[3];
      for (let i = v0 * 4, e = v1 * 4; i < e; i += 4) {
        a[i] = p0;
        a[i + 1] = p1;
        a[i + 2] = p2;
        a[i + 3] = p3;
      }
    }
    if (zeroUv && this.uv >= 0) this.out[this.uv].fill(0, v0 * 2, v1 * 2);
  }
  addBox(
    w: number,
    h: number,
    d: number,
    m: T.Matrix4 | null,
    col: [number, number, number],
    pane?: [number, number, number, number],
    group = 0
  ) {
    if (this.extra || (this.pane >= 0 && !pane)) {
      this.addGeo(boxOf(w, h, d), m, col, pane, group, { consume: true });
      return;
    }
    const v0 = this.v,
      k0 = this.k;
    this.grow(v0 + 24, k0 + 36);
    const oP = this.out[this.position],
      off = v0 * 3;
    for (let i = 0; i < 72; i += 3) {
      oP[off + i] = BP[i] * w;
      oP[off + i + 1] = BP[i + 1] * h;
      oP[off + i + 2] = BP[i + 2] * d;
    }
    if (m) copyPositions(oP, off, oP, 72, m, off);
    copyNormals(this.out[this.normal], off, BN, 72, m);
    if (this.uv >= 0) this.out[this.uv].set(BU, v0 * 2);
    this.fillConst(v0, v0 + 24, col, pane, group);
    for (let i = 0; i < 36; i++) this.idx[k0 + i] = BIX[i] + v0;
    this.v = v0 + 24;
    this.k = k0 + 36;
  }
  addCyl(
    rTop: number,
    rBot: number,
    h: number,
    seg: number,
    open: boolean,
    m: T.Matrix4 | null,
    col: [number, number, number],
    pane?: [number, number, number, number],
    group = 0
  ) {
    const s = Math.floor(seg);
    if (
      this.extra ||
      (this.pane >= 0 && !pane) ||
      !(rTop >= 0 && Number.isFinite(rTop)) ||
      !(rBot >= 0 && Number.isFinite(rBot)) ||
      !(h > 0 && Number.isFinite(h)) ||
      !(s >= 3 && s <= 64)
    ) {
      this.addGeo(once(new T.CylinderGeometry(rTop, rBot, h, seg, 1, open)), m, col, pane, group, { consume: true });
      return;
    }
    const t = cylinderTemplate(s, open, rTop > 0, rBot > 0),
      v0 = this.v,
      k0 = this.k,
      nv = t.v,
      ni = t.ix.length,
      n3 = nv * 3;
    this.grow(v0 + nv, k0 + ni);
    const oP = this.out[this.position],
      oN = this.out[this.normal],
      off = v0 * 3,
      same = rTop === rBot,
      sl = (rBot - rTop) / h;
    for (let i = 0; i < nv; i++) {
      const j = i * 3,
        r = t.p[j + 1] > 0 ? rTop : rBot;
      oP[off + j] = t.p[j] * r;
      oP[off + j + 1] = t.p[j + 1] * h;
      oP[off + j + 2] = t.p[j + 2] * r;
      if (!same && i < t.torso) {
        const u = (i % (s + 1)) * 2,
          sn = t.sc[u],
          cs = t.sc[u + 1],
          iv = 1 / (Math.sqrt(sn * sn + sl * sl + cs * cs) || 1);
        oN[off + j] = sn * iv;
        oN[off + j + 1] = sl * iv;
        oN[off + j + 2] = cs * iv;
      } else {
        oN[off + j] = t.n[j];
        oN[off + j + 1] = t.n[j + 1];
        oN[off + j + 2] = t.n[j + 2];
      }
    }
    if (m) {
      copyPositions(oP, off, oP, n3, m, off);
      copyNormals(oN, off, oN, n3, m, off);
    }
    if (this.uv >= 0) this.out[this.uv].set(t.u, v0 * 2);
    this.fillConst(v0, v0 + nv, col, pane, group);
    for (let i = 0; i < ni; i++) this.idx[k0 + i] = t.ix[i] + v0;
    this.v = v0 + nv;
    this.k = k0 + ni;
  }
  addQuad(
    a: readonly number[],
    b: readonly number[],
    c: readonly number[],
    d: readonly number[],
    col: [number, number, number],
    pane?: [number, number, number, number],
    group = 0,
    uv0: [number, number] = [0, 0]
  ) {
    if (this.extra || (this.pane >= 0 && !pane)) {
      for (const [name, s] of this.names) {
        if ((name === 'position' || name === 'normal' || name === 'color') && s === 3) continue;
        if (name === 'uv' && s === 2) continue;
        if (name === 'pane' && s === 4 && pane) continue;
        throw new Error('join: a piece without ' + name);
      }
      throw new Error('join: a piece without color');
    }
    const w = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
      h = Math.hypot(a[0] - d[0], a[1] - d[1], a[2] - d[2]);
    face(face0,a,b,d);
    face(face1,b,c,d);
    const flat=face0.equals(face1),nv=flat?4:6,v0=this.v,k0=this.k;
    this.grow(v0+nv,k0+6);
    const P=this.out[this.position],N=this.out[this.normal],U=this.uv>=0?this.out[this.uv]:undefined;
    const [u,v]=uv0;
    corner(P,N,U,v0,  a,face0,u,  v);
    corner(P,N,U,v0+1,b,face0,u+w,v);
    corner(P,N,U,v0+2,d,face0,u,  v+h);
    if(flat){
      corner(P,N,U,v0+3,c,face1,u+w,v+h);
    }else{
      corner(P,N,U,v0+3,b,face1,u+w,v);
      corner(P,N,U,v0+4,c,face1,u+w,v+h);
      corner(P,N,U,v0+5,d,face1,u,  v+h);
    }
    for(let i=0;i<6;i++)this.idx[k0+i]=v0+i;
    if(flat){
      this.idx[k0+3]=v0+1;
      this.idx[k0+4]=v0+3;
      this.idx[k0+5]=v0+2;
    }
    this.fillConst(v0, v0 + nv, col, pane, group);
    this.v = v0 + nv;
    this.k = k0 + 6;
  }
  /** Box variant supporting metre-scaled UVs and face skipping without adding branches to `addBox`. */
  addBoxMapped(
    w: number,
    h: number,
    d: number,
    m: T.Matrix4 | null,
    col: [number, number, number],
    pane?: [number, number, number, number],
    metreUv = false,
    skip?: 'x' | 'y'
  ) {
    if (this.extra || (this.pane >= 0 && !pane)) {
      const g = boxOf(w, h, d);
      if (metreUv) {
        const u = g.attributes.uv as T.BufferAttribute;
        for (let i = 0; i < 24; i++) {
          const f = i >> 2;
          u.setXY(i, u.getX(i) * (f < 2 ? d : w), u.getY(i) * (f < 2 ? h : f < 4 ? d : h));
        }
      }
      if (skip) {
        const x = [...g.index!.array];
        x.splice(skip === 'x' ? 0 : 12, 12);
        g.setIndex(x);
      }
      try {
        this.addGeo(g, m, col, pane, 0, { consume: true });
      } catch (e) {
        spendAll(g);
        g.dispose();
        throw e;
      }
      return;
    }
    const ni = skip ? 24 : 36,
      v0 = this.v,
      k0 = this.k;
    this.grow(v0 + 24, k0 + ni);
    const oP = this.out[this.position],
      off = v0 * 3;
    for (let i = 0; i < 72; i += 3) {
      oP[off + i] = BP[i] * w;
      oP[off + i + 1] = BP[i + 1] * h;
      oP[off + i + 2] = BP[i + 2] * d;
    }
    if (m) copyPositions(oP, off, oP, 72, m, off);
    copyNormals(this.out[this.normal], off, BN, 72, m);
    if (this.uv >= 0) {
      const oU = this.out[this.uv],
        uOff = v0 * 2;
      if (metreUv) {
        for (let i = 0; i < 24; i++) {
          const f = i >> 2;
          oU[uOff + i * 2] = BU[i * 2] * (f < 2 ? d : w);
          oU[uOff + i * 2 + 1] = BU[i * 2 + 1] * (f < 2 ? h : f < 4 ? d : h);
        }
      } else oU.set(BU, uOff);
    }
    this.fillConst(v0, v0 + 24, col, pane, 0);
    if (!skip) for (let i = 0; i < 36; i++) this.idx[k0 + i] = BIX[i] + v0;
    else if (skip === 'x') for (let i = 0; i < 24; i++) this.idx[k0 + i] = BIX[i + 12] + v0;
    else
      for (let i = 0; i < 12; i++) {
        this.idx[k0 + i] = BIX[i] + v0;
        this.idx[k0 + 12 + i] = BIX[i + 24] + v0;
      }
    this.v = v0 + 24;
    this.k = k0 + ni;
  }
  /** Scales cylinder UVs in-place to match `u * r * 6.283` and `v * h` without altering `addCyl`. */
  scaleCylUv(v0: number, r: number, h: number) {
    if (this.uv < 0) return;
    const oU = this.out[this.uv];
    for (let i = v0 * 2, e = this.v * 2; i < e; i += 2) {
      oU[i] = oU[i] * r * 6.283;
      oU[i + 1] *= h;
    }
  }
  addWall(
    line: readonly (readonly [number, number])[],
    y0: number,
    y1: number,
    col: [number, number, number],
    pane?: [number, number, number, number],
    open = false,
    top?: readonly (readonly [number, number])[]
  ) {
    const n = line.length,
      segs = open ? Math.max(0, n - 1) : n,
      t = top ?? line;
    if (this.extra || (this.pane >= 0 && !pane) || (top && y1 === y0)) {
      const p: number[] = [],
        uv: number[] = [];
      let u = 0;
      for (let i = 0; i < segs; i++) {
        const j = (i + 1) % n,
          a = line[i],
          b = line[j],
          c = t[i],
          d = t[j],
          l = Math.hypot(b[0] - a[0], b[1] - a[1]),
          h = y1 - y0;
        p.push(a[0], y0, a[1], c[0], y1, c[1], d[0], y1, d[1], a[0], y0, a[1], d[0], y1, d[1], b[0], y0, b[1]);
        uv.push(u, 0, u, h, u + l, h, u, 0, u + l, h, u + l, 0);
        u += l;
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      try {
        this.addGeo(once(g), null, col, pane, 0, { consume: true });
      } catch (e) {
        spendAll(g);
        g.dispose();
        throw e;
      }
      return;
    }
    if (!segs) return;
    const vStart = this.v,
      h = y1 - y0;
    let u = 0;
    for (let i = 0; i < segs; i++) {
      const j = (i + 1) % n,
        a = line[i],
        b = line[j],
        c = t[i],
        d = t[j],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      WA[0] = a[0]; WA[1] = y0; WA[2] = a[1];
      WB[0] = b[0]; WB[1] = y0; WB[2] = b[1];
      WC[0] = c[0]; WC[1] = y1; WC[2] = c[1];
      WD[0] = d[0]; WD[1] = y1; WD[2] = d[1];
      face(face0, WA, WC, WD);
      face(face1, WA, WD, WB);
      const flat = face0.equals(face1),
        nv = flat ? 4 : 6,
        v0 = this.v,
        k0 = this.k;
      this.grow(v0 + nv, k0 + 6);
      const P = this.out[this.position],
        N = this.out[this.normal],
        U = this.uv >= 0 ? this.out[this.uv] : undefined;
      corner(P, N, U, v0, WA, face0, u, 0);
      corner(P, N, U, v0 + 1, WC, face0, u, h);
      corner(P, N, U, v0 + 2, WD, face0, u + l, h);
      if (flat) {
        corner(P, N, U, v0 + 3, WB, face1, u + l, 0);
        this.idx[k0] = v0;
        this.idx[k0 + 1] = v0 + 1;
        this.idx[k0 + 2] = v0 + 2;
        this.idx[k0 + 3] = v0;
        this.idx[k0 + 4] = v0 + 2;
        this.idx[k0 + 5] = v0 + 3;
      } else {
        corner(P, N, U, v0 + 3, WA, face1, u, 0);
        corner(P, N, U, v0 + 4, WD, face1, u + l, h);
        corner(P, N, U, v0 + 5, WB, face1, u + l, 0);
        for (let q = 0; q < 6; q++) this.idx[k0 + q] = v0 + q;
      }
      this.v = v0 + nv;
      this.k = k0 + 6;
      u += l;
    }
    this.fillConst(vStart, this.v, col, pane, 0);
  }
  paintColor(v0: number, paint: readonly number[], col: [number, number, number]) {
    if (this.color < 0) return;
    const a = this.out[this.color],
      r = col[0],
      g = col[1],
      b = col[2];
    for (const i of paint) {
      const j = (v0 + i) * 3;
      a[j] = r;
      a[j + 1] = g;
      a[j + 2] = b;
    }
  }
  /** Copies a contiguous vertex/index slice from another StreamBin or finished chunk under transform `m`. */
  appendSlice(
    src: StreamBin | T.BufferGeometry,
    sv0: number,
    sv1: number,
    sk0: number,
    sk1: number,
    m: T.Matrix4 | null
  ) {
    const nv = sv1 - sv0,
      nk = sk1 - sk0;
    if (nv <= 0 && nk <= 0) return;
    const v0 = this.v,
      k0 = this.k;
    this.grow(v0 + nv, k0 + nk);
    const isBin = src instanceof StreamBin;
    for (let q = 0; q < this.names.length; q++) {
      const [name, s] = this.names[q],
        sa = isBin ? src.out[q] : ((src.attributes[name] as T.BufferAttribute).array as Float32Array);
      if (q === this.position) copyPositions(this.out[q], v0 * 3, sa, nv * 3, m, sv0 * 3);
      else if (q === this.normal) copyNormals(this.out[q], v0 * 3, sa, nv * 3, m, sv0 * 3);
      else {
        this.out[q].set(sa.subarray(sv0 * s, sv1 * s), v0 * s);
        if (name === 'tangent' && m) new T.BufferAttribute(this.out[q].subarray(v0 * s, (v0 + nv) * s), s).transformDirection(m);
      }
    }
    const si = isBin ? src.idx : src.index!.array,
      delta = v0 - sv0;
    for (let i = 0; i < nk; i++) this.idx[k0 + i] = si[sk0 + i] + delta;
    this.v = v0 + nv;
    this.k = k0 + nk;
  }
  // A mirrored piece uses loose triangles, just as in Batcher.add.
  // Fill only the attributes supplied by the piece before sharing corners.
  // Uniform colour and window indices can be written once per output vertex.
  addGeo(
    geo: T.BufferGeometry,
    m: T.Matrix4 | null,
    col?: [number, number, number],
    pane?: [number, number, number, number],
    group = 0,
    options: { zeroUv?: boolean; mirror?: boolean; consume?: boolean } = {}
  ) {
    const { zeroUv, mirror, consume } = options;
    const flip = mirror && m !== null && m.determinant() < 0,
      noNor = !geo.attributes.normal;
    let g = geo,
      tmp = false;
    if (noNor || (flip && geo.index)) {
      g = geo.index ? geo.toNonIndexed() : new T.BufferGeometry();
      if (!geo.index)
        for (const [q] of this.names) {
          const a = geo.attributes[q] as T.BufferAttribute | undefined;
          if (a)
            g.setAttribute(
              q,
              (a as any).isInterleavedBufferAttribute ? a.clone() : new T.BufferAttribute(a.array.slice(), a.itemSize, a.normalized)
            );
        }
      if (noNor) g.computeVertexNormals();
      tmp = true;
    }
    try {
      const c = g.attributes.position.count,
        v0 = this.v,
        k0 = this.k,
        hasC = !!g.attributes.color,
        hasU = !!g.attributes.uv,
        hasPane = !!g.attributes.pane,
        I = g.index?.array,
        ic = I ? I.length : c;
      if (c) this.grow(v0 + c, k0 + ic);
      let dm = 0;
      for (let q = 0; q < this.names.length; q++) {
        const [name, s] = this.names[q],
          a = g.attributes[name] as T.BufferAttribute | undefined;
        if (q === this.color && !hasC && col) {
          if (s !== 3) throw new Error('join: a piece without color');
          continue;
        }
        if ((q === this.pane && !hasPane && pane) || (q === this.uv && !hasU && zeroUv)) continue;
        if (!a || a.itemSize !== s) throw new Error('join: a piece without ' + name);
        const arr = (a as any).isInterleavedBufferAttribute ? a.clone().array : a.array;
        if (!(arr instanceof Float32Array)) throw new Error('join: ' + name + ' is ' + arr.constructor.name);
        if (a.count !== c) throw new Error('join: wrong number of ' + name + ' values');
        if (!c) continue;
        if (q === this.position) copyPositions(this.out[q], v0 * 3, arr, c * 3, m);
        else if (q === this.normal) copyNormals(this.out[q], v0 * 3, arr, c * 3, m);
        else {
          const n = c * s;
          this.out[q].set(arr.length === n ? arr : arr.subarray(0, n), v0 * s);
          if (q === this.pane && group) for (let i = v0 * 4 + 2, e = (v0 + c) * 4; i < e; i += 4) this.out[q][i] += group;
          if (name === 'tangent' && m) new T.BufferAttribute(this.out[q].subarray(v0 * s, (v0 + c) * s), s).transformDirection(m);
        }
        if (!I) {
          this.fields[dm] = this.out[q];
          this.sizes[dm++] = s;
        }
      }
      if (!c) return;
      if (flip) {
        const oP = this.out[this.position],
          oN = this.out[this.normal],
          s = v0 * 3,
          e = (v0 + c) * 3;
        for (const a of [oP, oN])
          for (let i = s; i + 8 < e; i += 9)
            for (let j = 0; j < 3; j++) {
              const t = a[i + 3 + j];
              a[i + 3 + j] = a[i + 6 + j];
              a[i + 6 + j] = t;
            }
      }
      let v1: number;
      if (I) {
        for (let i = 0; i < ic; i++) this.idx[k0 + i] = I[i] + v0;
        v1 = v0 + c;
      } else v1 = shareTriangles(this.fields, this.fields, this.sizes, dm, v0, c, this.idx, k0);
      this.fillConst(v0, v1, hasC ? undefined : col, hasPane ? undefined : pane, group, !hasU && zeroUv);
      this.v = v1;
      this.k = k0 + ic;
    } finally {
      if (tmp) {
        spendAll(g);
        g.dispose();
      }
    }
    if (consume && mine.has(geo)) spendAll(geo);
  }
  finish(): T.BufferGeometry {
    const g = new T.BufferGeometry();
    for (let q = 0; q < this.names.length; q++) {
      const [name, s] = this.names[q],
        a = this.out[q];
      g.setAttribute(name, new T.BufferAttribute(this.v < this.vCap ? a.slice(0, this.v * s) : a, s));
      if (this.v < this.vCap) spend(a);
    }
    const ix = this.v < 65536 ? Uint16Array.from(this.idx.subarray(0, this.k)) : this.k < this.kCap ? this.idx.slice(0, this.k) : this.idx;
    g.setIndex(new T.BufferAttribute(ix, 1));
    if (ix !== this.idx) spend(this.idx);
    this.out = [];
    this.fields.length = 0;
    this.sizes.length = 0;
    this.idx = EMPTY32;
    this.v = this.k = this.vCap = this.kCap = 0;
    return g;
  }
  /** Releases internal staging buffers immediately when a bin is aborted or fully transferred. */
  dispose() {
    for (const a of this.out) spend(a);
    spend(this.idx);
    this.out = [];
    this.fields.length = 0;
    this.sizes.length = 0;
    this.idx = EMPTY32;
    this.v = this.k = this.vCap = this.kCap = 0;
  }
}
export function join(
  list: T.BufferGeometry[],
  names: [string, number][],
  /** Leave them as loose triangles. */ loose = false,
  /** The pieces are not needed afterwards. */ used = false,
  /** First output vertex of each piece, after sharing. */ starts?: number[]
): T.BufferGeometry {
  let n = 0,
    m = 0;
  for (const g of list) {
    const c = g.attributes.position.count;
    n += c;
    m += g.index ? g.index.count : c;
  }
  const sz = names.map(([, s]) => s),
    out = sz.map((s) => new Float32Array(n * s)),
    idx = new Uint32Array(m);
  let v = 0,
    k = 0;
  for (const g of list) {
    starts?.push(v);
    const A = names.map(([q, s]) => {
        const a = g.attributes[q] as T.BufferAttribute | undefined;
        if (!a || a.itemSize !== s) throw new Error('join: a piece without ' + q);
        if (!(a.array instanceof Float32Array)) throw new Error('join: ' + q + ' is ' + a.array.constructor.name);
        return a.array as Float32Array;
      }),
      c = g.attributes.position.count;
    if (g.index || loose) {
      for (let q = 0; q < A.length; q++) {
        const count = c * sz[q],
          a = A[q];
        out[q].set(a.length === count ? a : a.subarray(0, count), v * sz[q]);
      }
      const I = g.index?.array ?? [];
      for (let i = 0; i < I.length; i++) idx[k++] = I[i] + v;
      v += c;
      if (used) spendAll(g);
      continue;
    }
    v = shareTriangles(A, out, sz, A.length, v, c, idx, k);
    k += c;
    if (used) spendAll(g);
  }
  const o = new T.BufferGeometry();
  names.forEach(([q, s], i) => {
    o.setAttribute(q, new T.BufferAttribute(v < n ? out[i].slice(0, v * s) : out[i], s));
    if (v < n) spend(out[i]);
  });
  if (!loose) o.setIndex(new T.BufferAttribute(v < 65536 ? Uint16Array.from(idx) : idx, 1));
  if (loose || v < 65536) spend(idx);
  return o;
}
