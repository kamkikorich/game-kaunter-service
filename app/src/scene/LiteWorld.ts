import type { QueueSnapshot, TicketSnapshot, CounterSnapshot } from '../sim/queue/types';
import { OFFICE_LAYOUT, DESK_BY_STAFF_ID, WAITING_SEAT_BY_ID, COUNTER_STATION_BY_ID } from '../data/layout';
import { STAFF_ROSTER } from '../data/roster';
import { projectFrontal, projectPortrait, PORTRAIT_WIDTH, PORTRAIT_HEIGHT, immersiveProjection } from './frontalProjection';

type XY = [number, number];
type Ink = CanvasRenderingContext2D;
type FacePalette = { skin: string; shade: string; hair: string; shirt: string; pants: string; style: number; badge: boolean };
type Actor = { id: string; pos: XY; target: XY; path: XY[]; ticket: TicketSnapshot; facing: number; step: number };
export interface LiteWorldActions {
  onGuest?: (ticketId: string) => void;
  onCounter?: (counterId: string) => void;
}
// There is one active LiteWorld per application. Static art and hit testing share
// the camera; only an orientation change rebuilds the cached illustration.
let W = 1000;
let H = 600;
let project = projectFrontal;
function configureProjection(portrait: boolean): void {
  W = portrait ? PORTRAIT_WIDTH : 1000;
  H = portrait ? PORTRAIT_HEIGHT : 600;
  project = portrait ? projectPortrait : projectFrontal;
}
const MIN_FRAME = 1000 / 24;
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const dist = (a: XY, b: XY) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const palette = {
  cream: '#fff3d5', wood: '#b88454', woodLit: '#e4bf87', woodShade: '#8b603f',
  navy: '#234563', navyShadow: '#183149', blue: '#417da1', cyan: '#9adbc8',
  tile: '#d9e1d9', ink: '#102a40', gold: '#f9d27d',
};
function canvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
}
function poly(c: Ink, points: XY[], color: string, line?: string, width = .7): void {
  c.beginPath(); c.moveTo(...points[0]); points.slice(1).forEach(p => c.lineTo(...p)); c.closePath();
  c.fillStyle = color; c.fill();
  if (line) { c.strokeStyle = line; c.lineWidth = width; c.stroke(); }
}
function round(c: Ink, x: number, y: number, w: number, h: number, r: number, color: string, line?: string): void {
  c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = color; c.fill();
  if (line) { c.strokeStyle = line; c.lineWidth = 1; c.stroke(); }
}
function ellipse(c: Ink, x: number, y: number, rx: number, ry: number, fill: string, angle = 0): void {
  c.beginPath(); c.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2); c.fillStyle = fill; c.fill();
}
function line(c: Ink, a: XY, b: XY, color: string, width = 1): void {
  c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.strokeStyle = color; c.lineWidth = width; c.stroke();
}
function rect(c: Ink, x: number, y: number, w: number, d: number, color: string, z = 0, stroke?: string): void {
  poly(c, [project(x, y, z), project(x+w, y, z), project(x+w, y+d, z), project(x, y+d, z)], color, stroke);
}
function box(c: Ink, x: number, y: number, w: number, d: number, h: number, colors: [string,string,string], z = 0, stroke = '#17314920'): void {
  const [top, front, side] = colors;
  poly(c, [project(x,y,z),project(x+w,y,z),project(x+w,y,z+h),project(x,y,z+h)], front, stroke);
  // The visible side faces the centre of the frontal camera.
  const edge = x+w <= 0 ? x+w : x >= 0 ? x : null;
  if(edge !== null)poly(c, [project(edge,y,z),project(edge,y+d,z),project(edge,y+d,z+h),project(edge,y,z+h)], side, stroke);
  rect(c,x,y,w,d,top,z+h,stroke);
}
function shadow(c: Ink,x: number,y:number,w:number,d:number):void {
  const p=project(x,y); ellipse(c,p[0]+4,p[1]+4,w*17,d*11,'#102b3b24');
}
function label(c: Ink, text: string, x: number, y: number, z: number, color = '#29495c', size = 11): void {
  const p = project(x,y,z);
  c.save(); c.translate(...p);
  c.font = `800 ${size}px Manrope, system-ui, sans-serif`; c.textAlign='center'; c.textBaseline='middle';
  c.fillStyle=color; c.fillText(text,0,0); c.restore();
}
function seat(c: Ink, x: number, y: number, color = '#547fa2', broad = false): void {
  const w = broad ? .70 : .50;
  box(c,x-w/2,y-.28,.08,.58,.38,['#7d929e','#405d74','#435a6e']);
  box(c,x+w/2-.08,y-.28,.08,.58,.38,['#7d929e','#405d74','#435a6e']);
  box(c,x-w/2,y-.28,w,.56,.12,[color,'#315674','#26465d'],.36);
  box(c,x-w/2,y+.19,w,.11,.43,['#6c97b6',color,'#345672'],.46);
  line(c,project(x-w/2+.05,y-.23,.49),project(x+w/2-.05,y-.23,.49),'#b2cbda85',1.3);
}
function monitor(c: Ink,x:number,y:number,z:number=0.85):void {
  box(c,x-.15,y-.1,.30,.23,.045,['#39536b','#253f56','#183146'],z);
  box(c,x-.04,y,.08,.08,.20,['#9eb6b9','#4d6671','#62828d'],z);
  box(c,x-.31,y+.02,.62,.115,.37,['#47647f','#152c42','#203d53'],z+.17);
  // A softly lit screen, seen from the public side.
  poly(c,[project(x-.27,y+.01,z+.22),project(x+.27,y+.01,z+.22),project(x+.27,y+.01,z+.49),project(x-.27,y+.01,z+.49)],'#4b9ca3');
  line(c,project(x-.22,y,z+.43),project(x+.12,y,z+.43),'#c5f2de',1.3);
  line(c,project(x-.22,y,z+.36),project(x+.20,y,z+.36),'#89d2cf',.9);
  rect(c,x-.26,y-.31,.52,.20,'#41627c',z+.01);
  for(let i=0;i<6;i++) line(c,project(x-.22+i*.078,y-.28,z+.015),project(x-.22+i*.078,y-.15,z+.015),'#b8c9d2',.8);
}
function desk(c: Ink,x:number,y:number,wide=1.32):void {
  shadow(c,x,y,wide*.57,.42);
  box(c,x-wide/2,y-.30,.12,.58,.74,['#7b9aa7','#456477','#395367']);
  box(c,x+wide/2-.12,y-.30,.12,.58,.74,['#7b9aa7','#456477','#395367']);
  box(c,x-wide/2,y-.35,wide,.70,.10,[palette.woodLit,palette.wood,palette.woodShade],.73);
  monitor(c,x-.10,y+.03,.84);
  rect(c,x+.24,y-.25,.25,.30,'#f7f1e1',.84);
  line(c,project(x+.28,y-.18,.85),project(x+.43,y-.18,.85),'#8596a0',.75);
}
function plant(c: Ink,x:number,y:number,seed=0):void {
  shadow(c,x,y,.42,.35);
  box(c,x-.24,y-.24,.48,.48,.38,['#f8e7c9','#b78e61','#977652']);
  const pt=project(x,y,.43);
  for(let i=0;i<9;i++){
    const a=i*2.4+seed;const end: XY=[pt[0]+Math.sin(a)*(10+(i%3)*4),pt[1]-10-(i%4)*6];
    line(c,pt,end,'#316e65',1.3);
    ellipse(c,end[0],end[1],5.5,2.6,['#448e70','#6db287','#a0d49b'][i%3],a);
  }
}
function roundTable(c: Ink,x:number,y:number,r=.64):void {
  shadow(c,x,y,r,.54);
  box(c,x-.08,y-.08,.16,.16,.70,['#68899c','#496779','#4b6a7c']);
  const p=project(x,y,.76);
  const tableX=W===PORTRAIT_WIDTH?25:30,tableY=W===PORTRAIT_WIDTH?22:15;
  ellipse(c,p[0],p[1]+3,r*tableX,r*tableY,'#795a40');
  ellipse(c,p[0],p[1],r*tableX,r*tableY,'#e3c08b');
  ellipse(c,p[0]-3,p[1]-2,r*tableX*.76,r*tableY*.60,'#edcd9c');
}
function kiosk(c: Ink,x:number,y:number):void {
  shadow(c,x,y,.45,.45);
  box(c,x-.32,y-.32,.64,.64,.11,['#76909f','#486579','#395267']);
  box(c,x-.27,y-.27,.54,.54,1.24,['#e3ece8','#96acae','#708e98']);
  box(c,x-.29,y-.27,.58,.52,.31,['#36556b','#24495a','#173449'],1.20);
  const p=project(x,y-.275,1.41);
  round(c,p[0]-7,p[1]-5,14,9,2,'#a6e9dc');
  line(c,[p[0]-4,p[1]-1],[p[0]+4,p[1]-1],'#355b77',1.2);
  const ticket=project(x,y-.28,.94);
  round(c,ticket[0]-5,ticket[1]-1,10,3,1,'#214257');
  rect(c,x-.13,y-.45,.26,.16,'#fef6e4',.93);
}
function wallPanel(c:Ink,x:number,y:number,w:number,z:number,h:number,color:string):void {
  poly(c,[project(x,y,z),project(x+w,y,z),project(x+w,y,z+h),project(x,y,z+h)],color,'#4d7087',.8);
}
function drawCounter(c:Ink,i:number):void {
  const x=OFFICE_LAYOUT.counter_stations[i].x;
  const left=x-1.95;
  shadow(c,x,-1.78,1.7,.62);
  box(c,left,-2.15,3.9,.84,.89,['#6b9faf','#1f526e','#19445e']);
  for(let a=0;a<12;a++){
    const xx=left+.10+a*.31;
    line(c,project(xx,-2.16,.12),project(xx,-2.16,.69),'#87bac0',1.3);
  }
  box(c,left-.055,-2.23,4.01,1.0,.11,['#f6e8c8','#b8c1b5','#9bb0ad'],.89);
  monitor(c,x-.62,-1.67,1.02);
  rect(c,x+.15,-2.03,.46,.40,'#fff7e5',1.02);
  line(c,project(x+.22,-1.90,1.03),project(x+.52,-1.90,1.03),'#90a8ac');
  box(c,x+.75,-1.43,.35,.21,.19,['#a7c8bf','#617d88','#4a6878'],1.02);
  // A front-facing inset plaque on each counter.
  const p=project(x,-2.16,.55);
  c.save(); c.translate(...p);  round(c,-25,-9,50,18,3,'#112e43','#a4d8d2'); c.fillStyle=palette.cream;
  c.font='800 10px Manrope, system-ui'; c.textAlign='center'; c.textBaseline='middle'; c.fillText(i===0?'KAUNTER 1':'KAUNTER 2',0,0); c.restore();
}
function drawFloor(c:Ink):void {
  const g=c.createLinearGradient(0,0,W,H);g.addColorStop(0,'#15364e');g.addColorStop(.48,'#244f61');g.addColorStop(1,'#102437');
  c.fillStyle=g;c.fillRect(0,0,W,H);
  // Subtle concentric terrain contour lines keep the game scene focused in the centre.
  for(let i=0;i<6;i++){
    c.beginPath();c.ellipse(W/2,H*.54,W*.40+i*30,H*.33+i*22,0,0,Math.PI*2);c.strokeStyle='#a2c7c409';c.lineWidth=1.4;c.stroke();
  }
  const floor: XY[]=[project(-12,-9),project(12,-9),project(12,9),project(-12,9)];
  c.save();c.translate(0,14);poly(c,floor,'#0b1c2d9e');c.restore();
  box(c,-12.19,-9.14,24.38,18.28,.34,['#7f9b9d','#385968','#294656'],-.36);
  rect(c,-12,-9,24,18,palette.tile);
  // Separate workplace and guest flooring.
  rect(c,-12,-1.55,24,6.7,'#adc0c0');
  for(let x=-12;x<12;x+=1.5)for(let y=-9;y<-1.55;y+=1.50){
    rect(c,x,y,1.5,Math.min(1.5,-1.55-y),((x+y)*2)%3===0?'#e2e9df':'#d8e3dc',0,'#b4c8c4');
  }
  const roomTint=['#dbc4a4','#d1d4b3','#c0ccd1'];
  rect(c,-12,5.15,6,3.85,roomTint[0]);rect(c,-6,5.15,12,3.85,roomTint[1]);rect(c,6,5.15,6,3.85,roomTint[2]);
  for(let x=-12;x<12;x+=.50)line(c,project(x,5.15),project(x,9),'#6a8b8425',.7);
  // A warm runner at the entrance and lane markings.
  rect(c,-1.20,-9,2.40,1.12,'#376780');rect(c,-1.02,-8.84,2.04,.78,'#2d5874',.002,'#a5b7a3');
  label(c,'MASUK',0,-8.44,.004,'#f5e6bc',12);
  rect(c,-.97,-7.75,1.94,4.1,'#bdd5ce');
  for(let i=0;i<5;i++){
    const y=-7.50+i*.78;
    rect(c,-.65,y,.38,.07,'#fdf5d6',.005);
    rect(c,.27,y,.38,.07,'#fdf5d6',.005);
  }
  // Low cutaway walls, wood top and glazing. No ceiling, so customers remain visible.
  box(c,-12,8.85,24,.15,1.25,['#e1e7db','#8caaad','#76939c']);
  box(c,11.85,-9,.15,18,.54,['#d7e3dc','#99b3b1','#789798']);
  box(c,-12,-9,.15,18,.54,['#d0e1d7','#98b2b0','#6e8e91']);
  box(c,-12,-9,10.65,.12,.33,['#bfdbd1','#86aca9','#6d989b']);
  box(c,1.35,-9,10.65,.12,.33,['#bfdbd1','#86aca9','#6d989b']);
  for(let x=-11.8;x<11.2;x+=2.25){
    wallPanel(c,x,8.84,2.10,.36,.64,'#6da6b980');
    wallPanel(c,x,8.83,.07,.36,.72,'#e5eee6');
    line(c,project(x+.13,8.81,.56),project(x+.62,8.81,.91),'#c9eee680',1.2);
  }
  // Rear room partitions stay knee-high.
  box(c,-6.1,5.15,.16,3.7,.55,['#e1ddc6','#9eaa9e','#839b99']);
  box(c,5.94,5.15,.16,3.7,.55,['#e1ddc6','#9eaa9e','#839b99']);
  box(c,-12,4.97,5.12,.14,.58,['#dce6d8','#88a5a3','#77969a']);
  box(c,-6.9,4.97,.9,.14,.58,['#dce6d8','#88a5a3','#77969a']);
  box(c,6,4.97,.60,.14,.58,['#dce6d8','#88a5a3','#77969a']);
  box(c,7.55,4.97,4.45,.14,.58,['#dce6d8','#88a5a3','#77969a']);
  // Staff gate / public divider.
  box(c,-12,-1.62,7.24,.14,.38,['#dbefe5','#82aeae','#618e99']);
  box(c,4.75,-1.62,.5,.14,.38,['#dbefe5','#82aeae','#618e99']);
  box(c,6.2,-1.62,5.8,.14,.38,['#dbefe5','#82aeae','#618e99']);
  // A small framed game identity on the rear building wall.
  const p = project(-.5,8.80,1.39);
  c.save();c.translate(...p);round(c,-83,-13,166,26,5,'#183e55','#f6db9d');
  c.fillStyle='#fbe8b2';c.font='800 13px Manrope, system-ui';c.textAlign='center';c.textBaseline='middle';c.fillText('KHIDMAT BERMAKNA',0,0);c.restore();
  // Workstations, seats, kiosks, consultation tables, archive and pantry detail.
  const props:{ x:number;y:number;draw:()=>void }[]=[];
  for(const d of OFFICE_LAYOUT.desks){
    props.push({x:d.chair_x,y:d.chair_y,draw:()=>seat(c,d.chair_x,d.chair_y,'#48768f')});
    props.push({x:d.x,y:d.y,draw:()=>desk(c,d.x,d.y)});
  }
  for(const s of OFFICE_LAYOUT.waiting_seats) props.push({x:s.x,y:s.y,draw:()=>seat(c,s.x,s.y,'#548baa')});
  for(const s of OFFICE_LAYOUT.consult_seats) props.push({x:s.x,y:s.y,draw:()=>seat(c,s.x,s.y,'#78a798',true)});
  for(const t of OFFICE_LAYOUT.consult_tables) props.push({x:t.x,y:t.y,draw:()=>roundTable(c,t.x,t.y,t.radius)});
  for(const k of OFFICE_LAYOUT.kiosks) props.push({x:k.x,y:k.y,draw:()=>kiosk(c,k.x,k.y)});
  const m=OFFICE_LAYOUT.manager;
  props.push({x:m.desk_center[0],y:m.desk_center[1],draw:()=>desk(c,...m.desk_center,2.3)});
  props.push({x:m.chair[0],y:m.chair[1],draw:()=>seat(c,...m.chair,'#788b95',true)});
  for(const s of m.visitor_chairs)props.push({x:s[0],y:s[1],draw:()=>seat(c,...s,'#78a798',true)});
  props.push({x:-3.1,y:7.15,draw:()=>roundTable(c,-3.1,7.15,.9)});
  for(const s of [[-4.35,7.15],[-2.03,7.15],[-3.1,6.12],[-3.1,8.11]] as XY[])props.push({x:s[0],y:s[1],draw:()=>seat(c,...s,'#c79a67',true)});
  props.push({x:3.8,y:7.75,draw:()=>box(c,3.4,7.30,.8,.7,1.5,['#e5ede3','#b7cdca','#90b0b1'])});
  props.push({x:1.8,y:7.85,draw:()=>{
    box(c,.5,7.45,2.15,.8,.72,['#e3ca9e','#b89970','#856b52']);
    box(c,1.82,7.63,.44,.32,.35,['#deebe5','#8ea7a3','#698a89'],.73);
  }});
  for(const x of OFFICE_LAYOUT.archive.shelf_rows) props.push({x,y:7.2,draw:()=>{
    box(c,x-.22,6.10,.44,2.45,1.05,['#c3d4cd','#66868a','#55757a']);
    for(let i=0;i<5;i++) box(c,x-.255,6.17+.45*i,.035,.30,.64,['#d5e4d9',['#efcf91','#729da3','#9ac4a9'][i%3],'#89a8a7'],.20);
  }});
  for(const [x,y,seed] of [[-10.7,8.15,1],[10.7,-7.7,2],[-10.85,-2.0,3],[10.6,4.15,4],[-5.45,4.25,5],[7.2,2.8,3],[6.8,-7.8,2]])props.push({x,y,draw:()=>plant(c,x,y,seed)});
  // Small wayfinding floor signs.
  label(c,'RUANG MENUNGGU',4.9,-8.1,.005,'#536d79',12);
  label(c,'KONSULTASI',-8.8,-6.05,.005,'#536d79',10);
  label(c,'RUANG STAF',.1,3.9,.005,'#536d79',11);
  for(const r of props.sort((a,b)=>project(a.x,a.y)[1]-project(b.x,b.y)[1]))r.draw();
}
const SKINS=[['#edc39c','#c58466'],['#c88d62','#985a43'],['#bc825d','#8b5641'],['#f4cda9','#c98d70'],['#a96f4e','#794a36']];
const HAIRS=['#172d38','#3a2925','#533a2a','#25262f','#69665a'];
const SHIRTS=['#d99c69','#668b9b','#6ca68b','#bd655c','#787fa7','#dfbd67'];
function personPalette(index:number,staff=false):FacePalette {
  const skin=SKINS[index%SKINS.length];
  return {skin:skin[0],shade:skin[1],hair:HAIRS[index%HAIRS.length],shirt:staff?(index%3===0?'#375c79':index%3===1?'#4b7890':'#537f87'):SHIRTS[index%SHIRTS.length],pants:staff?'#233f55':'#455e68',style:index%6,badge:staff};
}
/** Original illustrated character sprite. Rounded silhouette, variable hair, clothing and skin,
 * outlined details and small gesture frames; rasterised once per variant to avoid per-frame path work. */
