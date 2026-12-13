// The ruins. Coordinates are in tiles everywhere except at the paint boundary.
// Cache only static masonry: hazards, actors and all telegraphs are drawn live.
const TAU = Math.PI * 2, W = 48, H = 42, X = 64, Y = 143, Z = 11;
const MINT = '#66f4c0', GOLD = '#ffcb71', RED = '#ff596a';
const party = [MINT, '#ffae60', '#9baeff', '#ff8da6'];
const elements = {acid:'#acfc51', storm:'#cc96ff', fire:'#ff883d', frost:'#88e5ff'};
const dirs = {E:0, S:Math.PI/2, W:Math.PI, N:-Math.PI/2};
const sin = Math.sin, cos = Math.cos, round = Math.round;
const sat = n => Math.max(0, Math.min(n, 1));
const cell = (g,x,y) => x>=0 && x<24 && y>=0 && y<12 ? g.tiles[Math.floor(x)+Math.floor(y)*24] : null;
const elevation = (g,x,y) => {
  const v = cell(g,x,y);
  if (!v) return 0;
  const h = v.h;
  if (!v.ramp) return h;
  const a = dirs[v.ramp];
  return h + .5 + (x%1-.5)*cos(a) + (y%1-.5)*sin(a);
};
const pixel = (x,y,z=0) => [X + W*x, Y + H*y - Z*z];
const ground = (g,x,y) => pixel(x,y,elevation(g,x,y));
export function screen(g,p) {
  return pixel(p.x,p.y,(p.z ?? elevation(g,p.x,p.y)) + 1.35*(p.lift || 0));
}
function noise(n) {
  let k = Math.imul(n ^ (n>>>16),0x45d9f3b);
  k = Math.imul(k ^ (k>>>16),0x45d9f3b);
  return ((k ^ (k>>>16))>>>0)/4294967296;
}
function box(c,x,y,w,h,color) {
  c.fillStyle=color; c.fillRect(round(x),round(y),round(w),round(h));
}
function line(c,x,y,u,v,color,w=1) {
  c.strokeStyle=color; c.lineWidth=w;
  c.beginPath(); c.moveTo(x,y); c.lineTo(u,v); c.stroke();
}
function poly(c,points,color,edge,width=1) {
  c.beginPath();
  for (let i=0;i<points.length;i+=2) c.lineTo(points[i],points[i+1]);
  c.closePath();
  if (color) { c.fillStyle=color; c.fill(); }
  if (edge) { c.strokeStyle=edge; c.lineWidth=width; c.stroke(); }
}
function oval(c,x,y,w,h,color,edge,width=1) {
  c.beginPath(); c.ellipse(x,y,Math.max(.1,w),Math.max(.1,h),0,0,TAU);
  if (color) { c.fillStyle=color; c.fill(); }
  if (edge) { c.strokeStyle=edge; c.lineWidth=width; c.stroke(); }
}
function glow(c,x,y,r,color,opacity) {
  const a=c.globalAlpha;
  const grd=c.createRadialGradient(x,y,0,x,y,r);
  grd.addColorStop(0,color); grd.addColorStop(1,'transparent');
  c.globalAlpha=a*opacity;
  c.fillStyle=grd; c.fillRect(x-r,y-r,r*2,r*2);
  c.globalAlpha=a;
}
function label(c,x,y,text,color,size=14) {
  c.textAlign='center'; c.textBaseline='middle'; c.lineJoin='round';
  c.font='bold '+size+'px "Consolas",monospace';
  c.lineWidth=4; c.strokeStyle='#080e19'; c.fillStyle=color;
  c.strokeText(text,round(x),round(y)); c.fillText(text,round(x),round(y));
}
function stamp(c,img,x,y,w,h=w,frame=0,angle=0) {
  if (!img?.width) return;
  if (frame<0) { c.drawImage(img,round(x-w/2),round(y-h/2),round(w),round(h)); return; }
  const s=img.width/4;
  const dir=img.height<s*2 ? 0 : img.height<s*6
    ? Math.abs(sin(angle))>=Math.SQRT1_2 ? sin(angle)>0 ? 0:3 : cos(angle)>0 ? 2:1
    : (round((angle-Math.PI/2)*4/Math.PI)+8)%8;
  c.drawImage(img,s*(Math.floor(frame)%4),s*dir,s,s,round(x-w/2),round(y-h/2),round(w),round(h));
}
function leaf(c,x,y,s,q) {
  const v=x+s*5,h=round(q*3);
  poly(c,[x,y,v,y-1,v+s*3,y+2,v+s*4,y+6+h,v-s*2,y+5,x,y+2],
    '#155046','#10192c',1.6);
  poly(c,[x,y,v,y-1,v+s*3,y+2,v+s*3,y+4+h,v-s,y+1],
    q<.52?'#37846a':'#419979');
  box(c,s>0?x+2:x-5,y,3,1,q<.52?'#6ba473':'#8ac786');
}
function moss(c,x,y,seed,len=8) {
  for(let i=0;i<len;i+=3) {
    const q=noise(seed+711*i),v=y+round(3*q);
    leaf(c,x+2*i+3,v,q>.5?1:-1,q);
  }
}
function vine(c,x,y,seed,len) {
  for(let i=0;i<len;i++){
    const q=noise(seed+i),s=q>.46?1:-1;
    box(c,x,y+i*3,3,5,'#142d36');
    box(c,x+1,y+i*3,1,4,'#427b54');
    if(i%3===1) leaf(c,x,y+3*i,i%6===1?-1:1,q);
    x+=s;
  }
}
function stone(c,x,y,w,h,k) {
  const r=x+w-1,b=y+h-1;
  poly(c,[x+3,y,r-3,y,r,y+3,r,b-2,r-2,b,x+2,b,x,b-2,x,y+3],
    ['#222f4a','#1c2841','#243653','#213049'][k%4],'#0c1022',2);
  box(c,x+3,y+1,w-7,2,'#405676');
  box(c,x+1,y+3,2,h-6,'#314766');
  box(c,x+3,b-3,w-6,3,'#141d35');
  box(c,r-3,y+3,3,h-6,'#19253e');
  if (k%4===1) {
    box(c,x+w-12,y,6,3,'#0d1724');
    box(c,x+w-10,y+3,2,2,'#0d1724');
  }
}
function masonry(c,g) {
  box(c,0,0,1280,720,'#080f1d');
  const seed=g.seed|0;
  for(let j=0;j<23;j++) {
    for(let i=0;i<24;i++) {
      if(i>1&&i<22&&j>4&&j<20)continue;
      stone(c,i*56-(j%2)*28,j*32,56,32,i+j+(noise(seed+i*31+j)*7|0));
    }
  }
  // Recessed archways across the top and bottom edges.
  for (let k=0;k<12;k++) {
    const x=X+k*96;
    for (const y of [62,648]) {
      box(c,x+5,y,85,76,'#0b1724');
      box(c,x+10,y+20,76,51,'#070f1b');
      box(c,x+18,y+9,60,18,'#070f1b');
      for(let i=0;i<5;i++) box(c,x+19+i*14,y+11,4,60,'#111f2c');
      stone(c,x+5,y+48,85,13,2);
      stone(c,x+5,y+61,85,18,1);
      stone(c,x-8,y-8,16,83,k);
      stone(c,x-12,y+34,24,14,k);
      stone(c,x-15,y+56,30,25,k);
      if (k%3!==2) {
        moss(c,x-10,y+43,k+seed,12);
        vine(c,x-8,y+46,k+seed,7);
      }
    }
  }
  for (const x of [7,1222]) {
    for(let i=0;i<12;i++){
      const y=Y+i*H;
      stone(c,x,y,51,H,1+i);
      stone(c,x+6,y+4,39,H-10,i);
      box(c,x+12,y+10,27,H-22,'#101e2c');
      if(i%3===1) moss(c,x+5,y+34,i+seed,17);
      if(i%4===3) vine(c,x+noise(i*seed)*26+8,y,i+seed,21);
    }
  }
  // The dark recessed plinth makes the room read as a floating stone slab.
  box(c,60,Y-4,1160,520,'#060f19');
  for(let i=0;i<24;i++) stone(c,X+i*W,Y+H*12,W,11,i);
  for(const [x,y] of [[0,0],[0,720],[1280,0],[1280,720]]) glow(c,x,y,390,'#020511',.85);
}
function floor(c,g,art,i,j,v) {
  const x=X+i*W,y=Y+j*H-Z*v.h,k=g.seed+i+24*j;
  const left=cell(g,i-1,j),top=cell(g,i,j-1),bottom=cell(g,i,j+1),right=cell(g,i+1,j);
  const h=v.h;
  if (h>(bottom?.h??0)) {
    const d=(h-(bottom?.h??0))*Z;
    stone(c,x,y+H,W,d,i+j);
    box(c,x+1,y+H,W-2,3,'#3c5360');
    box(c,x+5,y+H+3,W-10,2,'#1e3545');
  }
  const f=h ? art.tile_raised:art.tile_floor;
  box(c,x,y,W,H,['#192845','#364b73','#507399'][h]);
  if(f?.width) {
    c.save(); c.translate(x+W/2,y+H/2); c.scale((noise(k*335)<.5?-1:1),1);
    if(noise(k*613)>.5) { c.scale(W/H,H/W); c.rotate(Math.PI/2); }
    c.globalAlpha=(h===0 ? .38 : .26)+noise(k*129)*.12;
    c.drawImage(f,-W/2,-H/2,W,H); c.restore();
  }
  box(c,x,y,W,1,'#0b182477');box(c,x+W-1,y,1,H,'#0414214d');
  box(c,x+1,y+1,W-2,1,'#86caed1a');
  if (noise(k*422)>.57) {
    const u=x+5+noise(k+4)*29,w=y+5+noise(k+19)*24;
    box(c,u,w,3,2,'#0e1f2b66');box(c,u+5,w-2,2,2,'#8aaca532');
  }
  // Old fractures and small verdigris chips break up the repeated pavers.
  if (noise(k*418)>.895) {
    let u=x+9+noise(k*202)*26;
    const len=3+noise(k*667)*5|0;
    for(let n=0;n<len;n++){
      const d=noise(k*614+n)>.5?2:-2;
      box(c,u,y+2*n,4,2,'#0a1a2973');
      box(c,u,y+2*n+2,2,1,'#afbba834');
      u+=d;
    }
  }
  if((top?.h??0)<h) box(c,x,y,W,2,'#a9cecc95');
  if((left?.h??0)<h) box(c,x,y,2,H,'#a9cecc95');
  if((right?.h??0)<h) box(c,x+W-2,y,2,H,'#88b6bfc0');
  if((bottom?.h??0)<h) box(c,x,y+H-3,W,3,'#75969e');
  if(top?.wall || (top?.h??-1)>h) {
    box(c,x,y,W,8,'#040c1c42');box(c,x,y,W,4,'#030b1b35');
  }
  if(left?.wall || (left?.h??-1)>h) box(c,x,y,6,H,'#040c1c42');
  if(!j||j===11||!i||i===23||left?.wall||top?.wall||noise(k*400)>.967) {
    if (noise(k*719)<.55) moss(c,x+noise(k*42)*24,y+(j===11?H-10:0),k,6+Math.floor(noise(k*27)*6));
  }
}
function ramp(c,i,j,v) {
  // Project each step independently, so the high lip meets the upper platform.
  const a=dirs[v.ramp], dx=round(cos(a)), dy=round(sin(a));
  const [x,y]=pixel(i+.5,j+.5,v.h);
  const pos=(f,n)=>[x+W*(dx*(f-.5)-dy*n),y+H*(dy*(f-.5)+dx*n)-Z*f];
  poly(c,[...pos(0,-.5), ...pos(1,-.5), ...pos(1,.5), ...pos(0,.5)],'#4b4862','#100f23',2);
  for(let k=0;k<6;k++) {
    const r=k/6;
    line(c,...pos(r,-.46),...pos(r,.46),'#8285a4',3);
    line(c,...pos(r+.045,-.46),...pos(r+.045,.46),'#23243c',2);
  }
  for(const s of [-.44,.44]) {
    line(c,...pos(0,s),...pos(1,s),'#21172d',6);
    line(c,...pos(0,s),...pos(1,s),'#b77141',3);
    line(c,...pos(0,s*.96),...pos(1,s*.96),'#ffcb7b');
    for(const f of [.08,.92]){
      const [u,v]=pos(f,s);
      oval(c,u,v,2.7,2.7,'#d7994f','#382339',1.5);
      box(c,u-1,v-1,2,1,'#ffe5a8');
    }
  }
  for(const f of [.34,.6]) {
    for(const color of ['#251831','#ffdf8f'])
      for(const s of [-.17,.17]) line(c,...pos(f,s),...pos(f+.15,0),color,color==='#251831'?6:3);
  }
}
function pillar(c,g,art,i,j,v) {
  const [x,y]=pixel(i+.5,j+.5,v.h);
  const k=(g.seed|0)+i*31+j;
  oval(c,x+3,y+12,27,15,'#020a1677');
  c.drawImage(art.tile_pillar,x-32,y-39);
  glow(c,x,y-19,16,'#40dabc',.16);
  if(noise(k)>.28){
    const s=noise(k*67)>.5?-1:1;
    moss(c,x+15*s-5,y-35,k,6);
    vine(c,x+19*s,y-31,k,5+Math.floor(noise(k*32)*5));
  }
}
// Old copper inlay. The four-point spark from the title is repeated here as
// an orientation landmark. Incise it under the dirt and dynamic hazards.
function inlay(c,g) {
  const entry=g.dungeon===1&&g.room===1;
  const tint=entry?'#dcb975':g.boss?'#d67262':'#65c8b9';
  c.save();
  c.translate(640,395);c.scale(1,.76);
  c.globalAlpha=entry?.31:.16;
  const lineColor='#091723';
  for(const s of [-1,1]) {
    for(const y of [-6,6]) {
      line(c,s*78,y,s*365,y,lineColor,4);
      line(c,s*78,y-1,s*365,y,tint,1);
    }
    for(let x=182;x<=376;x+=95) {
      poly(c,[s*(x-12),0,s*x,-12,s*(x+12),0,s*x,12],lineColor,tint);
      poly(c,[s*(x-5),0,s*x,-5,s*(x+5),0,s*x,5],tint);
    }
  }
  for (const r of [74,69,54]) oval(c,0,0,r,r,r===74?lineColor:null,tint,2);
  c.save();c.rotate(Math.PI/4);
  c.lineWidth=1.5;c.strokeStyle=tint;c.strokeRect(-43,-43,86,86);
  c.restore();
  for(let k=0;k<24;k++) {
    const major=k%6===0;
    box(c,major?-2:-1,major?55:62,major?4:2,major?13:5,tint);
    if (major) poly(c,[-6,74,0,84,6,74,0,68],tint);
    c.rotate(TAU/24);
  }
  poly(c,[0,-49,10,-12,38,0,10,12,0,49,-10,12,-38,0,-10,-12],tint);
  poly(c,[0,-20,7,0,0,20,-7,0],lineColor);
  c.restore();
  for(let i=0;i<24;i++) for(const j of [0,11]) {
    const v=cell(g,i,j);
    if(v.ramp||v.wall)continue;
    const x=X+i*W, y=Y+j*H-v.h*Z+(j?H-6:0);
    box(c,x,y,W,6,'#0a19278a');
    box(c,x,y+(j?0:5),W,1,'#a7ddd654');
    box(c,x+5,y+2,W-10,1,'#7d98878a');
  }
}
let landscape;
function scenery(c,g,art) {
  // Use a layout hash, not object identity. Joining a host replaces snapshots.
  let key=(g.seed|0);
  for (const v of g.tiles) key=Math.imul(key,31) + v.h + (v.wall?3:0) + (v.ramp?v.ramp.charCodeAt(0):0) | 0;
  key=key+'-'+g.dungeon+'-'+g.room+'-'+(art.tile_floor?.width||0);
  if (!landscape || landscape.key!==key || landscape.floor!==art.tile_floor || landscape.pillar!==art.tile_pillar || landscape.high!==art.tile_raised) {
    const canvas=document.createElement('canvas');canvas.width=1280;canvas.height=720;
    const d=canvas.getContext('2d');d.imageSmoothingEnabled=false;
    masonry(d,g);
    const each=f=>g.tiles.forEach((v,k)=>f(k%24,k/24|0,v));
    each((i,j,v)=>floor(d,g,art,i,j,v));
    inlay(d,g);
    each((i,j,v)=>{if (v.ramp) ramp(d,i,j,v);});
    each((i,j,v)=>{if (v.wall) pillar(d,g,art,i,j,v);});
    for(const [x,y] of [[X,Y],[X,Y+12*H],[X+24*W,Y],[X+24*W,Y+12*H]]) glow(d,x,y,260,'#051427',.48);
    for(let i=0;i<4;i++) {
      const u=(g.seed|0)+g.room*53+i*243;
      glow(d,125+noise(u)*1060,Y+noise(u*13)*500,265,g.boss?'#b04150':'#2099c5',.095);
    }
    // Oblique pools of skylight; clipped to the stone inside the walls.
    d.save(); d.beginPath(); d.rect(X,Y,24*W,H*12); d.clip();
    for(const x of [357,936]){
      const gradient=d.createLinearGradient(x,Y,x-140,Y+411);
      gradient.addColorStop(0,g.boss?'#ffc4821a':'#a7f4f616');
      gradient.addColorStop(1,'#9ef9ff00');
      for(const [offset,width] of [[0,112],[127,15],[151,43]]) {
        const u=x+offset;
        poly(d,[u,Y,u+width,Y,u+width-156,Y+420,u-197,Y+420],gradient);
      }
    }
    d.restore();
    const fade=d.createLinearGradient(0,0,0,720);
    fade.addColorStop(0,'#040916');fade.addColorStop(.16,'#04091622');
    fade.addColorStop(.29,'#04091600');fade.addColorStop(.82,'#04091600');fade.addColorStop(1,'#040916bd');
    box(d,0,0,1280,720,fade);
    landscape={key,canvas,floor:art.tile_floor,pillar:art.tile_pillar,high:art.tile_raised};
  }
  c.drawImage(landscape.canvas,0,0);
}

