import * as T from 'three';
import type {LabCtx} from './index';import type {Pt} from '../core/types';
/* Row z 0: lamps, seats, bins, rails. Row z 20: dining, bikes, signals, signs. Row z 45: shelter and bus stop. z 80: vehicles. z 130: boats. x 200: a crossroads with traffic. */
export function build(c:LabCtx){const p=c.kit.props;
  (['street','promenade','park','heritage'] as const).forEach((k,i)=>p.lamp(-12+i*4,-3,Math.PI,k));
  p.bench(-12,0,Math.PI);p.bench(-9.2,0,Math.PI,'backless');p.bench(-6.4,0,Math.PI,'stone');p.bin(-4.2,0,Math.PI);p.bin(-2.6,0,Math.PI,'set');p.dustbin(-1.2,0,Math.PI);p.bollards([[0,0],[3.2,0]],1.6);p.bollard(4.6,0,'stone');p.bollard(5.8,0,'lit');p.lifebuoy(7.2,0,Math.PI);p.bbqPit(9.2,0,Math.PI);
  (['steel','glass','timber','concrete'] as const).forEach((k,i)=>p.railing([[-14+i*7,4.5],[-8+i*7,4.5]],k));p.exerciseBar(15,0,Math.PI);
  p.tableSet(-10,20,.3,{umbrella:0xefe6d2});p.tableSet(-6,20,0,{seats:2,umbrella:0x2f6d57});p.parasol(-2.5,20,0xd8433b,.4);p.parasol(.2,20,0x2866a8,2);p.bicycle(3,20,1.2);p.bikeRack(7,20,Math.PI);p.trafficLight(11,20,Math.PI,{state:'red'});p.trafficLight(14,20,Math.PI,{arm:3.5});['speed50','noentry','oneway','zebra','cycle'].forEach((k,i)=>p.roadSign(-11+i*1.1,16,Math.PI,k));p.roadSign(-3.5,16,Math.PI,'Bayfront Avenue');p.planter(0,16,Math.PI,{plants:'heliconia'});p.planter(3,16,Math.PI);p.planter(6,16,Math.PI,{kind:'timber',plants:'frangipani',w:1.2,d:1.2});p.fountainJet(9,15,3);p.fountainJet(10,15,2);
  p.shelter([[-16,45],[2,45]]);p.busStop(10,45,Math.PI);
  p.car(-9,80,2.2,{color:0x9c1c22});p.car(-5.5,80,2.2,{type:'suv',color:0xf0f1f1});p.car(-2,80,2.2,{type:'van',color:0xe9e6dc});p.taxi(1.5,80,2.2);p.car(5,80,-.9,{color:0x1f3c66});p.taxi(8.5,80,-.9);p.bus(-6,66,1.9);p.bus(9,66,1.9,{livery:'green'});
  p.bumboat(0,130,2.3);p.bumboat(12,130,1.0);p.ship(-60,-500,1.57);p.ship(260,-620,1.57,'tanker');const sea=new T.Mesh(new T.PlaneGeometry(60,30).rotateX(-Math.PI/2),new T.MeshStandardMaterial({color:0x2a4a48,roughness:.15}));sea.position.set(0,.02,130);c.scene.add(sea);
  const road=new T.Mesh(new T.PlaneGeometry(8,160).rotateX(-Math.PI/2),new T.MeshStandardMaterial({color:0x3a3b3d,roughness:.9}));road.position.set(200,.02,0);road.receiveShadow=true;const r2=road.clone();r2.rotation.y=Math.PI/2;r2.position.y=.03;c.scene.add(road,r2);
  const a:Pt[]=[[200,-80],[200,80]],b:Pt[]=[[120,0],[280,0]];const tr=p.traffic([{pts:a,width:8},{pts:b,width:8}],{count:18});
  for(const z of[-60,-36,-12,12,36,60]){p.lamp(205,z,-Math.PI/2);p.lamp(200+z,5,0)}
  // Expose the overlap check to the lab.
  (window as any).__traffic={run:(sec:number)=>{let worst=1e9,moved=0;const v=c.root.position;for(let i=0;i<sec*30;i++){tr.update(1/30);for(let q=0;q<tr.cars.length;q++){moved+=tr.cars[q].v/30;for(let w=q+1;w<tr.cars.length;w++)worst=Math.min(worst,tr.clearance(tr.cars[q],tr.cars[w]))}}void v;return{worst:+worst.toFixed(2),metresPerCarPerSecond:+(moved/tr.cars.length/sec).toFixed(2),stopped:tr.cars.filter(k=>k.v<.1).length,cars:tr.cars.length}}}}
