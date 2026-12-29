import * as T from 'three';
import {BOX_POS,boxOf,cylinderTemplate,join,once,own,StreamBin} from './join';
import {paced} from './pace';
import {mat,type MatName} from './materials';
import type {Pt} from './types';
import {area} from './geo';
const TILE=160;
const M = new T.Matrix4(),
  Q = new T.Quaternion(),
  E = new T.Euler(),
  P = new T.Vector3(),
  S = new T.Vector3(),
  C = new T.Color(),
  UP = new T.Vector3(0, 1, 0),
  D = new T.Vector3(),
  ONE = new T.Vector3(1, 1, 1);
const COL: [number, number, number] = [1, 1, 1],
  PLAIN: [string, number][] = [
    ['position', 3],
    ['normal', 3],
    ['color', 3]
  ],
  WITH_UV: [string, number][] = [
    ['position', 3],
    ['normal', 3],
    ['uv', 2],
    ['color', 3]
  ];
let lastColour = NaN;
function setCol(color: number | T.Color) {
  if (typeof color === 'number' && color === lastColour) return;
  C.set(color);
  COL[0] = C.r;
  COL[1] = C.g;
  COL[2] = C.b;
  lastColour = typeof color === 'number' ? color : NaN;
}
function atMat(at: At, dy = 0): T.Matrix4 {
  if (at.m) return at.m;
  const s = at.s ?? 1;
  return M.compose(
    P.set(at.x ?? 0, (at.y ?? 0) + dy, at.z ?? 0),
    Q.setFromEuler(E.set(at.rx ?? 0, at.h !== undefined ? -at.h : (at.ry ?? 0), at.rz ?? 0, 'YXZ')),
    typeof s === 'number' ? S.setScalar(s) : S.set(...s)
  );
}
// Match computeBoundingBox() after the float32 transform. Centre coordinates
// determine the spatial bin. An object's pivot can be far outside its shape.
function xzCenter(p: ArrayLike<number>, n3: number, m: T.Matrix4, sx = 1, sy = 1, sz = 1, rBot?: number, ix?: ArrayLike<number>) {
  const len = ix ? ix.length : n3;
  if (!len) return P.set(0, 0, 0);
  let x0 = 1 / 0,
    x1 = -1 / 0,
    z0 = 1 / 0,
    z1 = -1 / 0;
  const e = m.elements,
    aff = e[3] === 0 && e[7] === 0 && e[11] === 0 && e[15] === 1;
  for (let j = 0; j < len; j += ix ? 1 : 3) {
    const i = ix ? ix[j] * 3 : j,
      r = rBot !== undefined ? (p[i + 1] > 0 ? sx : rBot) : sx,
      x = Math.fround(p[i] * r),
      y = sy === 1 ? p[i + 1] : Math.fround(p[i + 1] * sy),
      z = Math.fround(p[i + 2] * (rBot !== undefined ? r : sz));
    const iw = aff ? 1 : 1 / (e[3] * x + e[7] * y + e[11] * z + e[15]),
      tx = Math.fround((e[0] * x + e[4] * y + e[8] * z + e[12]) * iw),
      tz = Math.fround((e[2] * x + e[6] * y + e[10] * z + e[14]) * iw);
    if (tx < x0) x0 = tx;
    if (tx > x1) x1 = tx;
    if (tz < z0) z0 = tz;
    if (tz > z1) z1 = tz;
  }
  return x0 <= x1 && z0 <= z1 ? P.set((x0 + x1) * 0.5, 0, (z0 + z1) * 0.5) : P.set(0, 0, 0);
}
/** Where to put a piece. Rotation is in radians. `h` is a heading (0 = north, clockwise). */
export interface At {
  x?: number;
  y?: number;
  z?: number;
  h?: number;
  rx?: number;
  ry?: number;
  rz?: number;
  s?: number | [number, number, number];
  m?: T.Matrix4;
}
type Bin = {
  m: T.Material;
  g: T.BufferGeometry[];
  s?: StreamBin;
  cast: boolean;
  recv: boolean;
  /** Bytes, counted only under a limit. */ n: number;
};
/** Collects static pieces and merges them by material and 160 m tile. This is how hand-made models stay cheap: model with as
    many boxes, tubes and lathes as the shape needs, then a whole landmark costs a few draw calls. */