function lamp(c,sheet,x,y,t,cool=false) {
  const light=cool?'#25edcd':'#ff933b', heart=cool?'#83fff0':'#ffd353';
  const phase=t+noise(73*x+y)*11, frame=Math.floor(phase*12)%12;
  const pulse=.5+.31*sin(phase*TAU)+.19*cos(phase*4*TAU);
  c.save();
  // Illuminate the wall first so the silhouette and metal rims stay crisp.
  oval(c,x,y+8,19,17,'#0a0b2294');
  c.globalCompositeOperation='screen';
  glow(c,x,y-6,122+14*pulse,light,.20+.04*pulse);
  glow(c,x,y-11,52+7*pulse,light,.34+.05*pulse);
  glow(c,x,y-11,26,heart,.28);
  c.globalCompositeOperation='source-over';
  c.drawImage(sheet,frame*64,cool?64:0,64,64,x-32,y-39,64,64);
  for(let n=0;n<3;n++){
    const u=(phase*.79+n/3)%1;
    const a=sin(phase*4+5*n)*5+(n-1)*8,b=y-20-u*30;
    c.globalAlpha=sin(u*Math.PI)*.88;
    box(c,x+a,b,2,3,light);box(c,x+a,b,1,2,heart);
  }
  c.restore();
}
function bronzeBand(c,x,y) {
  poly(c,[x-22,y-4,x+22,y-4,x+24,y,x+21,y+5,x-21,y+5,x-24,y],'#743f37','#100f23',2);
  box(c,x-21,y-3,42,4,'#b96c3a');
  box(c,x-20,y-3,40,1,'#ffd078');
  for(const s of [-1,1]){
    oval(c,x+s*17,y,2.5,2.5,'#3f222d');
    box(c,x+s*17-1,y-2,2,2,'#ffda83');
  }
}
function gate(c,g,art) {
  const t=g.time, x=1240,y=Y+6*H, on=g.cleared, hue=on?MINT:RED;
  // Braziers, portcullis and the glowing line of the exit threshold.
  box(c,x-23,y-74,48,148,'#06131d');
  if(on) {
    glow(c,x,y,154,MINT,.28);
    const streak=c.createLinearGradient(x-22,0,x+19,0);
    streak.addColorStop(0,'#1c5c62');streak.addColorStop(.55,'#27928a');streak.addColorStop(1,'#5ffacc');
    box(c,x-22,y-72,44,144,streak);
    for(let i=0;i<16;i++) {
      const u=(i*.14+t*.39)%1;
      c.globalAlpha=.8-u*.65;
      box(c,x+18-i*19%42,y+70-u*140,2,6+i*13%25,'#baffec');
    }
    c.globalAlpha=1;
    c.save();
    for(let i=0;i<4;i++) {
      const d=(t*.84+.25*i)%1;
      c.globalAlpha=sin(d*Math.PI);
      const cx=x-111+85*d;
      glow(c,cx,y,30,MINT,.4);
      for(const s of [-1,1]) line(c,cx-6,y+s*9,cx+2,y,'#b3ffe0',3);
    }
    c.restore();
    const gl=c.createLinearGradient(x-127,0,x-24,0);
    gl.addColorStop(0,'#5dffcc00');gl.addColorStop(1,'#5dffcc30');
    box(c,x-120,y-H*2,96,H*4,gl);
    box(c,x-25,y-H*2,3,H*4,MINT);
    for (const dy of [-2*H,2*H]) box(c,x-120,y+dy,96,2,'#62f9c866');
    for(let n=0;n<22;n++) {
      const u=(t*.34+noise(n))%1;
      c.globalAlpha=sin(u*Math.PI)*.8;
      box(c,x-30-78*u,y+noise(n*3)*160-80,4,2,MINT);
    }
    c.globalAlpha=1;
  } else {
    for(let i=-2;i<=2;i++) {
      box(c,x+i*9-3,y-72,6,144,'#263442');
      box(c,x+i*9-3,y-72,2,144,'#455568');
    }
    for(let i=-1;i<=1;i++) bronzeBand(c,x,y+i*46);
    glow(c,x,y,60,RED,.25);
    poly(c,[x,y-26,x+22,y,x,y+26,x-22,y],'#a65539','#100f23',3);
    poly(c,[x-22,y,x,y-26,x+22,y,x,y-17],'#ffc067');
    poly(c,[x,y-20,x+17,y,x,y+20,x-17,y],'#371f36','#190f26',2);
    oval(c,x,y-6,5,6,'#421f38','#ff9b8a',3);
    box(c,x-8,y-4,16,13,hue);box(c,x-8,y-4,16,2,'#ffd5af');
    oval(c,x,y+1,2.5,2.5,'#381934');box(c,x-1,y+1,3,5,'#381934');
  }
  for(const s of [-1,1]) {
    stone(c,x-25,y+s*H*2-14,52,28,3);
    const cy=y+s*H*2-1;
    bronzeBand(c,x,cy);
    poly(c,[x,cy-12,x+12,cy,x,cy+12,x-12,cy],'#dd8953','#100f23',2);
    poly(c,[x,cy-9,x+8,cy,x,cy+9,x-8,cy],hue,'#21132c',2);
    poly(c,[x,cy-7,x,cy+1,x-6,cy],on?'#dbffeb':'#ffd0a2');
    poly(c,[x+6,cy,x,cy+7,x,cy+1],on?'#178682':'#c12e50');
    glow(c,x,cy,29,hue,.28);
  }
  // West, the sealed door players entered through.
  box(c,8,y-55,47,110,'#0b1421');
  for(let i=-3;i<=3;i++) {
    stone(c,10,y-7+i*15,42,15,i+3);
    box(c,47,y-6+i*15,4,10,'#3b5160');
  }
  for (const s of [-1,1]) bronzeBand(c,31,y+s*40);
  for(const x of [32,1248])for(const y of [201,596])lamp(c,art.sheet_brazier,x,y,t,x>X&&on);
  for(const x of [256,1024]) {
    lamp(c,art.sheet_brazier,x,120,t);
    lamp(c,art.sheet_brazier,x,684,t);
  }
}
function hazard(c,g,art,tile,k) {
  const i=k%24,j=k/24|0,t=g.time;
  const [x,y]=ground(g,i+.5,j+.5), u=x-W/2,v=y-H/2,type=tile.hazard;
  if (type==='stream') {
    const a=Math.atan2(tile.dy,tile.dx);
    c.save(); c.translate(x,y);c.scale(W,H);c.rotate(a);
    c.fillStyle='#0d555e'; c.fillRect(-.5,-.5,1,1);
    if (art.tile_stream?.width) c.drawImage(art.tile_stream,-.5,-.5,1,1);
    c.fillStyle='#15799f70';c.fillRect(-.5,-.5,1,1);c.restore();
    c.save(); c.translate(x,y);c.rotate(a);
    const len=Math.abs(tile.dx)>0 ? W:H, width=len===W?H:W;
    for(let i=0;i<4;i++){
      const z=(t*1.34+noise(i+2)*.84)%1;
      c.globalAlpha=sin(z*Math.PI)*.48;
      box(c,-len/2+z*(len-10),width*(i<2?-.42+i*.14:.4-(i-2)*.14),8,2,'#adf7ff');
    }
    c.globalAlpha=1;
    for(const s of [-1,1]) {
      line(c,-4,s*7,3,0,'#b7fcff',2.5);
      line(c,3,s*7,10,0,'#b7fcff',2.5);
    }
    c.restore();
    return;
  }
  const vent=type==='vent', acid=type==='acid', active=!vent||tile.state===2;
  const hue=acid?'#b7f250':tile.dmg===3?'#ff5053':tile.dmg===2?'#ff8031':'#ffbb41';
  const alpha=sin(6*t+k)*.13+.7;
  if(vent) stamp(c,art.tile_vent,x,y,W,H,-1);
  if(g.cleared) {
    if(type==='hot') {
      c.globalAlpha=.19; stamp(c,art.tile_hot,x,y,W,H,-1); c.globalAlpha=1;
    }
    return;
  }
  if(vent&&!active){
    if(tile.state===1) {
      const pulse=sin(t*16)*.18+.55;
      glow(c,x,y,45,GOLD,pulse);label(c,x,y,'!',GOLD,19);
      c.strokeStyle=GOLD;c.lineWidth=2;c.strokeRect(u+1,v+1,W-2,H-2);
    }
    return;
  }
  glow(c,x,y,55,hue,alpha*.27);
  if (!acid) {
    c.globalAlpha=vent ? .67 : alpha;
    stamp(c,art.tile_hot,x,y,W,H,-1);
    c.globalAlpha=1;
    if(tile.dmg===3) box(c,u,v,W,H,'#ff003c44');
  } else {
    box(c,u+2,v+2,W-4,H-4,'#678827');
    box(c,u+4,v+4,W-8,H-8,'#506119');
  }
  c.strokeStyle=hue; c.lineWidth=2; c.strokeRect(u+1,v+1,W-2,H-2);
  for (let n=1;n<7;n++) {
    const f=(t*(.56+noise(n+k)) + n/6)%1;
    c.globalAlpha=1-f;
    const sx=u+4+noise(k*11+n)*37,sy=v+noise(n*12)*39+3-f*(vent?33:17);
    if(acid) oval(c,sx,sy,2+f*4,1+f*4,null,hue,1.4);
    else box(c,sx,sy,2,2+f*4,'#ffe983');
  }
  c.globalAlpha=1;
  label(c,x,y+1,String(tile.dmg||1),'#fff7d9',16);
}
function portal(c,g,v) {
  const [x,y]=ground(g,v.x,v.y);
  const a=g.time*2*(v.slot?-1:1),color=v.slot?'#e5a3ff':'#6bedff';
  glow(c,x,y,48,color,.33); oval(c,x,y,23,16,'#151337',color,2);
  c.save();c.translate(x,y);c.scale(1,.7);
  for(let n=0;n<9;n++) {
    const f=(g.time*.9+n/9)%1;
    c.globalAlpha=1-f;
    box(c,cos(a+4*n)*(19+f*8),sin(a+4*n)*(19+f*8),4,4,color);
    c.beginPath();c.arc(0,0,17-f*14,a+4*n,a+4*n+2); c.lineWidth=2; c.strokeStyle=color;c.stroke();
  }
  c.restore();
  box(c,x-3,y+18,6,3,party[v.owner]);
}
function item(c,g,v,art) {
  const [x,y]=ground(g,v.x,v.y);
  const type=v.kind==='power'?'pow_':v.kind==='part'?'aug_':'wpn_';
  const accent=v.owner>=0?party[v.owner]:v.kind==='power'?GOLD:v.kind==='part'?'#b994ff':'#99e2ff';
  const h=y-11+sin(g.time*3.1+v.x)*3;
  glow(c,x,h,45,accent,.22);
  oval(c,x,y+5,18,9,'#0c1727b0',accent,1.5);
  for(let i=0;i<4;i++) {
    const f=(g.time*.46+noise(i+kHash(v.x,v.y)))%1;
    c.globalAlpha=sin(f*Math.PI)*.84;
    box(c,x+cos(i*5+g.time)*16,y+2-f*33,2,3,accent);
  }
  c.globalAlpha=1;
  stamp(c,art[type+v.type],x,h,36,36,-1);
  if(v.owner>=0) label(c,x,h-21,'P'+(v.owner+1),accent,12);
  if (v.tier) {
    for(let n=0;n<v.tier;n++) {
      const u=x+7*(n-(v.tier-1)/2);
      poly(c,[u,y+8,u+4,y+12,u,y+16,u-4,y+12],accent,'#0a1925',1.5);
    }
  }
}
function kHash(x,y){return round(x*51+y*27);}