function characterSprite(p:FacePalette, posture:'seated'|'standing'|'walk',frame:number,facing:number):HTMLCanvasElement {
  const c=canvas(60,82);const ctx=c.getContext('2d')!;
  const seated=posture==='seated';const stride=posture==='walk'?Math.sin(frame*Math.PI/2)*3:0;
  const bodyY=seated?8:0;
  // Art drawn at double-size then composited as a small sprite.
  ctx.save();ctx.translate(30,bodyY+39);
  const outline='#17313b';
  if(seated){
    round(ctx,-10,10,9,14,4,p.pants,outline);round(ctx,2,10,9,14,4,p.pants,outline);
    round(ctx,-12,20,13,5,2,'#263a46');round(ctx,-1,20,13,5,2,'#263a46');
  }else{
    round(ctx,-10,9+stride,9,22,4,p.pants,outline);round(ctx,1,9-stride,9,22,4,p.pants,outline);
    round(ctx,-13,28+stride,13,6,3,'#273c47');round(ctx,0,28-stride,13,6,3,'#273c47');
    line(ctx,[-10,30+stride],[-5,30+stride],'#acb6ad',.9);line(ctx,[3,30-stride],[9,30-stride],'#acb6ad',.9);
  }
  // Arms under the tailored top, sleeve bands and fingers.
  round(ctx,-17,-11,9,24,4,p.shirt,outline);round(ctx,8,-11,9,24,4,p.shirt,outline);
  round(ctx,-16,4+stride,7,11,3,p.skin,p.shade);round(ctx,9,4-stride,7,11,3,p.skin,p.shade);
  const cloth=ctx.createLinearGradient(-12,-13,12,13);cloth.addColorStop(0,p.shirt);cloth.addColorStop(1,p.badge?'#38546a':p.pants);
  ctx.beginPath();ctx.moveTo(-10,-13);ctx.quadraticCurveTo(0,-17,11,-13);ctx.lineTo(12,9);ctx.quadraticCurveTo(0,13,-12,9);ctx.closePath();ctx.fillStyle=cloth;ctx.fill();ctx.strokeStyle=outline;ctx.lineWidth=1;ctx.stroke();
  // Collar, placket and badge.
  poly(ctx,[[-5,-13],[0,-6],[-10,-9]],'#f5e9d8');poly(ctx,[[5,-13],[0,-6],[10,-9]],'#f5e9d8');
  line(ctx,[0,-6],[0,9],'#29424b81',.7);
  if(p.badge){
    line(ctx,[-5,-13],[0,0],'#d8cf9a',1.4);line(ctx,[5,-13],[0,0],'#d8cf9a',1.4);
    round(ctx,-3,0,6,8,1,'#e2ebe2','#365769');round(ctx,-1.5,2,3,2,1,'#537e91');
  } else if(p.style%2===0){round(ctx,4,-1,5,5,1,'#f8e4b851');}
  ellipse(ctx,0,-12,5,6,p.shade);
  // Hair forms the silhouette, not identical block heads. Styles: crop, bob, tied,
  // side part, swept fringe, and close-cropped grey/brown.
  if(p.style===1||p.style===4)ellipse(ctx,0,-24,15.6,20,p.hair);
  if(p.style===2){ellipse(ctx,11,-31,7,7,p.hair);ellipse(ctx,0,-26,14.7,16.5,p.hair);}
  else ellipse(ctx,0,-26,14.8,16,p.hair);
  ellipse(ctx,-13.1,-23,3.2,4.8,p.shade);ellipse(ctx,13.1,-23,3.2,4.8,p.shade);
  const face=ctx.createLinearGradient(-11,-38,11,-14);face.addColorStop(0,p.skin);face.addColorStop(.76,p.skin);face.addColorStop(1,p.shade);
  ctx.beginPath();ctx.ellipse(0,-25.5,12.4,15,0,0,Math.PI*2);ctx.fillStyle=face;ctx.fill();
  ctx.beginPath();ctx.moveTo(-13,-27);ctx.quadraticCurveTo(-14,-42,-2,-41);ctx.quadraticCurveTo(14,-43,14,-27);
  if(p.style===3||p.style===4){ctx.quadraticCurveTo(4,-35,3,-29);ctx.quadraticCurveTo(-3,-34,-10,-29);}
  else if(p.style===1){ctx.quadraticCurveTo(5,-34,-2,-31);ctx.quadraticCurveTo(-11,-33,-13,-25);}
  else{ctx.quadraticCurveTo(6,-34,-2,-33);ctx.quadraticCurveTo(-9,-34,-13,-27);}
  ctx.fillStyle=p.hair;ctx.fill();
  ctx.beginPath();ctx.moveTo(-9,-37);ctx.quadraticCurveTo(-3,-41,5,-37);ctx.strokeStyle='#ffffff26';ctx.lineWidth=1.5;ctx.stroke();
  // Expressive eyes, brow, cheek and a warm smile.
  const look=clamp(facing,-1,1)*1.5;
  ellipse(ctx,-4.6+look,-25.7,2.3,1.5,'#fffaf1');ellipse(ctx,4.8+look,-25.7,2.3,1.5,'#fffaf1');
  ellipse(ctx,-4.2+look,-25.4,1.25,1.6,'#21363c');ellipse(ctx,5.1+look,-25.4,1.25,1.6,'#21363c');
  line(ctx,[-7+look,-29],[-3+look,-29.6],p.hair,1.1);line(ctx,[3+look,-29.6],[7+look,-29],p.hair,1.1);
  ellipse(ctx,.9+look,-21.5,1.4,1.6,p.shade);ellipse(ctx,-7,-20,2.5,1.2,'#fdab9a88');ellipse(ctx,7,-20,2.5,1.2,'#fdab9a88');
  ctx.beginPath();ctx.moveTo(-3,-16.7);ctx.quadraticCurveTo(0,-14,3,-16.7);ctx.strokeStyle='#854c48';ctx.lineWidth=1.1;ctx.stroke();
  if(p.style===5){
    ctx.strokeStyle='#374b55';ctx.lineWidth=1.1;ctx.strokeRect(-9,-28,7,5);ctx.strokeRect(2,-28,7,5);line(ctx,[-2,-26],[2,-26],'#374b55',.8);
  }
  ctx.restore();return c;
}
function goal(ticket:TicketSnapshot):XY {
  const loc=ticket.location;
  switch(loc.kind){
    case 'counter':return COUNTER_STATION_BY_ID.get(loc.counterId)?.customer_position??[0,-2.72];
    case 'seat':{const s=WAITING_SEAT_BY_ID.get(loc.seatId);return s?[s.x,s.y]:[0,-5.8];}
    case 'queue':return [0,-4.04-loc.index*1.02];
    case 'overflow':return [1.35 + loc.index*.72,-7.86];
    case 'entry':return [-9.94,-7.85+((ticket.sequence%2)*1.30)];
    case 'exit':return [0,-9.2];
  }
}
function walkPath(from:XY,to:XY):XY[] {
  // Use public central aisles, never cut diagonally through waiting benches.
  const route:XY[]=[];
  if(dist(from,to)<.85)return [to];
  if(Math.abs(from[0])>1.1 && Math.abs(to[0]-from[0])>1.45){
    const laneY=from[1]>-3.4 ? -3.4 : from[1]>-5.7 ? -5.55 : -7.5;
    if(Math.abs(from[1]-laneY)>.30)route.push([from[0],laneY]);route.push([0,laneY]);
  }
  if(Math.abs(to[0])>1.1 && Math.abs(from[0]-to[0])>1.45){
    const laneY=to[1]>-3.5?-3.45:to[1]>-5.7?-5.55:-7.48;
    route.push([0,laneY],[to[0],laneY]);
  }
  route.push(to);return route.filter((p,i)=>i===0?dist(from,p)>.08:dist(p,route[i-1])>.08);
}