export class Batcher {
  private bins = new Map<string, Bin>();
  private held = 0;
  /** `loose`: triangles stay apart, for the tile workers, whose packer joins them itself. */
  /** `limit`: bytes of pieces to hold at most. Beyond it the largest bin goes to `full` at once, which uses its pieces up. `bin` tells bins apart. */
  constructor(
    private root: T.Object3D,
    private loose = false,
    private limit = 1 / 0,
    private full?: (material: string, cast: boolean, pieces: T.BufferGeometry[], bin: string) => void
  ) {}
  // Worker bins can spill at a fixed byte budget. Subclasses and proxies
  // can override add(), so keep feeding those one shape at a time.
  private direct() {
    return this.add === Batcher.prototype.add && !this.loose && this.limit === 1 / 0;
  }
  private primBin(material: MatName | T.Material, color: number, center: T.Vector3) {
    setCol(color);
    const str = typeof material === 'string',
      m = str ? mat(material) : material,
      k = `${m.uuid},true,true,${TILE},${Math.floor(center.x / TILE)},${Math.floor(center.z / TILE)}`;
    let b = this.bins.get(k);
    if (!b) this.bins.set(k, (b = { m, g: [], s: new StreamBin(str ? PLAIN : WITH_UV), cast: true, recv: true, n: 0 }));
    return b.s!;
  }
  add(
    geo: T.BufferGeometry,
    material: MatName | T.Material,
    color: number | T.Color = 0xffffff,
    at: At = {},
    opt: {
      cast?: boolean;
      receive?: boolean;
      keep?: boolean;
      /** Metres of the square it is merged with, when less than a whole one will do. */ cell?: number;
    } = {}
  ) {
    const mat4 = atMat(at),
      cast = opt.cast ?? true,
      recv = opt.receive ?? true,
      q = opt.cell ?? TILE,
      str = typeof material === 'string',
      m = str ? mat(material) : material;
    if (!this.loose && this.limit === 1 / 0) {
      const pa = geo.attributes.position as T.BufferAttribute,
        arr = (pa as any).isInterleavedBufferAttribute ? pa.clone().array : pa.array;
      const center = xzCenter(
        arr,
        pa.count * 3,
        mat4,
        1,
        1,
        1,
        undefined,
        geo.index && (!geo.attributes.normal || mat4.determinant() < 0) ? geo.index.array : undefined
      );
      const k = `${m.uuid},${cast},${recv},${q},${Math.floor(center.x / q)},${Math.floor(center.z / q)}`;
      let b = this.bins.get(k);
      const fresh = !b;
      if (!b) {
        const names: [string, number][] = [];
        for (const ak in geo.attributes)
          if (!str || ak === 'position' || ak === 'normal' || ak === 'color')
            names.push([ak, (geo.attributes[ak] as T.BufferAttribute).itemSize]);
        if (!geo.attributes.normal) names.push(['normal', 3]);
        if (!geo.attributes.color) names.push(['color', 3]);
        b = { m, g: [], s: new StreamBin(names), cast, recv, n: 0 };
      }
      if (!geo.attributes.color) setCol(color);
      b.s!.addGeo(geo, mat4, COL, undefined, 0, { mirror: true, consume: true });
      if (fresh) this.bins.set(k, b);
      return this;
    }
    M.copy(mat4);
    let g = own(geo, this.loose || M.determinant() < 0);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k) && str) g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    g.applyMatrix4(M);
    if (M.determinant() < 0) {
      const p = g.attributes.position.array as Float32Array,
        n = g.attributes.normal.array as Float32Array;
      for (const a of [p, n])
        for (let i = 0; i < a.length; i += 9)
          for (let k = 0; k < 3; k++) {
            const t = a[i + 3 + k];
            a[i + 3 + k] = a[i + 6 + k];
            a[i + 6 + k] = t;
          }
    }
    const n = g.attributes.position.count;
    if (!g.attributes.color) {
      setCol(color);
      const c = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        c[i * 3] = COL[0];
        c[i * 3 + 1] = COL[1];
        c[i * 3 + 2] = COL[2];
      }
      g.setAttribute('color', new T.BufferAttribute(c, 3));
    }
    if (str && g.attributes.uv) g.deleteAttribute('uv');
    g.computeBoundingBox();
    const c = g.boundingBox!.getCenter(P),
      k = `${m.uuid},${cast},${recv},${q},${Math.floor(c.x / q)},${Math.floor(c.z / q)}`;
    let b = this.bins.get(k);
    if (!b) this.bins.set(k, (b = { m, g: [], cast, recv, n: 0 }));
    b.g.push(g);
    if (this.limit < 1 / 0) {
      let s = 0;
      for (const q in g.attributes) s += g.attributes[q].array.byteLength;
      b.n += s;
      this.held += s;
      while (this.held > this.limit) this.spill();
    }
    return this;
  }
  /** Hands the largest bin to `full`, or all of them. */
  spill(all = false) {
    do {
      let k = '',
        b: Bin | undefined;
      for (const [q, e] of this.bins)
        if (!b || e.n > b.n) {
          k = q;
          b = e;
        }
      if (!b) {
        this.held = 0;
        return;
      }
      this.bins.delete(k);
      this.held -= b.n;
      this.full!(b.m.name, b.cast, b.g, k);
    } while (all);
  }
  box(w: number, h: number, d: number, material: MatName | T.Material, color: number, at: At = {}) {
    const m4 = this.direct() ? atMat(at, h / 2) : undefined;
    if (!m4 || m4.determinant() < 0) return this.add(boxOf(w, h, d), material, color, { ...at, y: (at.y ?? 0) + h / 2 });
    this.primBin(material, color, xzCenter(BOX_POS, 72, m4, w, h, d)).addBox(w, h, d, m4, COL);
    return this;
  }
  cyl(r0: number, r1: number, h: number, material: MatName | T.Material, color: number, at: At = {}, seg = 16) {
    const s = Math.floor(seg),
      m4 =
        this.direct() &&
        Number.isFinite(r0) &&
        r0 >= 0 &&
        Number.isFinite(r1) &&
        r1 >= 0 &&
        Number.isFinite(h) &&
        h > 0 &&
        s >= 3 &&
        s <= 64
          ? atMat(at, h / 2)
          : undefined;
    if (!m4 || m4.determinant() < 0)
      return this.add(once(new T.CylinderGeometry(r1, r0, h, seg)), material, color, { ...at, y: (at.y ?? 0) + h / 2 });
    const t = cylinderTemplate(s, false, r1 > 0, r0 > 0);
    this.primBin(material, color, xzCenter(t.p, t.torso * 3, m4, r1, h, r1, r0)).addCyl(r1, r0, h, s, false, m4, COL);
    return this;
  }
  /** Vertical prism from a map polygon, y0 to y1. */
  prism(poly: Pt[], y0: number, y1: number, material: MatName | T.Material, color: number, holes?: Pt[][]) {
    return this.add(prism(poly, y0, y1, holes), material, color);
  }
  /** Straight round bar between two points. */
  bar(a: [number, number, number], b: [number, number, number], r: number, material: MatName | T.Material, color: number, seg = 8) {
    D.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const l = D.length(),
      s = Math.floor(seg);
    M.compose(P.set((a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, (a[2] + b[2]) * 0.5), Q.setFromUnitVectors(UP, D.normalize()), ONE);
    if (!this.direct() || !(r >= 0 && Number.isFinite(r)) || !(l > 0 && Number.isFinite(l)) || !(s >= 3 && s <= 64))
      return this.add(once(new T.CylinderGeometry(r, r, l, seg)), material, color, { m: M.clone() });
    const t = cylinderTemplate(s, false, r > 0, r > 0);
    this.primBin(material, color, xzCenter(t.p, t.torso * 3, M, r, l, r, r)).addCyl(r, r, l, s, false, M, COL);
    return this;
  }
  tube(
    pts: [number, number, number][],
    r: number,
    material: MatName | T.Material,
    color: number,
    seg = 8,
    steps = pts.length * 4,
    closed = false
  ) {
    return this.add(
      once(
        new T.TubeGeometry(
          new T.CatmullRomCurve3(
            pts.map((p) => new T.Vector3(...p)),
            closed
          ),
          steps,
          r,
          seg,
          closed
        )
      ),
      material,
      color
    );
  }
  flush() {
    const made = [...this.bins.values()].map((b) => this.merge(b));
    this.bins.clear();
    return made;
  }
  /** The same, with pictures in between. */
  async flushPaced() {
    const l = [...this.bins.values()];
    this.bins.clear();
    await paced(
      'merge',
      l.map((b) => () => {
        this.merge(b);
      })
    );
  }
  private merge(b: Bin) {
    const g = b.s
      ? b.s.finish()
      : join(
          b.g,
          Object.entries(b.g[0].attributes).map(([k, a]) => [k, a.itemSize]),
          this.loose,
          true
        );
    b.g.forEach((x) => x.dispose());
    g.computeBoundingSphere();
    const m = new T.Mesh(g, b.m);
    /* Glass goes over the water, which draws at 5. Ground decals stay below. */ if (b.m.transparent && !b.m.polygonOffset)
      m.renderOrder = 6.5;
    m.castShadow = b.cast;
    m.receiveShadow = b.recv;
    m.matrixAutoUpdate = false;
    this.root.add(m);
    return m;
  }
}
/** Vertical prism with flat-shaded sides and caps. */
export function prism(poly:Pt[],y0:number,y1:number,holes:Pt[][]=[]){
  const ring=(p:Pt[],ccw:boolean)=>{const q=p.length>1&&p[0][0]===p[p.length-1][0]&&p[0][1]===p[p.length-1][1]?p.slice(0,-1):p.slice();return(area(q)>0)===ccw?q:q.reverse()};
  const outer=ring(poly,true),hs=holes.map(h=>ring(h,false)),pos:number[]=[],uv:number[]=[];
  for(const r of[outer,...hs]){let u=0;for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);pos.push(a[0],y0,a[1],a[0],y1,a[1],b[0],y1,b[1],a[0],y0,a[1],b[0],y1,b[1],b[0],y0,b[1]);uv.push(u,y0,u,y1,u+l,y1,u,y0,u+l,y1,u+l,y0);u+=l}}
  const v=(r:Pt[])=>r.map(p=>new T.Vector2(p[0],p[1])),all=[...outer,...hs.flat()];
  for(const[a,b,c]of T.ShapeUtils.triangulateShape(v(outer),hs.map(v))){const A=all[a],B=all[b],D=all[c],cw=(B[0]-A[0])*(D[1]-A[1])-(B[1]-A[1])*(D[0]-A[0])>0;const[q,w]=cw?[D,B]:[B,D];
    pos.push(A[0],y1,A[1],q[0],y1,q[1],w[0],y1,w[1],A[0],y0,A[1],w[0],y0,w[1],q[0],y0,q[1]);uv.push(0,0,0,0,0,0,0,0,0,0,0,0)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();return g}