function ahead(c,g,v) {
  const [x,y]=ground(g,v.x,v.y);
  const color=v.color||RED, f=sat(1-v.t/(v.duration||1));
  c.save();
  c.globalAlpha=.18+.12*sin(g.time*20)+f*.2;
  if(v.kind==='tile'){
    box(c,x-W/2+1,y-H/2+1,W-2,H-2,color);
    c.globalAlpha=.95;c.lineWidth=2;c.strokeStyle=color;c.strokeRect(x-W/2+2,y-H/2+2,W-4,H-4);
    box(c,x-W/2+4,y+H/2-7,(W-8)*f,3,color);
  }else if(v.kind==='line') {
    const [x2,y2]=ground(g,v.x2,v.y2);
    line(c,x,y,x2,y2,color,Math.max((v.r||.15)*W*2,5));
    c.globalAlpha=1;c.setLineDash([7,5]);c.lineDashOffset=-g.time*34;
    line(c,x,y,x2,y2,'#fff1c6',1.5);
    c.setLineDash([]);
    line(c,x,y,x+(x2-x)*f,y+(y2-y)*f,color,3);
    oval(c,x2,y2,9,8,null,color,2);
  } else {
    const r=v.r||1;
    oval(c,x,y,r*W,r*H,color);
    c.globalAlpha=.94;
    oval(c,x,y,r*W,r*H,null,color,2.5);
    oval(c,x,y,r*W*f,r*H*f,null,'#fff5c5',1.5);
  }
  c.restore();
}