/** Canvas-based 2.5-D visual adapter. Scene and sprite art are cached raster layers, simulation
 * remains the sole source of truth. Animates on demand only (24 Hz during walking), no WebGL. */
export class LiteWorld {
  readonly element:HTMLCanvasElement;
  private readonly surface:Ink|null;
  private readonly staticScene:HTMLCanvasElement;
  private readonly counterArt:HTMLCanvasElement;
  private readonly cache=new Map<string,HTMLCanvasElement>();
  private readonly actors=new Map<string,Actor>();
  private readonly hitLayer:HTMLElement;
  private readonly guestButtons=new Map<string,HTMLButtonElement>();
  private readonly counterButtons=new Map<string,HTMLButtonElement>();
  private readonly actions:LiteWorldActions;
  private snapshot:QueueSnapshot|null=null;
  private tickHandle=0;
  private lastPaint=0;
  private visualTime=0;
  private lastTime=0;
  private frame=0;
  private reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  private portraitMedia=window.matchMedia('(max-width: 880px) and (orientation: portrait)');
  constructor(host:HTMLElement, actions:LiteWorldActions={}){
    this.actions=actions;
    configureProjection(this.portraitMedia.matches);
    host.dataset.camera=this.portraitMedia.matches?'portrait':'wide';
    this.element=canvas(W,H);
    this.element.className='lb-world';this.element.setAttribute('aria-hidden','true');
    this.element.dataset.actors='0';this.element.dataset.moving='0';this.element.dataset.frame='0';
    this.surface=this.element.getContext('2d',{alpha:false});
    this.staticScene=canvas(W,H);this.counterArt=canvas(W,H);
    const base=this.staticScene.getContext('2d',{alpha:false});if(base)drawFloor(base);
    const deskArt=this.counterArt.getContext('2d');if(deskArt){drawCounter(deskArt,0);drawCounter(deskArt,1);}
    this.hitLayer=document.createElement('div');this.hitLayer.className='lb-world-targets';
    host.append(this.element,this.hitLayer);
    if(!this.surface){ this.element.hidden=true;host.dataset.canvasFallback='true';return; }
    // Resize the actual render surface, not just a miniature desktop image.
    // The same camera is used by the static art, actors and hit targets.
    const resizeCamera = () => {
      const portrait = this.portraitMedia.matches;
      const immersive = document.body.dataset.tab === 'shift' &&
        document.body.dataset.mobileDetails !== '1' &&
        window.matchMedia('(max-width:880px) and (orientation:portrait), (max-width:1024px) and (max-height:500px) and (orientation:landscape)').matches;
      const rect = host.getBoundingClientRect();
      const ratio = rect.width / Math.max(1, rect.height);
      if (rect.width < 1 || rect.height < 1) return;
      const nextW = immersive ? (portrait ? PORTRAIT_WIDTH : Math.round(600 * ratio)) : (portrait ? PORTRAIT_WIDTH : 1000);
      const nextH = immersive ? (portrait ? Math.round(PORTRAIT_WIDTH / ratio) : 600) : (portrait ? PORTRAIT_HEIGHT : 600);
      const key = [nextW,nextH,portrait,immersive].join(':');
      if (host.dataset.projectionKey === key) return;
      host.dataset.projectionKey = key;
      host.dataset.camera = portrait ? 'portrait' : 'wide';
      W = nextW; H = nextH;
      project = immersive ? immersiveProjection(W,H,portrait) : (portrait ? projectPortrait : projectFrontal);
      for (const layer of [this.element,this.staticScene,this.counterArt]) { layer.width=W;layer.height=H; }
      const bg=this.staticScene.getContext('2d',{alpha:false});if(bg)drawFloor(bg);
      const desks=this.counterArt.getContext('2d');if(desks){drawCounter(desks,0);drawCounter(desks,1);}
      if(this.snapshot){this.ensureTargets();this.paint(performance.now());}
    };
    this.portraitMedia.addEventListener('change', resizeCamera);
    new ResizeObserver(resizeCamera).observe(host);
    resizeCamera();
    this.element.addEventListener('click',ev=>{
      const box=this.element.getBoundingClientRect();
      const point:XY=[(ev.clientX-box.left)/box.width*W,(ev.clientY-box.top)/box.height*H];
      const nearest=[...this.actors.values()].filter(a=>a.ticket.state==='waiting').map(a=>({a,d:dist(point,project(...a.pos,0.9))})).sort((a,b)=>a.d-b.d)[0];
      if(nearest&&nearest.d<40){this.actions.onGuest?.(nearest.a.id);return;}
      const counter=OFFICE_LAYOUT.counter_stations.map(s=>({s,d:dist(point,project(s.x,-1.65,1))})).sort((a,b)=>a.d-b.d)[0];
      if(counter&&counter.d<67)this.actions.onCounter?.(counter.s.id);
    });
  }
  render(snapshot:QueueSnapshot):void{
    if(!this.surface)return;
    const reset=this.snapshot!==null&&(snapshot.time<this.snapshot.time||snapshot.scenarioId!==this.snapshot.scenarioId);
    if(reset)this.actors.clear();
    const first=!this.snapshot||reset;
    this.snapshot=snapshot;
    const ids=new Set<string>();
    for(const ticket of snapshot.tickets){
      ids.add(ticket.id);const next=goal(ticket);let actor=this.actors.get(ticket.id);
      if(!actor){
        const start:XY=first||this.reduced.matches||ticket.seeded?next:[0,-8.94];
        const route=walkPath(start,next);
        actor={id:ticket.id,pos:[...start],target:[...next],path:route,ticket,facing:0,step:0};
        this.actors.set(ticket.id,actor);
      }else{
        if(dist(actor.target,next)>.08||reset){actor.path=walkPath(actor.pos,next);actor.target=[...next];}
        actor.ticket=ticket;
      }
      if(this.reduced.matches){actor.pos=[...next];actor.path=[];}
    }
    for(const id of this.actors.keys())if(!ids.has(id))this.actors.delete(id);
    this.ensureTargets();
    this.paint(performance.now());
    if(!this.reduced.matches&&this.hasMotion())this.schedule();
  }
  private hasMotion():boolean{return [...this.actors.values()].some(a=>a.path.length>0);}
  private schedule():void{
    if(this.tickHandle||document.hidden)return;
    this.tickHandle=window.requestAnimationFrame(now=>{
      this.tickHandle=0;
      if(now-this.lastPaint>=MIN_FRAME-.5)this.paint(now);
      if(this.hasMotion()&&!document.hidden)this.schedule();
    });
  }
  private paint(now:number):void{
    const ctx=this.surface;if(!ctx||!this.snapshot)return;
    const dt=this.lastTime>0?Math.min(.1,(now-this.lastTime)/1000):.025;
    this.lastTime=now;this.lastPaint=now;this.visualTime+=dt;
    let moving=0;
    for(const a of this.actors.values()){
      if(a.path.length===0)continue;
      moving++;
      let travel=(a.ticket.state==='called'?7.1:4.8)*dt;
      while(travel>0&&a.path.length){
        const p=a.path[0],d=dist(a.pos,p);
        if(d<=travel+.001){a.pos=[...p];travel-=d;a.path.shift();}
        else{a.facing=Math.sign(p[0]-a.pos[0]);a.pos[0]+=(p[0]-a.pos[0])*travel/d;a.pos[1]+=(p[1]-a.pos[1])*travel/d;travel=0;}
      }
      a.step=(a.step+dt*7)%4;
    }
    ctx.drawImage(this.staticScene,0,0);
    // Draw all roster members once. Counter staff are then naturally occluded by the desk layer.
    const counterIds=new Set(this.snapshot.counters.map(c=>c.staffId));
    const staff=STAFF_ROSTER.map((s,index)=>{
      const counter=this.snapshot!.counters.find(c=>c.staffId===s.id);
      const d=DESK_BY_STAFF_ID.get(s.id);const p=counter?COUNTER_STATION_BY_ID.get(counter.id)?.seat:s.assignment.kind==='manager'?OFFICE_LAYOUT.manager.chair:d?[d.chair_x,d.chair_y] as XY:undefined;
      return {s,index,p,counter};
    }).filter(v=>!!v.p).sort((a,b)=>project(...a.p!)[1]-project(...b.p!)[1]);
    for(const item of staff){
      const p=item.p!;const isCounter=counterIds.has(item.s.id);
      this.drawPerson(ctx,item.index,p,true,'seated',0,isCounter?1:0,isCounter?1.12:.82,isCounter ? .30 : .10);
    }
    ctx.drawImage(this.counterArt,0,0);
    const guests=[...this.actors.values()].sort((a,b)=>project(...a.pos)[1]-project(...b.pos)[1]);
    for(const a of guests){
      const seated=a.ticket.location.kind==='seat'&&a.path.length===0;
      const p=project(...a.pos);
      const mood=a.ticket.mood==='angry'?'#e26d68':a.ticket.mood==='restless'?'#e2b05f':'#7fc29b';
      if(a.ticket.state==='waiting'){
        ctx.beginPath();ctx.ellipse(p[0],p[1]+1,13,6,0,0,Math.PI*2);ctx.strokeStyle=mood;ctx.lineWidth=1.7;ctx.stroke();
      }
      this.drawPerson(ctx,a.ticket.sequence,a.pos,false,a.path.length?'walk':seated?'seated':'standing',Math.floor(a.step),a.facing,1.10,seated ? .45 : 0);
      if(a.ticket.state==='waiting'){
        const pos=project(...a.pos,seated?1.8:2.0);
        round(ctx,pos[0]-10,pos[1]-1,20,4,2,'#143e50');
        round(ctx,pos[0]-9,pos[1],18*(clamp(a.ticket.patience,0,100)/100),2,1,mood);
      }
    }
    this.positionTargets();
    this.element.dataset.actors=String(this.actors.size+staff.length);
    this.element.dataset.customers=String(this.actors.size);
    this.element.dataset.moving=String(moving);
    this.element.dataset.frame=String(++this.frame);
  }
  private drawPerson(ctx:Ink,index:number,p:XY,staff:boolean,posture:'seated'|'standing'|'walk',frame:number,facing:number,scale:number,lift:number):void{
    const point=project(...p);ellipse(ctx,point[0]+2,point[1]+3,10*scale,4*scale,'#102f4051');
    const key=`${staff?'s':'g'}:${index%30}:${posture}:${frame}:${facing}`;
    let sprite=this.cache.get(key);
    if(!sprite){
      sprite=characterSprite(personPalette(index,staff),posture,frame,facing);
      // Bound sprite cache (at most a few hundred tiny canvases).
      if(this.cache.size>=180)this.cache.delete(this.cache.keys().next().value!);
      this.cache.set(key,sprite);
    }
    const w=42*scale*(W===PORTRAIT_WIDTH&&staff ? .87 : 1),h=57.4*scale;const bob=posture==='walk'?Math.abs(Math.sin(frame*Math.PI/2))*1.6:0;
    ctx.drawImage(sprite,point[0]-w/2,point[1]-h+1-lift*24-bob,w,h);
  }
  private ensureTargets():void{
    if(!this.snapshot)return;
    const tickets=new Set<string>();
    for(const a of this.actors.values()){
      if(a.ticket.state!=='waiting'||!this.actions.onGuest)continue;tickets.add(a.id);
      let b=this.guestButtons.get(a.id);
      if(!b){
        b=document.createElement('button');b.type='button';b.className='lb-world-target lb-world-guest';b.dataset.ticketId=a.id;
        b.addEventListener('click',()=>this.actions.onGuest?.(a.id));this.guestButtons.set(a.id,b);this.hitLayer.append(b);
      }
      b.textContent=`${a.ticket.priorityNeed?'♥ ':''}${a.ticket.number}`;
      b.setAttribute('aria-label',`Pilih pelanggan ${a.ticket.number}, ${a.ticket.categoryLabel}, kesabaran ${Math.round(a.ticket.patience)} peratus`);
      b.dataset.mood=a.ticket.mood;
      b.dataset.priority=String(a.ticket.priorityRank>0);
    }
    for(const [id,b] of this.guestButtons) if(!tickets.has(id)){b.remove();this.guestButtons.delete(id);}
    for(const [i,c] of this.snapshot.counters.entries()){
      let b=this.counterButtons.get(c.id);
      if(!b){
        b=document.createElement('button');b.type='button';b.className='lb-world-target lb-world-counter';b.dataset.counterId=c.id;
        b.addEventListener('click',()=>this.actions.onCounter?.(c.id));this.counterButtons.set(c.id,b);this.hitLayer.append(b);
      }
      this.updateCounterTarget(b,c,i);
    }
  }
  private updateCounterTarget(b:HTMLButtonElement,c:CounterSnapshot,index:number):void{
    b.textContent=`K${index+1} · ${c.ticketNumber??'Sedia'}`;b.dataset.phase=c.phase;
    b.setAttribute('aria-label',`Pilih Kaunter ${index+1}, ${c.role==='officer'?'pegawai':'kerani'}, ${c.ticketNumber??'sedia'}`);
    b.disabled=!this.actions.onCounter;
    const st=COUNTER_STATION_BY_ID.get(c.id);if(st){const p=project(st.x,-2.10,2.14);this.place(b,p);}
  }
  private positionTargets():void{
    for(const [id,b] of this.guestButtons){
      const a=this.actors.get(id);if(!a)continue;
      const lift=a.ticket.location.kind==='seat' && !a.path.length ? .25 : 0;
      const pos=project(...a.pos,1.98+lift);
      this.place(b,[pos[0],pos[1]-7]);
    }
  }
  private place(b:HTMLElement,p:XY):void{
    b.style.left=`${(clamp(p[0],30,W-30)/W*100).toFixed(3)}%`;
    b.style.top=`${(clamp(p[1],24,H-28)/H*100).toFixed(3)}%`;
  }
}
