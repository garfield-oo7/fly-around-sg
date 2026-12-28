import {PHONE} from './level';
/** Keyboard, drag-to-look, wheel and touch. The pointer is never locked, so letting go frees the cursor at once. */
export class Input{
  keys=new Set<string>();dx=0;dy=0;wheel=0;dragging=false;stick={x:0,y:0};private pressed=new Set<string>();
  touchFast=false;touchLift=0;touchStep=0;
  touchPad=false;
  private active=true;
  get enabled(){return this.active}
  set enabled(value:boolean){this.active=value;if(!value)this.clear()}
  private look=-1;private lx=0;private ly=0;private walk=-1;private wx=0;private wy=0;moved=0;onTap?:(x:number,y:number)=>void;
  constructor(private el:HTMLElement){
    const typing=(e:Event)=>{const t=e.target as HTMLElement;return !!t&&(/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)||t.isContentEditable)};
    addEventListener('keydown',e=>{if(!this.enabled||typing(e)||e.metaKey||e.ctrlKey||e.altKey)return;if(!this.keys.has(e.code)){if(e.repeat)return;this.pressed.add(e.code)}this.keys.add(e.code);if(/^(Arrow|Space)/.test(e.code))e.preventDefault()});
    addEventListener('keyup',e=>this.keys.delete(e.code));addEventListener('blur',()=>this.clear());document.addEventListener('visibilitychange',()=>document.hidden&&this.clear());
    el.style.touchAction='none';el.style.cursor='grab';
    el.addEventListener('pointerdown',e=>{
      if(!this.enabled||e.pointerType==='mouse'&&e.button!==0&&e.button!==2)return;
      if(e.pointerType==='touch'&&PHONE&&e.clientX<24)return;
      (document.activeElement as HTMLElement)?.blur?.();
      if(e.pointerType==='touch'&&!this.touchPad&&e.clientX<innerWidth*.42&&e.clientY>innerHeight*.35&&this.walk<0){
        this.walk=e.pointerId;this.wx=e.clientX;this.wy=e.clientY;el.setPointerCapture(e.pointerId);return}
      if(this.look<0){this.look=e.pointerId;this.lx=e.clientX;this.ly=e.clientY;this.moved=0;this.dragging=true;el.style.cursor='grabbing';el.setPointerCapture(e.pointerId)}});
    el.addEventListener('pointermove',e=>{if(e.pointerId===this.walk){this.setStick((e.clientX-this.wx)/56,(this.wy-e.clientY)/56);return}
      if(e.pointerId!==this.look)return;const a=e.clientX-this.lx,b=e.clientY-this.ly;this.dx+=a;this.dy+=b;this.moved+=Math.abs(a)+Math.abs(b);this.lx=e.clientX;this.ly=e.clientY});
    const up=(e:PointerEvent)=>{if(e.pointerId===this.walk){this.walk=-1;this.stick={x:0,y:0}}if(e.pointerId===this.look){this.look=-1;this.dragging=false;el.style.cursor='grab';if(this.moved<5&&e.type==='pointerup')this.onTap?.(e.clientX,e.clientY)}};
    el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);el.addEventListener('lostpointercapture',up);el.addEventListener('contextmenu',e=>e.preventDefault());
    el.addEventListener('wheel',e=>{if(!this.enabled)return;e.preventDefault();this.wheel+=e.deltaY*(e.deltaMode===1?16:1)},{passive:false})}
  setTouchMove(right:number,forward:number):void{
    if(this.walk>=0){
      const id=this.walk;this.walk=-1;
      if(this.el.hasPointerCapture(id))this.el.releasePointerCapture(id)
    }
    this.setStick(right,forward)
  }
  private setStick(right:number,forward:number){
    if(!this.enabled)return;
    const l=Math.max(1,Math.hypot(right,forward));this.stick={x:right/l,y:-forward/l}
  }
  jump():void{if(this.enabled)this.pressed.add('Space')}
  /** Has anyone tried to move or look yet? */
  get used(){return this.enabled&&(this.pressed.size>0||this.keys.size>0||this.dragging||this.walk>=0||this.wheel!==0||
    this.stick.x!==0||this.stick.y!==0||this.touchFast||this.touchLift!==0||this.touchStep!==0)}
  clear(){
    this.keys.clear();this.pressed.clear();this.stick={x:0,y:0};
    this.touchFast=false;this.touchLift=this.touchStep=0;
    this.dx=this.dy=this.wheel=this.moved=this.lx=this.ly=this.wx=this.wy=0;
    this.dragging=false;this.el.style.cursor='grab';
    for(const id of [this.look,this.walk])if(id>=0&&this.el.hasPointerCapture(id))this.el.releasePointerCapture(id);
    this.look=this.walk=-1
  }
  /** True once per key press. */
  hit(c:string){return this.pressed.delete(c)}
  /** Forward and right, -1 to 1. */
  axes(){
    if(!this.enabled)return{f:0,r:0};
    const k=(...c:string[])=>c.some(x=>this.keys.has(x))?1:0;
    const f=k('KeyW','ArrowUp')-k('KeyS','ArrowDown')-this.stick.y,r=k('KeyD','ArrowRight')-k('KeyA','ArrowLeft')+this.stick.x;
    const l=Math.max(1,Math.hypot(f,r));return{f:f/l,r:r/l}
  }
  drain(){const o={dx:this.dx,dy:this.dy,wheel:this.wheel};this.dx=this.dy=this.wheel=0;return o}
  endFrame(){this.pressed.clear()}
}