// Feet and blades have different travel clocks. Stride lengths are in tiles
// per footfall (two steps per four-frame strip). The four biped rigs share
// one leg swing. The eight-legged Guardian has a longer stride.
const stride={
  adventurer:.43, guardian:.56, cactus:.43, armadillo:.43, portal:.43,
  ram:.49, miner:.39, pulse:.44, shield:.43, corrupted:.32, boss:.68, boss_kiln:.68
};
function walkFrame(o) {
  return ((o.walk||0)*2/(stride[o.hero||o.type]||.36))&3;
}
function heldWeapon(c,art,type,x,y,a) {
  const im=art['wpn_'+type];
  if (!im?.width) return;
  c.save();c.translate(x,y);c.rotate(a);
  c.drawImage(im,-2,-18,36,36);
  c.restore();
}
function hero(c,g,art,p) {
  const color=party[p.id]||MINT;
  const [x,y]=screen(g,p), [gx,gy]=ground(g,p.x,p.y);
  const a=p.a||0, spin=p.anim==='ball';
  const aim=Math.atan2(sin(a)*H,cos(a)*W);
  const d=p.hero==='guardian'?56:64;
  const f=p.anim==='walk'?walkFrame(p):p.frame||0;
  const key='sheet_'+p.hero;
  const im=art[key+'_'+p.anim] || art[key];
  const uid=p[p.last]?.[p.last==='melee'?p.mi:p.ri], held=p.bag.find(b=>b.uid===uid);
  const striking=g.swings.some(w=>w.owner===p.id);
  const ghost=p.ghost||p.inactive, hovering=ghost?sin(g.time*4+p.id)*3-3:0;
  c.save();
  if (p.inactive) c.globalAlpha=.35;
  oval(c,gx,gy+14,20,9,'#0209169e');
  oval(c,gx,gy+14,21,10,null,color,2);
  glow(c,x,y,57,color,p.inv>0 ? .33 : .13);
  // Show hand-held equipment in front of the player while aiming, behind
  // the body when aiming north. The swing gets its own geometry below.
  const hand=()=>heldWeapon(c,art,held.type,x+cos(aim)*5,y+sin(aim)*4+3,aim);
  const show=held&&!striking&&!spin&&!ghost&&!['hurt','defeat'].includes(p.anim);
  if (show&&sin(a)<-.48) hand();
  if (spin) {
    glow(c,x,y,37,GOLD,.35);
    oval(c,x,y,26,24,null,'#ffc064',2);
  }
  c.save();
  if (ghost) {
    c.globalAlpha*=.55;
    glow(c,x,y,37,'#b8faff',.43);
  }
  if(p.inv>0&&Math.floor(p.inv*13)%2&&!ghost) c.globalAlpha*=.68;
  stamp(c,im,x,y+hovering,d,d,f,a);
  if (p.burn>0) glow(c,x,y+10,19,'#ff622e',.51);
  c.restore();
  if (show&&sin(a)>=-.48) hand();
  // A short aim mark stays readable even when two heroes overlap.
  if (!ghost&&!spin) {
    c.save(); c.translate(x,y); c.rotate(aim);
    poly(c,[40,-5,47,0,40,5,42,0],color,'#071623',1);
    c.restore();
  }
  const ty=Math.max(102,y-37);
  if (p.inactive || ghost) label(c,x,ty,p.inactive?'AWAY':'GHOST',color,11);
  else {
    poly(c,[x-5,ty+5,x,ty+10,x+5,ty+5],color);
    if(g.players.length>1) label(c,x,ty-2,'P'+(p.id+1),color,13);
  }
  c.restore();
}
function hasteMark(c,x,y) {
  for(const h of [y,y-4]) {
    poly(c,[x-5,h+2,x,h-2,x+5,h+2,x+5,h+5,x,h+1,x-5,h+5],GOLD,'#33202a');
  }
}
// Support effects belong below the cast, so they never hide a hero, a
// telegraphed strike or an enemy's health. Only linked units need a lookup.
function support(c,g,e) {
  if(e.hp<=0||e.hidden||e.stun>0)return;
  const cast=e.cast;
  if(cast?.action==='rally') {
    const [x,y]=ground(g,e.x,e.y);
    const progress=sat(1-(cast.t||0)/(cast.duration||1));
    const radius=.75+progress*((cast.radius||2.5)-.75);
    oval(c,x,y,W*radius,H*radius,'#ffc4580c','#ffc458a3',2);
    for(const s of [-1,1]) hasteMark(c,x+s*W*radius,y);
    return;
  }
  const healing=cast?.action==='repair';
  if(!healing&&!(e.type==='shield'&&e.buddy))return;
  const id=healing?cast.target:e.buddy;
  const ally=g.enemies.find(v=>v.id===id);
  if(!ally||ally.hp<=0||ally.hidden)return;
  if(!healing&&(ally.type!=='sniper'||(e.x-ally.x)**2+(e.y-ally.y)**2>3.5**2))return;
  const [x,y]=screen(g,e), [u,v]=screen(g,ally);
  if(!healing) {
    line(c,x,y,u,v,'#238bec44',4);
    line(c,x,y,u,v,'#91ddffb0',1.5);
    return;
  }
  line(c,x,y,u,v,'#40ea9959',5);
  c.save();
  c.setLineDash([7,7]);c.lineDashOffset=-g.time*31;
  line(c,x,y,u,v,'#87ffb6',2);
  c.restore();
  let a=round((u+x)/2), b=round((y+v)/2);
  if((u-x)**2+(v-y)**2<3600) {
    if(Math.abs(u-x)>Math.abs(v-y)) b+=29;
    else a+=31;
  }
  box(c,a-3,b-7,7,15,'#082922');box(c,a-7,b-3,15,7,'#082922');
  box(c,a-1,b-5,3,11,'#87ffb6');box(c,a-5,b-1,11,3,'#87ffb6');
}
function robot(c,g,art,e) {
  if (e.hp<=0||e.hidden||e.socketBoss) return;
  if(e.disguised){item(c,g,{x:e.x,y:e.y,kind:'weapon',type:'bow',owner:-1},art);return}
  const [x,y]=screen(g,e),[gx,gy]=ground(g,e.x,e.y);
  const d=e.boss?92:e.r<.29?34:e.splits>1?54+9*(e.splits-1):54;
  const f=e.moving?walkFrame(e):Math.floor(g.time*3)%4;
  const a=e.a||0;
  const sprite=art['sheet_'+(e.boss?e.type:'enemy_'+e.type)] || art.sheet_enemy_corrupted;
  const tone=elements[e.element]||RED;
  const hover=['invis','spinner','sniper'].includes(e.type)?sin(g.time*3+e.id)*3-6:0;
  c.save();
  oval(c,gx,gy+d*.29,d*.46,d*.19,'#04081590');
  glow(c,x,y,d*.65,tone,e.element ? .34 : .12);
  if(e.element) {
    for(let n=0;n<5;n++) {
      const q=g.time*2+n*TAU/5;
      box(c,x+cos(q)*d*.45,y+sin(q)*d*.4,3,3,tone);
    }
  }
  if(e.shield) {
    c.beginPath();c.arc(x,y,d*.52,a-1.15,a+1.15); c.lineWidth=5;
    c.strokeStyle='#14253f';c.stroke();c.lineWidth=3;c.strokeStyle='#9fe6ff';c.stroke();
  }
  if(e.hurt>0) {
    c.globalAlpha=.69;
    glow(c,x,y,d*.6,'#fff6ed',.91);
  }
  stamp(c,sprite,x,y+hover,d,d,f,a);
  c.globalAlpha=1;
  if(e.burn>0 || e.slow>0 || e.poison>0 || e.acid>0) {
    const tint=e.burn>0?elements.fire:e.slow>0?elements.frost:elements.acid;
    glow(c,x,y+7,d*.5,tint,.5);
    for(let i=0;i<9;i++) {
      const u=(i*.13+g.time*1.5)%1;
      box(c,x-d*.32+noise(i*6)*d*.64,y+d*(.36-u*.56),3,3,tint);
    }
  }
  if(e.stun>0) for(let n=0;n<3;n++) {
    const a=g.time*7+n*2.1;
    box(c,x+cos(a)*15,y-d*.42+sin(a)*5,4,4,GOLD);
  }
  const barW=e.boss?72:d*.66, barY=Math.max(99,y-d*.49-6+hover);
  box(c,x-barW/2-2,barY-2,barW+4,8,'#101421');
  box(c,x-barW/2,barY,barW,4,'#553141');
  box(c,x-barW/2,barY,barW*sat(e.hp/e.maxHp),4,tone);
  if(e.maxHp<11)for(let n=1;n<e.maxHp;n++) box(c,x-barW/2+barW*n/e.maxHp,barY,1,4,'#431b2e8f');
  if(e.elite) {
    box(c,x-barW/2-1,barY-2,barW+2,1,GOLD);
    for(const s of [-1,1])box(c,x+s*(barW/2+1)-1,barY-2,2,7,GOLD);
  }
  if(e.rally>0) hasteMark(c,x-barW/2-10,barY+3);
  if(e.trait||e.hybrid) {
    const m=x+barW/2+8, n=barY+2;
    poly(c,[m-7,n,m,n-8,m+7,n,m,n+8],'#101421');
    if(e.trait==='Armored') poly(c,[m-4,n-4,m+4,n-4,m+3,n+2,m,n+5,m-3,n+2],'#dfeafa');
    else if(e.trait==='Swift') poly(c,[m+3,n-6,m-4,n+1,m,n+1,m-2,n+6,m+5,n-1,m+1,n-1],GOLD);
    else if(e.trait==='Relentless') poly(c,[m,n-5,m+5,n+4,m,n+1,m-5,n+4],RED);
    else poly(c,[m,n-6,m+4,n,m,n+6,m-4,n],'#ddb2ff');
  }
  c.restore();
}
function shot(c,g,v,art) {
  const [x,y]=ground(g,v.x,v.y), r=Math.max(3,(v.r||.15)*W), tone=v.color||(v.friendly?MINT:RED);
  const a=Math.atan2(v.vy||0,v.vx||0);
  c.save();
  if(v.type==='mine') {
    const w=sin(g.time*6)*3+10;
    oval(c,x,y,14,12,'#321725',RED,2);
    oval(c,x,y,6,5,RED);glow(c,x,y,w*2.5,RED,.52);
    label(c,x,y,'!','#fff6d3',12);c.restore();return;
  }
  const spin=['disc','boom','stars','flask'].includes(v.type);
  const arc=v.type==='flask'||v.type==='mortar';
  const lift=arc?12:0;
  if(arc)oval(c,x,y,9,5,'#050d1ca8');
  c.translate(x,y-lift);c.rotate(a);
  c.globalAlpha=.6;
  poly(c,[-r*4,-1,-r,-r*.6,r,0,-r,r*.6],tone);
  c.globalAlpha=1;
  glow(c,0,0,18+r,tone,.52);
  if (spin) {
    c.rotate(g.time*14);stamp(c,art['wpn_'+v.type],0,0,Math.max(19,r*2.6),Math.max(19,r*2.6),-1);
  } else if(['javelin','heavybow','repeater','bow','scatter','blowgun'].includes(v.type)) {
    line(c,-14,0,5,0,'#0e1523',5);
    line(c,-14,0,5,0,tone,2);
    poly(c,[7,0,-1,-4,-1,4],'#fff4d5');
  } else {
    oval(c,0,0,r*.94,r*.94,tone,v.friendly?'#ffffffcc':'#590a2e',1.5);
    oval(c,0,0,r*.54,r*.54,'#fff5cd');
  }
  c.restore();
}
// The source sprites are doubled 32px drawings. Cut along their integral
// pixel columns and use the same scale on both axes, including on diagonals.
function piece(c,im,left,right,x,scale) {
  const w=right-left;
  c.drawImage(im,2*left,0,2*w,64,x,-16.5*scale,w*scale,32*scale);
}
// Scale and cut column. Keep the grip at the hand and the point at the hit test.
const fittings={
  sword:[1.5,16], great:[1.75,15], daggers:[1.15,16],
  axe:[1.45,11], maul:[1.5,11], pike:[1.3,6], ring:[1.45,5]
};
function blade(c,x,end,great) {
  const h=great?11:7,tip=end-(great?17:13),mid=(x+tip)/2;
  poly(c,[x,-h,mid,-h-1,tip,-h,end,0,tip,h,mid,h+1,x,h],'#43557c','#090c23',3);
  poly(c,[x,-h,mid,-h-1,tip,-h,end-1,0,x,0],'#abcfdf');
  poly(c,[x,h-2,tip,h-2,end-1,0,tip,h,mid,h+1,x,h],'#748fb0');
  line(c,x,-h+1,tip,-h+1,'#fffef9',2);
  line(c,tip,-h+1,end-1,0,'#e6fcff',2);
  if(great) {
    poly(c,[x,-4,tip-2,-3,tip+6,0,tip-2,3,x,4],'#3e205b','#212568',1);
    line(c,x,-2,tip-4,-2,'#9150df',2);
    for(let u=x+6;u<tip-6;u+=13){
      poly(c,[u-3,0,u,-3,u+3,0,u,3],'#ca84ff');
      box(c,u-1,-1,2,2,'#fff8ff');
    }
    line(c,mid,10,tip,h-1,'#e6fcff',2);
  }else{
    poly(c,[x,-1,tip+5,0,x,2],'#12365d');
    line(c,x,-1,mid,-1,'#acffee',1);
  }
  poly(c,[tip-5,-h-5,tip-3,-h-1,tip+1,-h,tip-3,-h+1,tip-5,-h+4,tip-6,-h+1,tip-10,-h,tip-6,-h-1],
    '#fffef9',great?'#ca84ff':'#4cceff',1);
}
function solidWeapon(c,im,type,len) {
  const [scale,seam]=fittings[type], grip=(seam-1)*scale;
  if(type==='sword'||type==='great') {
    blade(c,grip-2,len,type==='great');
    piece(c,im,1,seam,0,scale);
    return;
  }
  if(type==='daggers') {
    for(const s of [-1,1]) {
      const x=grip-1,y=s*5.75,b=s===1?len:len-3;
      poly(c,[x,y-4,b-6,y-3,b,y-6,b-2,y+1,b-8,y+4,x,y+4],'#748fb0','#090c23',2);
      poly(c,[x,y-4,b-6,y-3,b,y-6,b-4,y,x,y],'#e6fcff');
      line(c,x,y,b-5,y,s===1?'#0cabba':'#9150df',1.5);
      line(c,b-5,y,b-1,y-4,'#fffef9',1.5);
    }
    piece(c,im,1,seam,0,scale);
    return;
  }
  const head=len-(31-seam)*scale;
  // A returning pike slides back through the hand at the end of its thrust.
  if(head<grip) {
    piece(c,im,1,31,len-30*scale,scale);
    return;
  }
  const a=grip-1,b=head+1;
  line(c,a,.5,b,.5,'#090c23',9);
  line(c,a,.5,b,.5,'#9f4540',6);
  line(c,a,-1.5,b,-1.5,'#ffad60',2);
  line(c,a,3,b,3,'#682d3c',2);
  for(let m=b-6;m>a+4;m-=26){
    line(c,m,-3,m,4,'#612b34',5);
    line(c,m,-3,m,3,'#dc852f',3);
    box(c,m-1,-3,2,2,'#ffe78a');
  }
  piece(c,im,1,seam,0,scale);
  piece(c,im,seam,31,head,scale);
}
function link(c,x,y,a,n) {
  c.save();c.translate(x,y);c.rotate(a);
  const wide=n%2===0,brass=n%4===0;
  const h=wide?3.1:1.15;
  oval(c,0,0,4.8,h,null,'#090c23',4);
  oval(c,0,0,4.8,h,null,brass?'#dc852f':'#748fb0',2);
  line(c,-3,-h+.6,1,-h,brass?'#ffe78a':'#e6fcff',1.4);
  c.restore();
}
function lash(c,im,v,len) {
  const whip=v.type==='whip',phase=sat(v.t/v.duration);
  const end=len-(whip?16:24),start=Math.min(13,end),span=end-start;
  // Anchor both ends. A travelling ripple straightens on the snap, while
  // the flail's chain trails its spinning weight. Keep slack near the hit line.
  const slack=Math.min(span*.18,whip?6.5-5*sin(phase*Math.PI)**6:6);
  const offset=t=>v.flip*slack*sin(Math.PI*t)*(whip?sin(TAU*(t-1.6*phase)):-1);
  if(span>0) {
    // Pay out whole links from the grip as the tip travels away from it.
    for(let d=span,n=0;d>0;d-=6.8,n++){
      const next=Math.max(0,d-6.8),u=offset(d/span),w=offset(next/span);
      link(c,start+(d+next)/2,(u+w)/2,Math.atan2(u-w,d-next),n);
    }
  }
  piece(c,im,1,11,0,1.4);
  if(!whip) {
    piece(c,im,14,32,end,24/18);
    return;
  }
  // The coiled icon's turquoise barb opens out into a faceted point.
  c.save();c.translate(len,0);
  poly(c,[-17,-3,-11,-7,-2,-4,0,0,-10,7,-17,3],'#126582','#090c23',2);
  poly(c,[-15,-2,-11,-5,-2,-3,-11,4],'#47edda');
  poly(c,[-11,4,-2,-3,-2,0,-10,5],'#0cabba');
  line(c,-14,-2,-11,-5,'#f3ffef',2);
  line(c,-11,-5,-4,-3,'#acffee',1.5);
  box(c,-19,-4,5,9,'#090c23');
  box(c,-18,-3,3,7,'#dc852f');box(c,-18,-3,3,2,'#ffe78a');
  c.restore();
}
function swing(c,g,art,v) {
  const owner=g.players[v.owner];
  const z=owner?owner.z+1.35*owner.lift:elevation(g,v.x,v.y);
  const [x,y]=pixel(v.x,v.y,z), [u,w]=pixel(v.x2,v.y2,z);
  const len=Math.hypot(u-x,w-y),a=Math.atan2(w-y,u-x);
  c.save();
  glow(c,u,w,19,v.color||GOLD,.46);
  const im=art['wpn_'+v.type];
  c.translate(x,y);c.rotate(a);
  if(im?.width){
    if(v.type==='whip'||v.type==='flail') lash(c,im,v,len);
    else if(fittings[v.type]) solidWeapon(c,im,v.type,len);
  }
  c.restore();
}
function effect(c,g,v) {
  const [x,y]=ground(g,v.x,v.y), color=v.color||GOLD;
  const f=sat(1-v.t/(v.duration||1)),r=v.r||.3;
  c.save();c.globalAlpha=1-f*f;
  if (v.kind==='text') {
    const away=sin(v.x*15)*7;
    label(c,x+away,Math.max(97,y-18-f*43),v.text,color,17);
  }else if (v.kind==='ring') {
    const scale=r*(1-(1-f)**2);
    oval(c,x,y,W*scale,H*scale,null,color,5-f*4);
    oval(c,x,y,W*scale*.92,H*scale*.92,null,'#fff2c688',1.5);
  }else if (v.kind==='beam') {
    const [u,w]=ground(g,v.x2,v.y2);
    c.lineCap='round';
    c.globalAlpha*=.29;
    line(c,x,y,u,w,color,Math.max(6,r*W*4));c.globalAlpha=1-f;
    line(c,x,y,u,w,color,Math.max(4,r*W*2.2));
    line(c,x,y,u,w,'#fffadf',2.5);
    glow(c,u,w,28,color,.66);
  }else {
    glow(c,x,y,W*r,color,.47);
    for(let i=0;i<12;i++) {
      const a=i*TAU/12+v.x, d=r*f*(noise(i)+.56);
      box(c,x+cos(a)*W*d,y+sin(a)*H*d+12*f*f-5*f,4-f*2,4-f*2,i%4?color:'#fff7bb');
    }
  }
  c.restore();
}

function motes(c,g) {
  const t=g.time;
  for(let i=0;i<63;i++) {
    const d=(.35+t*(.08+noise(i+45)*.12)+noise(104*i))%1;
    c.globalAlpha=.65*sin(d*Math.PI);
    const x=noise(i+1)*1200+40+sin(d*6+i)*14, y=150+noise(2*i)*512-d*53;
    if (i%5) box(c,x,y,2,2,i%2?GOLD:'#99e8da');
    else {
      glow(c,x,y,9,GOLD,.4);
      box(c,x-2,y,6,2,GOLD);box(c,x,y-2,2,6,GOLD);
    }
  }
  c.globalAlpha=1;
}
function medallion(c,x,y,color) {
  c.save();c.translate(x,y);c.scale(1,.8);
  c.globalAlpha=.28;
  oval(c,0,0,40,40,'#050f1c',color,1);
  oval(c,0,0,32,32,null,color,2);
  c.rotate(Math.PI/4);
  c.strokeStyle=color;c.strokeRect(-24,-24,48,48);
  for(let n=0;n<8;n++){
    c.rotate(TAU/8);
    poly(c,[-4,-39,0,-47,4,-39,0,-34],color);
  }
  c.restore();
}
// Keep the whole lightning chain behind sprites, even if the caster switches gear.
const behindCast=v=>v.kind==='beam'&&v.weapon==='arc';
// Guardian specialties

// Keep danger cues on the floor and counterplay markers just outside the
// silhouette. Every measurement here comes from the simulation snapshot.
function reserveDraw(c,g,e){
  if(e.hidden||e.hp<=0||e.socketBoss)return;
  const [x,y]=screen(g,e),[gx,gy]=ground(g,e.x,e.y);
  const ice='#85e9ff',lilac='#dfaaff',t=g.time;
  const pos=o=>ground(g,o.x,o.y);
  const band=(r,color)=>oval(c,gx,gy,r*W,r*H,color+'17',color,2);
  const cable=(a,b,color,w=2)=>{
    const [u,v]=pos(a),[i,j]=pos(b);
    line(c,u,v,i,j,'#081626bf',w+3);line(c,u,v,i,j,color,w);
  };
  switch(e.type){
    case 'reflection':{
      const a=e.facing??e.a;
      c.beginPath();c.arc(x,y,31,a-1.1,a+1.1);
      c.strokeStyle='#29153f';c.lineWidth=9;c.stroke();c.lineWidth=6;c.strokeStyle=lilac;c.stroke();
      c.lineWidth=2;c.strokeStyle='#fcffff';c.stroke();
      for(const n of [-1,1])oval(c,x+31*cos(a+n*1.1),y+31*sin(a+n*1.1),4,4,'#fff',lilac,2);
      break;
    }
    case 'medic':
      if(e.orb){
        const [i,j]=pos(e.orb);
        glow(c,i,j,29,MINT,.8);oval(c,i,j,11,11,'#144835',MINT,2);
        box(c,i-2,j-7,4,14,MINT);box(c,i-7,j-2,14,4,MINT);
      }
      break;
    case 'echo':
      for(const [n,o] of (e.prints||[]).entries()){
        const [i,j]=pos(o);
        oval(c,i+(n%2?4:-4),j,4,6,n<e.replay*5?'#9e90d54a':'#eab1ffb5','#44254a');
      }
      if(e.replay&&e.echoAt){
        const [i,j]=pos(e.echoAt);
        glow(c,i,j,37,lilac,.7);oval(c,i,j-4,16,19,'#7b3e9dcc',lilac,2);
        for(const s of [-1,1])oval(c,i+s*6,j-7,2,4,'#fff');
      }
      break;
    case 'magnet':
      if(e.pull){
        for(let n=0;n<3;n++){
          const r=5.8*(1-(n/3+t*.95)%1);
          oval(c,gx,gy,W*r,H*r,null,'#58d6ff8c',2);
        }
        band(1.55,RED);
      }
      break;
    case 'burrower':
      if(e.dig){
        const [i,j]=pos(e.fin);
        for(let n=0;n<9;n++){
          const a=t*4.2+n*TAU/9;
          oval(c,i+22*cos(a),j+18*sin(a),5,4,n%2?'#cd986b':'#eec680');
        }
        if(e.locked)poly(c,[i-12,j+6,i+4,j-24,i+12,j+6],'#713f34',GOLD,2);
      }
      break;
    case 'bell':
      for(const o of (e.statues||[]).slice(e.struck||0)){
        const [i,j]=pos(o);
        box(c,i-12,j,24,8,'#282e42');
        poly(c,[i-10,j+3,i-10,j-12,i,j-20,i+10,j-12,i+10,j+3],'#566276','#232035',2);
        box(c,i-6,j-9,12,3,e.chimes?GOLD:'#283448');
      }
      if(e.chimes)label(c,x,y-46,'♪'.repeat(e.chimes),GOLD,18);
      break;
    case 'mason':
      g.tiles.forEach((q,i)=>{
        if(q.barricade?.owner!==e.id)return;
        const [u,v]=ground(g,i%24+.5,Math.floor(i/24)+.5);
        box(c,u-23,v-19,46,39,'#473c49');box(c,u-21,v-17,42,33,'#82768a');
        box(c,u-21,v-17,42,3,'#d2bdac');box(c,u-21,v+10,42,6,'#60566a');
        if(q.barricade.cracked){
          poly(c,[u+3,v-16,u-10,v+2,u-1,v+2,u-6,v+16,u+11,v-4,u+3,v-4],GOLD,'#512436',2);
        }
      });
      break;
    case 'ferryman':
      if(e.stream!=null)g.tiles.forEach((q,i)=>{
        if(i%24!==e.stream||q.hazard!=='stream')return;
        const [u,v]=ground(g,e.stream+.5,Math.floor(i/24)+.5);
        glow(c,u,v,29,GOLD,.73);
        for(const d of [-1,1])line(c,u+d*12,v+8*q.dy,u,v-9*q.dy,GOLD,4);
      });
      break;
    case 'prism':
      if(e.fan!=null)for(const d of [-.44,0,.44]){
        const a=e.fan+d;
        c.save();c.setLineDash([8,6]);c.lineDashOffset=-t*34;
        line(c,x,y,x+9*W*cos(a),y+9*H*sin(a),d<0?ice:d>0?lilac:GOLD,3);
        c.restore();
      }
      break;
    case 'tether':
      if(e.cable&&g.players[e.cable.id]){
        cable(e,g.players[e.cable.id],lilac,3);
        oval(c,gx,gy,e.cable.length*W,e.cable.length*H,null,'#e2b8ff77',1.5);
      }
      break;
    case 'beetle':
      if(e.flipped){band(.7,GOLD);label(c,x,y-45,'×2.3',GOLD,15)}
      if(e.rolling)oval(c,x,y,29,29,null,GOLD,3);
      break;
    case 'mimic':
      if(e.disguised&&sin(t*6)>.15)for(const n of [-1,1])oval(c,x+7*n,y+18,4,3,RED,'#240d19',2);
      break;
    case 'lantern':
      if(!e.stun){band(3.1,GOLD);for(const s of [-1,1])hasteMark(c,gx+W*3.1*s,gy)}
      break;
    case 'conductor':
      if(e.circuit){
        const nodes=e.circuit.map(id=>g.enemies.find(q=>q.id===id));
        if(nodes.some(q=>!q))break;
        const edge=Math.max(0,2-Math.floor(e.cycleT/1.4)),live=e.cycleT%1.4<.45;
        for(let n=0;n<3;n++)cable(nodes[n],nodes[(n+1)%3],n===edge?(live?RED:GOLD):'#82ceff7d',n===edge?(live?8:3):1);
      }
      break;
    case 'hourglass':
      if(e.freeze)for(const s of g.shots)if(s.owner===e.id&&s.frozen){
        const [i,j]=pos(s);
        line(c,i,j,i+66*cos(s.heading),j+58*sin(s.heading),GOLD,2);
        oval(c,i,j,10+e.freeze*7,10+e.freeze*7,null,ice,2);
      }
      break;
    case 'locksmith':
      if(!e.unlocked&&e.key){
        const [i,j]=pos(e.key);cable(e,e.key,'#ffd27692',1.5);
        glow(c,i,j,26,GOLD,.79);oval(c,i,j,13,13,'#463240',GOLD,2);
        oval(c,i,j-5,3,3,null,GOLD,3);box(c,i-1,j-2,3,10,GOLD);box(c,i,j+4,5,3,GOLD);
      }
      break;
    case 'shepherd':
      if(e.flock){
        band(1.65,lilac);
        for(let i=0;i<e.flock.length;i++){
          const a=TAU*i/e.flock.length;
          line(c,gx+1.65*W*cos(a),gy+1.65*H*sin(a),gx+3*W*cos(a),gy+3*H*sin(a),lilac,2);
        }
      }
      break;
    case 'siphon':
      for(let n=0;n<4;n++)box(c,x-18+9*n,y-47,7,7,n<e.charge?(e.kind==='blade'?GOLD:ice):'#24243c');
      if(e.vent)band(2.6,RED);
      break;
  }
}

// Draw warning shapes beneath the actors. Attackable fixtures are separate
// targets in the simulation, linked to their parent by a stable id.
function bossDraw(c,g,e,art){
  const s=e.hall;
  if(!s||e.hp<=0)return;
  const [x,y]=screen(g,e),blue='#65e3ff',violet='#dc9dff',dark='#0c1324';
  const parts=g.enemies.filter(q=>q.socketBoss===e.id&&q.hp>0&&!q.hidden);
  c.save();
  if(s.open>0){
    glow(c,x,y,90,MINT,.5);
    oval(c,x,y,51,43,null,MINT,3);
    label(c,x,y+52,e.type==='boss_forge'?'JAMMED':e.type==='boss_choir'?'SILENCED':'EXPOSED',MINT,13);
  }
  if(e.type==='boss_void'&&s.holes&&s.t<3.1){
    for(const hole of s.holes){
      const [u,v]=ground(g,hole.x,hole.y),color=hole.real?'#ffe251':'#68ffa1';
      const open=s.t>=1;
      glow(c,u,v,47,color,open?.25:.1);
      oval(c,u,v,35,30,open&&hole.real?'#030018':'#05101e99');
      if(hole.real)c.setLineDash([12,7]);
      c.lineDashOffset=-g.time*28;
      oval(c,u,v,35,30,null,color,3);
      c.setLineDash([]);
      const f=open?1-(s.t*1.3)%1:s.t;
      oval(c,u,v,32*f,28*f,null,open?violet:color,2);
      if(!open||!hole.real)label(c,u,v,hole.real?'JUMP':'SAFE',color,12);
    }
  }
  if(e.type==='boss_splitter'&&s.pair&&!s.burst){
    const [a,b]=s.pair,[u,v]=ground(g,a.x,a.y),[m,n]=ground(g,b.x,b.y);
    line(c,u,v,m,n,'#bc76ff77',2);
    for(const [j,k] of [[u,v],[m,n]]){
      oval(c,j,k,10,9,dark,violet,2);
      line(c,j-3,k-4,j-3,k+4,violet,2);line(c,j+3,k-4,j+3,k+4,violet,2);
    }
  }
  if(e.type==='boss_clockwork'&&!s.open&&s.low!==undefined&&s.t){
    // The high hand deliberately has no hit test in the two blue notches.
    const hand=(a,lo,hi,color)=>{
      const pos=d=>pixel(e.x+d*cos(a),e.y+d*sin(a),e.z);
      const [u,v]=pos(lo),[m,n]=pos(hi);
      if(s.t<1.05){c.setLineDash([9,6]);c.globalAlpha=.68}
      line(c,u,v,m,n,'#130d21',12);
      line(c,u,v,m,n,color,7);line(c,u,v,m,n,'#fffaca',2);
      c.setLineDash([]);c.globalAlpha=1;
      oval(c,m,n,7,7,dark,color,3);
    };
    c.save();c.beginPath();c.rect(X,Y-22,24*W,12*H+22);c.clip();
    for(let i=0;i<24;i++){
      const a=i*TAU/24,m=i%2===0?.24:.1;
      line(c,x+W*6.65*cos(a),y+H*6.65*sin(a),x+W*(6.65-m)*cos(a),y+H*(6.65-m)*sin(a),'#ffdf8580',2);
    }
    hand(s.high,.53,2.2,RED);hand(s.high,4.15,7.7,RED);hand(s.low,.53,6.65,GOLD);
    for(const d of [2.35,4])oval(c,x+W*d*cos(s.high),y+H*d*sin(s.high),5,5,blue,dark,1);
    c.restore();
  }
  if(e.type==='boss_tide'&&s.dry!==undefined){
    const col=s.back?blue:'#42bffa',sign=s.back?1:-1;
    for(let b=0;b<4;b++){
      if(b===s.dry)continue;
      for(let i=0;i<24;i++){
        const delta=Math.abs(i+.5-s.front);
        if(s.t>=1.05&&delta>1.62)continue;
        for(let j=b*3;j<b*3+3;j++){
          const t=cell(g,i,j);
          if(t.h||t.wall||t.ramp)continue;
          const [u,v]=pixel(i,j);
          if(s.t<1.05){
            box(c,u,v,W,H,'#2398ff2a');
            if(j%3===1&&i%3===1)label(c,u+24,v+21,'◀',blue,18);
          }else{
            box(c,u,v,W,H,s.back?'#32c9ff70':'#006ecda6');
            const k=u+W*.5+8*sin(j*3+g.time*7);
            for(let n=0;n<3;n++)line(c,k-7*sign,v+10+n*9,k+4*sign,v+15+n*9,'#abeaff',2);
            if(j%3===1)label(c,u+24,v+21,s.back?'▶':'◀',s.back?col:'#fff0c0',19);
          }
        }
      }
    }
    if(s.t<1.05)label(c,X+W*12,Y+H*(s.dry*3+1.5),'DRY LANE',MINT,14);
  }
  if(e.type==='boss_eclipse'&&s.shadow!==undefined){
    const vx=X+s.shadow*W;
    c.save();c.beginPath();c.rect(X,Y-18,W*24,H*12+18);c.clip();
    const grad=c.createLinearGradient(vx-200,0,vx+200,0);
    grad.addColorStop(0,'#13042700');grad.addColorStop(.21,'#130427e8');
    grad.addColorStop(.79,'#130427e8');grad.addColorStop(1,'#13042700');
    box(c,vx-200,Y-18,400,H*12+18,grad);
    c.restore();
    for(const [i,q] of (s.tracks||[]).entries()){
      const [u,v]=ground(g,q.x,q.y);
      c.globalAlpha=.35+.1*i;
      oval(c,u,v+27+(i%2)*7,5,3,GOLD);glow(c,u,v+28,14,GOLD,.9);
    }
    c.globalAlpha=1;
    const fake=parts[0];
    if(fake&&art)robot(c,g,art,{...e,x:fake.x,y:fake.y,a:fake.a,z:fake.z,hall:null,hurt:fake.hurt});
    if(fake&&!art){
      const [u,v]=screen(g,fake);oval(c,u,v,38,34,dark,violet,3);label(c,u,v,'?',violet,24);
    }
  }
  if(e.type==='boss_forge'){
    const length=Math.min(8,e.x-.3);
    const color=s.open?blue:'#ff9251';
    box(c,x-length*W,y-28,W*length,56,s.open?'#4aa4b292':'#261f2dbd');
    for(const side of [-1,1])line(c,x-length*W,y+side*27,x,y+side*27,color,2);
    for(let i=0;i<length-1;i++){
      const u=x-(i+(s.open?.5:(g.time*1.35)%1))*W;
      line(c,u-11,y,u+2,y-14,color,3);line(c,u-11,y,u+2,y+14,color,3);
    }
  }
  if(e.type==='boss_choir'&&!s.open&&s.lanes&&s.beat>=0){
    for(let i=0;i<3;i++){
      const lane=s.lanes[i],lit=s.flash===s.rhythm[i],col=s.rhythm[i]===s.off&&s.sung?GOLD:violet;
      if(!lit&&s.beat<3&&i>s.beat)continue;
      const flash=lit&&s.beat>=3;
      for(let j=0;j<24;j++){
        const [u,v]=ground(g,j+.5,lane+.5);
        box(c,u-W/2,v-H/2,W,H,col+(flash?'95':lit?'57':'22'));
        if(j%4===1)label(c,u,v,'♪ '+(i+1),col,13);
      }
    }
  }
  for(const q of parts){
    if(q.socket==='double')continue;
    const [u,v]=screen(g,q),lit=q.socket==='mask'&&s.flash===q.n;
    const sour=q.socket==='mask'&&s.sung&&s.off===q.n;
    const col=q.hurt?'#ffffff':sour?GOLD:q.socket==='valve'?blue:q.socket==='leg'?RED:violet;
    line(c,x,y,u,v,dark,10);line(c,x,y,u,v,col+'aa',4);
    glow(c,u,v,lit?50:30,col,lit?.96:.44);
    oval(c,u,v,19,17,dark,col,2);
    if(q.socket==='leg'){
      poly(c,[u-13,v-8,u+13,v-8,u+9,v+9,u-9,v+9],'#6f4753',col,2);
      oval(c,u,v,6,6,col);box(c,u-16,v-23,32,5,dark);
      box(c,u-15,v-22,30*sat(q.hp/q.maxHp),3,col);
    }else if(q.socket==='valve'){
      for(let i=0;i<6;i++){
        const a=i*TAU/6+g.time;
        line(c,u,v,u+14*cos(a),v+14*sin(a),col,3);
      }
      oval(c,u,v,4,4,'#fff');label(c,u,v-26,'VALVE',blue,12);
    }else{
      poly(c,[u-12,v-10,u+12,v-10,u+9,v+8,u,v+15,u-9,v+8],lit?col:'#52417c',col,1.6);
      for(const side of [-1,1])box(c,u+side*6-2,v-5,4,4,dark);
      oval(c,u,v+5,4,lit?5:2,dark);
      if(sour){line(c,u,v-12,u-3,v-5,dark,2);line(c,u-3,v-5,u+2,v,dark,2);label(c,u,v-25,'HIT',GOLD,13)}
      else if(lit)label(c,u,v-26,'♪',col,18);
    }
  }
  c.restore();
}

// End Guardian specialties

function altar(c,g){
  const [x,y]=ground(g,1.5,2.5),color=g.challenge?GOLD:'#caabff',t=g.time;
  glow(c,x,y-10,59,color,.3);
  oval(c,x,y+6,31,15,'#0b1529','#655080',3);
  oval(c,x,y+1,30,14,'#191a33',color,2);
  oval(c,x,y+1,21,9,'#453365','#977bc0',2);
  for(let i=0;i<6;i++){
    const a=t+TAU*i/6;
    box(c,x+26*cos(a)-2,y+12*sin(a)-1,4,4,color);
  }
  const h=y-21+sin(t*3)*3;
  poly(c,[x,h-17,x+12,h,x,h+13,x-12,h],'#47366c','#171027',4);
  poly(c,[x,h-17,x+12,h,x,h+13,x-12,h],color,'#ffecff',1.5);
  poly(c,[x,h-15,x,h+11,x-10,h],g.challenge?'#b26a37':'#7845aa');
  poly(c,[x,h-8,x+5,h,x,h+5,x-5,h],'#fffffb');
  if(!g.players.some(p=>!p.inactive&&Math.hypot(p.x-1.5,p.y-2.5)<1.18)){
    label(c,x,y-54,g.challenge?'QUEUED':'SUMMON',color,14);
  }
}
function scene(c,g,art) {
  scenery(c,g,art);
  for(let i=0;i<g.tiles.length;i++) {
    if(g.tiles[i].hazard) hazard(c,g,art,g.tiles[i],i);
  }
  gate(c,g,art);
  if(g.cleared)altar(c,g);
  if(g.cleared)for(const it of g.items) if(it.kind==='power') medallion(c,...ground(g,it.x,it.y),GOLD);
  for(const v of g.portals) portal(c,g,v);
  for(const e of g.enemies) if(e.cast||e.buddy) support(c,g,e);
  for(const e of g.enemies)if(e.hp>0&&!e.socketBoss){
    if(e.boss)bossDraw(c,g,e,art);
    else reserveDraw(c,g,e);
  }
  for(const v of g.warnings) ahead(c,g,v);
  for(const v of g.items) item(c,g,v,art);
  for(const v of g.fx) if(behindCast(v)) effect(c,g,v);
  // Layering all terrain before the cast avoids a flat tile covering a
  // character on the far side of a ledge. Airborne actors are drawn last.
  const cast=[...g.enemies,...g.players].sort((a,b)=>
    (a.y+(a.lift||0))-(b.y+(b.lift||0)));
  for(const o of cast) {
    if(o.hero) hero(c,g,art,o);
    else robot(c,g,art,o);
  }
  for(const v of g.swings) swing(c,g,art,v);
  for(const v of g.shots) shot(c,g,v,art);
  for(const v of g.fx) if(!behindCast(v)) effect(c,g,v);
  motes(c,g);
}

// Orthographic map, with a genuine slope on each ramp and raised columns for
// solid stone. Render by depth, then place pins above all geometry.
function iso(x,y,z=0) { return [448+(x-y)*32,146+(x+y)*12.5-z*11]; }
function block(c,x,y,v) {
  const ramp=v.ramp;
  const level=(u,w)=>(v.h+(v.wall?1.5:0))+
    (ramp?({N:1-w,S:w,E:u,W:1-u}[ramp]):0);
  const pt=(u,w)=>iso(x+u,y+w,level(u,w));
  const a=pt(0,0), b=pt(1,0), d=pt(0,1), e=pt(1,1);
  const hazards={hot:'#e8603d',vent:'#c68450',acid:'#9ac552',stream:'#2caad3'};
  let color=hazards[v.hazard]||['#254352','#426b75','#73a19c'][v.h];
  if(v.wall) color='#182b3e';
  if(ramp) color='#b89155';
  const bottom=iso(x+1,y+1,-1);
  poly(c,[...d,...e,...bottom,...iso(x,y+1,-1)],'#19303b','#102434');
  poly(c,[...b,...e,...bottom,...iso(x+1,y,-1)],'#112130','#0e1b2a');
  poly(c,[...a,...b,...e,...d],color,v.wall?'#536879':'#12212e',1.2);
  if(ramp) for(let k=1;k<5;k++) {
    const f=k/5;
    if(ramp==='N'||ramp==='S') line(c,...pt(0,f),...pt(1,f),'#fed48c',1.5);
    else line(c,...pt(f,0),...pt(f,1),'#fed48c',1.5);
  }
  if(v.wall) {
    line(c,...pt(.2,.2),...pt(.8,.8),'#536879',2);
    line(c,...pt(.2,.8),...pt(.8,.2),'#536879',2);
  }
}
function pin(c,g,o,hue,txt) {
  const [x,y]=iso(o.x,o.y,elevation(g,o.x,o.y));
  oval(c,x,y,10,5,'#090e19',hue,2);
  line(c,x,y,x,y-16,hue,2);
  glow(c,x,y-17,18,hue,.38);
  if(txt)label(c,x,y-21,txt,hue,15);
  else poly(c,[x-6,y-19,x,y-27,x+6,y-19,x,y-11],hue,'#0a1424',1.5);
}
function mapView(c,g) {
  box(c,0,0,1280,720,'#080f1c');
  for(let k=-25;k<=26;k++) {
    line(c,0,180+k*25,1280,680+k*25,'#0e1927');
    line(c,1280,180+k*25,0,680+k*25,'#0e1927');
  }
  glow(c,650,360,600,'#206073',.28);
  for(let i=0;i<g.tiles.length;i++) block(c,i%24,i/24|0,g.tiles[i]);
  for(const v of g.portals) pin(c,g,v,'#bb96ff','◎');
  for (const v of g.items) pin(c,g,v,GOLD);
  for (const e of g.enemies) if(!e.hidden&&!e.socketBoss&&e.hp>0) pin(c,g,e,RED,e.boss?'BOSS':'');
  for (const p of g.players) if(!p.inactive) pin(c,g,p,party[p.id],'P'+(p.id+1));
  const [x,y]=iso(24,6), hue=g.cleared?MINT:RED;
  line(c,...iso(24,4),...iso(24,8),hue,4);
  line(c,x,y,x+38,y+19,hue,2);
  label(c,x+99,y+20,g.cleared?'EXIT':'LOCKED',hue,16);
  const legend=[['Low','#254352'],['Rise','#426b75'],['High','#73a19c'],['Ramp','#b89155'],['Threat',RED],['Loot',GOLD]];
  for(let i=0;i<legend.length;i++) {
    const x=112+i*97;
    poly(c,[x-10,598,x,593,x+10,598,x,603],legend[i][1],'#547989');
    label(c,x+38,598,legend[i][0],'#c9dbe4',14);
  }
  const cx=1090,cy=200;
  for(const [dx,dy,name] of [[1,-1,'N'],[1,1,'E'],[-1,1,'S'],[-1,-1,'W']]) {
    line(c,cx,cy,cx+dx*36,cy+dy*15,'#76949c',2);
    label(c,cx+dx*52,cy+dy*22,name,name==='E'?GOLD:'#99b5bd',14);
  }
  poly(c,[cx-5,cy,cx,cy-4,cx+5,cy,cx,cy+4],GOLD);
}
export function draw(ctx,g,images,map=false) {
  ctx.save();
  try {
    ctx.imageSmoothingEnabled=false;
    if(map) mapView(ctx,g);
    else scene(ctx,g,images);
  } finally { ctx.restore(); }
}
