// Last Spark · four-pose pixel rigs. Run with Node 22. No input images.
// Every frame is assembled from the silhouette out, with limbs ordered by depth.
import {deflateSync,crc32} from 'node:zlib'
import {mkdirSync,writeFileSync} from 'node:fs'
const dir = new URL('../sprites/',import.meta.url)
mkdirSync(dir,{recursive:true})
function png(pixels,w,h){
  const u32=n=>{const b=Buffer.alloc(4);b.writeUInt32BE(n);return b}
  function chunk(type,data){
    const section=Buffer.concat([Buffer.from(type),data])
    return Buffer.concat([u32(data.length),section,u32(crc32(section))])
  }
  const raw=Buffer.alloc(h*(1+w*4))
  pixels.forEach((c,i)=>raw.writeUInt32BE(c ? c*256+255 : 0, i*4+1+Math.floor(i/w)))
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),
    chunk('IHDR',Buffer.concat([u32(w),u32(h),Buffer.from([8,6,0,0,0])])),
    chunk('IDAT',deflateSync(raw,{level:9})),chunk('IEND',Buffer.alloc(0))])
}

const {sin,cos,PI,abs,round,sqrt,max,min}=Math
const palette=s=>s.split(' ').map(v=>parseInt(v,16))
const [ink,shadow,dim,ivory,white]=palette('100f23 242039 43314b ffedbf fffce4')
const gold=palette('612c2c a55a26 e28c32 f7c658 fff3a5')
const leather=palette('321e2c 653334 a45432 d78348 eebb71')
const red=palette('661b35 a5273d e54838 ff7141 ffb358')
const aqua=palette('10324c 115465 0a8581 28bfa3 91f4c3')
const blue=palette('16295a 1c5997 0b9fda 57e9ff dffeff')
const violet=palette('28143e 452260 7442b5 a76af0 e4b9ff')
const flame=palette('541451 ad2393 e84ddb ff94fd ffe1ff')
const green=palette('13333c 276347 449548 8ccd46 d8f574')
const copper=palette('402132 7b3e36 bc6336 ed9642 ffd581')
const bronze=palette('2a1e31 5e3841 915335 c68145 f9bf70')
const hair=palette('301c2b 512633 7f382a a64e2c d87a39')
const skin=palette('793039 b45a40 e58c58 f4b976 ffe1a1')
let pixels, ox, oy, mirror
function dot(x,y,c){
  x=round(ox+x);y=round(oy+y)
  if(x>=0&&y>=0&&x<64&&y<64)pixels[y*64+(mirror?63-x:x)]=c
}
function rect(x,y,w,h,c){
  for(let j=0;j<h;j++)for(let i=0;i<w;i++)dot(x+i,y+j,c)
}
function disc(x,y,w,h,c){
  for(let j=-h;j<=h;j++){
    const dx=Math.floor((w+.25)*sqrt(1-(j/(h+.3))**2))
    rect(x-dx,y+j,dx*2+1,1,c)
  }
}
function line(x1,y1,x2,y2,r,c){
  const count=max(1,Math.ceil(max(abs(x2-x1),abs(y2-y1))))
  for(let i=0;i<=count;i++){
    const q=i/count, x=x1+(x2-x1)*q,y=y1+(y2-y1)*q
    if (r)disc(x,y,r,r,c);else dot(x,y,c)
  }
}
function path(c,r,...xy){
  for(let i=2;i<xy.length;i+=2)line(xy[i-2],xy[i-1],xy[i],xy[i+1],r,c)
}
function poly(c,...a){
  const ys=a.filter((_,i)=>i%2)
  for(let y=Math.floor(min(...ys));y<=max(...ys);y++){
    let cut=[]
    for(let i=0;i<a.length;i+=2){
      const j=(i+2)%a.length, dy=a[j+1]-a[i+1]
      if((a[i+1]>y)!==(a[j+1]>y))cut.push(a[i]+(a[j]-a[i])*(y-a[i+1])/dy)
    }
    cut.sort((l,r)=>l-r)
    for(let i=0;i<cut.length;i+=2)rect(round(cut[i]),y,round(cut[i+1])-round(cut[i])+1,1,c)
  }
}
function gem(x,y,r,c){
  disc(x,y,r,r,ink)
  disc(x,y,r-1,r-1,c[0])
  if(r>2)disc(x,y,r-2,r-2,c[2])
  disc(x,y-1,max(0,r-3),max(0,r-3),c[3]);rect(x-1,y-1,2,1,c[4])
}
function glint(x,y,c,r=2){
  rect(x-r,y,2*r+1,1,c);rect(x,y-r,1,2*r+1,c);dot(x,y,white)
}
function at(x,y,fn){
  ox+=x;oy+=y;fn();ox-=x;oy-=y
}

// Local forward and body lateral vectors, compressed along the floor plane.
function pose(dir,act,f){
  const d=dir>4?8-dir:dir
  const F=sin(PI*d/4), S=cos(PI*d/4)
  const walk=act==='walk', hurt=act==='hurt', fall=act==='defeat', jump=act==='jump'
  const idle=act==='idle',cast=act==='cast', slash=act==='slash', shoot=act==='shoot',thrust=act==='thrust'
  const k=[-1,0,1,0][f]
  const swing=walk?k:0
  const bounce=walk?[0,-2,0,-2][f]:idle?[0,-1,-1,0][f]:jump?[2,-2,-3,2][f]:0
  const lean=walk?2:fall?[1,2,4,6][f]:hurt?[-2,-4,-2,-1][f]:cast?[-1,-2,1,0][f]:
    shoot?[0,-2,-3,0][f]:thrust?[-1,1,4,2][f]:slash?[-1,1,3,1][f]:0
  const sink=fall?[0,3,7,10][f]:hurt?[1,2,1,0][f]:0
  const bob=bounce+sink
  return {d,f,F,S,walk,hurt,fall,jump,idle,cast,slash,shoot,thrust,k,swing,bob,sink,lean}
}

function eyes(s,y,kind){
  const {d,hurt,fall,f}=s
  if(d>=3)return
  const xs=d===0?[-5,5]:d===1?[0,8]:[7]
  const blink=(hurt&&f===1)||(fall&&f>1)
  for(const x of xs){
    if(blink){path(ink,1,x-2,y,x+2,y+1);continue}
    if(kind==='mage'){
      const q=(d===0?x>0:x===8)?1:-1
      line(x-2*q,y+1,x+2*q,y-1,2,flame[0]);line(x-2*q,y+1,x+2*q,y-1,1,flame[2])
      line(x-1*q,y+1,x+2*q,y-1,0,flame[4]);dot(x,y,white);continue
    }
    const size=kind==='cactus'?2:1
    disc(x,y,size+1,3,ink);rect(x-1,y-2,2,2,white)
    rect(x,y+2,size+1,1,kind==='scout'?aqua[1]:leather[2])
    if(kind==='scout'){
      const q=(d===0?x>0:x===8)?1:-1
      path(hair[0],0,x+2*q,y-4,x-2*q,y-3)
      rect(x-1,y+2,3,1,aqua[2])
    }
  }
}
function adventurer(s){
  const {d,S,f,walk}=s
  disc(-1,-1,14,12,ink)
  disc(-1,-1,13,11,hair[0])
  // Lower face and sunlit ears
  if(d<=2){
    const x=[0,4,6][d],w=[11,10,8][d]
    disc(x,3,w,8,ink);disc(x,3,w-1,7,skin[1]);disc(x,4,w-2,6,skin[2])
    disc(x,4,w-3,5,skin[3])
    if(d===2){rect(13,4,2,2,skin[2]);rect(13,3,2,1,skin[4])}
    if(!d)disc(11,4,2,2,skin[2])
    const ear=[-11,-6,-1][d]
    disc(ear,4,3,3,hair[0]);disc(ear,4,2,2,skin[2]);rect(ear-1,3,2,1,skin[4]);rect(ear,6,2,2,gold[3])
    eyes(s,4,'scout')
    rect(2*d,8,3,1,hair[0]);dot(2*d+3,7,skin[1])
    rect(x-8,7,3,1,skin[2])
    if(!d)rect(6,7,3,1,skin[2])
  }
  // Windblown locks, with the fringe swept away from the leading eye.
  path(ink,1,-12,-1,-16,-5,-11,-6,-14,-10,-6,-10,-3,-15,0,-12,7,-14,6,-10,13,-8,11,-6,15,-3,13,-1)
  poly(hair[1],-12,0,-16,-5,-11,-6,-14,-10,-6,-10,-3,-15,0,-12,7,-14,6,-10,13,-8,11,-6,15,-3,11,1)
  poly(hair[2],-13,-4,-9,-6,-11,-8,-6,-8,-3,-12,-1,-10,5,-12,4,-8,11,-8,8,-6,12,-4,7,-5,5,-2,-3,-4,-8,-2)
  poly(hair[3],-10,-7,-6,-7,-4,-10,-4,-7,0,-8,3,-10,1,-6,6,-7,3,-5,-5,-5)
  rect(-7,-7,3,1,hair[4]);rect(-3,-8,2,1,hair[4])
  path(gold[3],0,-12,-9,-7,-9,-4,-13);rect(-14,-5,3,1,gold[2])
  if(d<=2){
    const x=[-8,-4,2][d]
    poly(hair[1],-12,-5,13,-4,11,2,8,-1,4,-3,2,1,-1,-1,x+1,0,x-1,6,x-4,0,-12,1)
    poly(hair[2],x-4,-5,9,-5,13,-3,8,-3,6,-2,1,-4,0,0,-2,-3,x+1,-1,x-1,3,x-1,-2)
    path(hair[3],0,x-1,-4,x+2,-5,x+4,-4)
    if(d===0)poly(hair[1],10,-2,13,-1,11,6,9,3)
  } else {
    poly(hair[1],-13,-3,12,-3,11,7,8,6,7,10,4,8,1,11,-3,7,-5,9,-10,6)
    poly(hair[2],-11,-4,9,-5,9,2,6,0,5,4,2,1,-3,5,-5,1,-8,3)
    if(d===3)disc(8,5,2,2,skin[2])
  }
  poly(hair[1],-11,-4,-13,4,-17,1,-14,1,-16,-2)
}

function rift(s){
  const {d,f}=s
  poly(ink,-15,3,-12,-8,-4,-15,4,-16,11,-10,15,-2,16,10,6,13,-9,13,-16,9)
  poly(violet[1],-13,3,-11,-7,-4,-13,4,-14,10,-9,13,-2,14,9,6,11,-9,11,-14,8)
  poly(violet[2],-13,3,-11,-7,-4,-13,4,-14,10,-9,10,-5,2,-3,-9,6,-12,8)
  poly(violet[3],-11,-5,-4,-12,3,-13,7,-9,-2,-11,-7,-6,-11,0)
  path(violet[4],0,-8,-8,-4,-12,-1,-12)
  if(d<3){
    const m=[0,4,9][d]
    poly(gold[3],m-12,8,m-10,0,m,-7,12,-2,14,8,m+2,12)
    poly(ink,m-11,9,m-8,1,m,-5,11,-1,14,7,m+2,11)
    if(!d)poly(violet[0],-8,5,0,8,8,5,4,10,-3,10)
    eyes(s,4,'mage')
    path(violet[3],0,m-12,6,m-11,0,m-2,-7)
    gem(m,-6,3,gold)
    dot(m,-6,flame[2])
    path(gold[2],0,m-13,3,m-12,9,m-11,10)
  } else {
    const x=d===3?-4:0
    poly(violet[0],-12,3,x,7,12,1,12,4,x,10,-12,6)
    path(gold[3],0,x-8,-3,x-5,1,x,4,x+6,1,x+8,-3)
    gem(x,-2,4,flame)
    glint(x,-2,gold[4],2)
  }
  rect(-12,9,3,3,gold[2]);rect(-12,9,2,1,gold[4])
  if(s.idle)glint(-10+f,-4-f,flame[4],f===2?2:1)
}
function cactus(s){
  const {d,f,k}=s
  disc(0,-3,13,10,ink);rect(-13,-3,27,11,ink)
  disc(0,6,13,7,ink);rect(-11,-2,23,11,green[1]);disc(0,-3,11,8,green[1]);disc(0,6,11,5,green[1])
  disc(-2,-3,9,8,green[2]);rect(-10,-3,18,12,green[2])
  disc(-3,-5,7,5,green[3]);rect(-9,-5,10,12,green[3])
  for(let i=-2;i<=2;i++){
    const x=i*5+(d%2?2:0)
    if(x>10)continue
    const y=-10+abs(i)*2
    path(i<1?green[2]:green[1],0,x-sign(x)*2,y,x,y+4,x,8)
    for(let j=0;j<3;j++)rect(x-1,y+2+j*5,1,2,i<0?green[4]:green[3])
  }
  for(const [x,y] of [[-11,1],[-11,-6],[11,-3],[11,6],[6,-9]]){
    const dx=sign(x)
    path(gold[4],0,x,y,x+dx*3,y-2)
  }
  eyes(s,3,'cactus')
  if(d<3){
    const x=[0,4,10][d]
    if(d<2){
      path(green[0],1,x-2,6,x-1,7,x+1,7,x+2,6)
      rect(x-2,6,4,1,white)
    }
    rect(x-9,6,3,1,red[3]);if(!d)rect(x+6,6,3,1,red[3])
  }
  // The bloom tips against each step.
  const x=[-7,-5,-3,3,7][d]+k,y=-10+(s.idle&&f===1?-1:0)
  for(let i=0;i<5;i++) {
    const a=i*PI*2/5-.32,xx=x+round(4*cos(a)),yy=y+round(3*sin(a))
    disc(xx,yy,3,3,red[0]);disc(xx,yy,2,2,red[2]);rect(xx-1,yy-2,3,1,red[3])
  }
  gem(x,y,3,gold)
}
const sign=n=>n<0?-1:1
function armadillo(s){
  const {d,f}=s
  const plate=(x,y,rx,ry)=>{
    disc(x,y,rx,ry,ink);disc(x,y,rx-1,ry-1,copper[1])
    disc(x-1,y-1,rx-2,ry-2,copper[2])
    path(copper[3],1,x-rx+3,y-1,x-2,y-ry+2,x+2,y-ry+2)
    rect(x-4,y-ry+2,3,1,copper[4])
  }
  for(const i of [1,-1]){
    if(i>0&&d===2)continue
    at(i*8+(d===2?-2:0),-8,()=>{
      const j=s.walk?i*s.k:0
      line(0,3,i*3,-4+j,4,ink)
      line(0,3,i*3,-4+j,3,copper[2]);line(0,2,i*3,-3+j,2,copper[0])
      rect(i*3-1,-6+j,3,1,copper[4])
      rect(i*3-1,-4+j,3,5,red[1]);rect(i*3-1,-3+j,2,3,red[3])
    })
  }
  disc(0,0,14,12,ink);disc(0,0,12,11,copper[1])
  if(d<=2){
    const x=[0,3,5][d]
    disc(x,3,11,9,copper[2]);disc(x-1,5,10,6,skin[3]);disc(x,3,10,5,copper[3])
    eyes(s,3,'beast')
    const m=[0,6,12][d]
    disc(m,8,6,4,copper[0]);disc(m,8,5,3,skin[3]);disc(m,7,5,2,skin[4])
    disc(m+(d===2?3:0),6,3,2,ink);rect(m-1+(d===2?3:0),5,2,1,dim)
    if(d!==2)path(leather[0],0,m,8,m,9,m-2,9)
  }
  const n=d<=2?1:3
  for(let j=n-1;j>=0;j--){
    const x=[0,2,3,1,0][d]
    plate(x,-5+j*5,11-j,6)
    path(copper[1],0,x-5,-4+j*5,x,-2+j*5,x+5,-4+j*5)
  }
}

function rig(hero,s){
  const {d,f,F,S,lean,bob,k,walk,idle,jump,hurt,fall,sink,slash,thrust,cast,shoot,swing}=s
  const mage=hero==='portal', plant=hero==='cactus', beast=hero==='armadillo'
  const coat=mage?violet:plant?green:beast?copper:aqua
  const cloth=beast?aqua:mage?violet:red
  const front=d<=2
  // Local origin is the belt buckle. Legs use stance, knee lift and a separate foot plant.
  const dx=round(lean*F), dy=bob+round(lean*S*.45)
  const wide=beast?2:0
  function leg(q){
    const stride=swing*q*7
    const lift=walk&&((q===1&&f===1)||(q===-1&&f===3))?4:0
    const step=jump?[1,4,7,2][f]:0
    const x=q*(5+wide)*S+stride*F+(jump?q*3:0)+q*(fall?sink*.4:0)
    const y=13+stride*S*.52-q*F*2-lift-step
    const gx=round(x*.7+F*(jump?4:1)),gy=round(y-5)
    line(q*4*S,dy+2,gx,gy,4,ink)
    line(q*4*S,dy+2,gx,gy,3,shadow)
    line(gx,gy,x,y,4,ink)
    line(gx,gy,x,y,3,leather[1])
    const toe=round(x+F*2),w=4+round(F)
    disc(toe,y,w,3,ink);disc(toe,y-1,w-1,2,leather[2])
    rect(toe-2,y-2,4,1,leather[3])
    rect(gx-3,gy-1,7,3,leather[0]);rect(gx-3,gy-1,7,1,leather[3])
    rect(gx-(front?1:2),gy-1,2,2,gold[2])
  }
  leg(1);leg(-1)
  at(dx,dy,()=>{
    if(beast){
      // Armored tail, reaching out opposite the stride.
      for(let i=5;i>=1;i--){
        const x=-F*i*3+swing*i*.5,y=-S*i*1.3+i
        disc(x,y,7-i,5-(i>>1),ink)
        disc(x,y,6-i,4-(i>>1),copper[1]);rect(x-2,y-2,3,1,copper[3])
      }
    }
    if(mage){
      poly(ink,-8,-8,7,-7,14,9,7,7,4,10,-2,8,-13,10,-18-swing,9)
      poly(violet[1],-8,-7,6,-6,11,7,7,5,4,9,-2,6,-14,9)
      poly(violet[2],-8,-7,-6,-4,-10,6,-15,8)
      path(gold[2],0,-15,8,-3,5,4,8,7,5,11,7)
    }
    if(!plant&&!mage){
      const wave=idle?k:2*k
      const end=-18-(walk?5:0)
      at(-6,-10,()=>{
        poly(ink,-1,-4,end-1,-6+wave,end+3,-2+wave,end-2,2+wave,-11,2+wave,-3,5,3,1)
        poly(cloth[1],-1,-3,end+2,-4+wave,end+5,-2+wave,end+1,1+wave,-10,1+wave,-3,4,3,1)
        path(cloth[2],1,-2,0,-10,-1+wave,end+5,-2+wave)
        path(cloth[3],0,-5,-2,-10,-3+wave,end+3,-4+wave)
      })
    }
    // Shoulders and hands rotate in a shallow perspective plane.
    function arm(q){
      const length=plant?12:10
      let side=q*(length+wide), lead=-q*swing*6, height=0
      if(plant){side*=1.3;height=-10-k*q}
      if(jump){side=q*16;height=[0,-7,-10,0][f]}
      if(hurt){side=q*14;height=[-4,-7,-3,-1][f]}
      if(fall){side=q*12;height=3;lead=4}
      const main=q===-1
      if(main && slash) {
        side=[-14,-7,8,12][f];lead=[-4,10,12,5][f];height=[-13,-7,-3,0][f]
      }
      if(thrust||shoot){
        if(main||shoot){
          side=q*(shoot?5:3);lead=thrust?[2,10,17,8][f]:[11,15,9,7][f];height=-5
        }else lead=-5
      }
      if(cast){
        side=q*[10,16,10,8][f];lead=[2,5,8,4][f];height=[-3,-16,-10,-4][f]
      }
      const sx=q*(7+wide)*S, sy=-8-q*3*F
      const hx=side*S+lead*F,hy=height+lead*S*.65-q*3*F-1
      let ex=(sx+hx)*.5+q*S*3,ey=(sy+hy)*.5+3
      if(plant&&!fall){
        ex=hx;ey=hy+5
      }
      const sleeve=plant?green:beast?copper:mage?violet:leather
      line(sx,sy,ex,ey,5,ink);line(ex,ey,hx,hy,4,ink)
      line(sx,sy,ex,ey,3,sleeve[1]);line(ex,ey,hx,hy,3,sleeve[2])
      line(ex-1,ey-1,hx-1,hy-1,1,sleeve[3])
      if(plant){
        path(green[3],0,ex-2,ey,hx-2,hy-2)
        path(gold[4],0,hx,hy-2,hx-1,hy-5);path(gold[4],0,hx+q*2,hy+1,hx+q*5,hy-1)
        dot(ex+1,ey+1,gold[4]);dot(hx-1,hy-2,green[4])
      }else{
        disc(sx,sy,5,4,ink);disc(sx,sy,4,3,sleeve[1])
        disc(sx-1,sy-1,3,2,sleeve[2]);path(gold[3],0,sx-4,sy,sx,sy+2,sx+4,sy)
        rect(sx-2,sy-3,3,1,sleeve[4])
        disc(hx,hy,4,4,ink);disc(hx,hy,3,3,mage?violet[1]:leather[1])
        rect(hx-2,hy-2,4,2,mage?violet[3]:leather[3])
        rect(hx-1,hy+1,3,1,leather[2])
        dot(hx-2,hy-2,ivory)
      }
      if(cast&&f!==3)glint(hx,hy-4,mage?flame[3]:blue[3],f===2?4:2)
    }
    arm(1)
    if(d>=3)arm(-1)
    const w=9+wide
    poly(ink,-w,-9,-w+3,-12,w-2,-12,w,-8,w,2,w+2,6,0,8,-w-2,6,-w,1)
    poly(coat[1],-w+1,-8,w-1,-9,w-2,1,w,5,0,6,-w,4,-w+2,0)
    poly(coat[2],-w+2,-9,w-3,-10,w-5,0,w-2,3,-3,5,-w+1,4,-w+3,0)
    path(coat[3],0,-w+2,-8,-w+3,-2,-w+1,3)
    if(plant){
      for(let i=-5;i<=5;i+=5){
        line(i,-7,i,4,1,green[1]);path(green[3],0,i-1,-6,i-1,3)
        rect(i,0,1,2,gold[4])
      }
      line(-8,3,-12,1,0,gold[4]);line(7,2,11,0,0,gold[4])
    } else if(mage){
      path(violet[3],1,-3,-7,-6,4,-7,6)
      path(gold[2],0,-2,-7,-4,5,-5,6)
      path(gold[2],0,1,-7,4,4,4,7)
      path(violet[3],0,-6,4,-8,6)
    } else {
      if(beast&&front) {
        disc(3*F,-2,6,7,skin[3]);path(copper[2],0,-3,-2,2,0,7,-2)
      }
      path(leather[0],2,-6,-10,5,-1)
      path(leather[2],1,-6,-10,5,-1)
      rect(-w,0,2*w+1,4,ink);rect(-w+1,0,2*w,3,leather[1])
      rect(-w+1,0,2*w-1,1,leather[3])
      const b=round(F*6)
      rect(b-3,0,6,4,gold[1]);rect(b-2,0,5,3,gold[3]);rect(b-1,1,3,1,leather[1])
      if(!front){
        if(beast)for(let i=1;i>=0;i--){
          disc(-1,i*5-5,10,6,ink);disc(-1,i*5-5,9,5,copper[2])
          path(copper[3],1,-8,i*5-5,-2,i*5-8,6,i*5-6)
        }
        else{
          rect(-6,-9,12,11,ink);rect(-5,-9,10,10,leather[1])
          rect(-5,-8,10,4,leather[2]);rect(-2,-5,3,3,gold[3])
        }
      }
    }
    if(d<3)arm(-1)
    // Mantle and scarf clasp
    poly(ink,-12,-11,-5,-14,11,-12,11,-7,3,-3,-6,-6,-11,-7)
    poly(cloth[1],-11,-11,-5,-13,10,-12,9,-8,3,-4,-6,-7,-10,-8)
    path(cloth[2],1,-9,-11,-3,-9,4,-8,9,-10)
    path(cloth[3],0,-10,-12,-5,-10,4,-9,8,-10)
    if(mage){
      path(gold[3],0,-11,-10,-6,-7,0,-5,5,-7,10,-8)
      gem(round(F*6),-6,3,flame)
    }
    const head={adventurer,portal:rift,cactus,armadillo}[hero]
    const dip=fall?[0,1,3,5][f]:hurt?1:idle?[0,0,1,1][f]:0
    const headY=-20+dip+round(lean*S*.23)
    at(round(lean*F*.35),max(headY,19-oy),()=>head(s))
  })
}

function guardian(s){
  const {d,f,F,S,walk,k,bob,swing,hurt,fall,lean,jump,cast,slash,thrust,shoot,idle}=s
  const heading=(2-d)*PI/4
  const lift=round(bob*.65+(jump?[-1,-2,-2,-1][f]:0)+(cast?[-1,-2,0,1][f]:0))
  const bx=round(lean*F), by=lift+round(lean*S*.35)
  let legs=[]
  // Two alternating sets of four feet. Each leg has a socket, a knee and a sharp toe.
  for(let i=0;i<8;i++){
    const q=i%2?1:-1, a=i*PI/4+PI/8+heading
    const x=cos(a),y=sin(a)
    const phase=walk?((f+(q>0?2:0))%4):0
    const toe=phase===1?5:0
    const span=jump?22:fall?27:28
    const raise=jump?[1,6,9,0][f]:cast?[1,6,3,0][f]:hurt?[1,4,0,2][f]:idle&&i%4===f?1:0
    const lunge=cos(a-heading)>.5?(thrust?[1,3,7,1]:shoot?[2,5,-3,0]:slash?[-2,5,7,3]:[0,0,0,0])[f]:0
    const cap=n=>min(27,max(-26,n))
    const spread=y>.5?sign(x)*max(0,1-abs(x)*1.5):0
    const ax=bx+x*12+spread*10,ay=by+4+y*12
    const kx=cap(x*23+F*(swing*q*2+lunge)+spread*13)
    const ky=max(-23,y*16-5-toe*.5+lift*.5-raise*(y>.5?.36:1))
    const tx=cap(x*span+F*(swing*q*4+lunge)+spread*11),ty=y*16+9+S*(swing*q*3+lunge)-toe-raise
    legs.push({y,draw(){
      path(ink,4,ax,ay,kx,ky)
      path(ink,3,kx,ky,tx,ty-4)
      path(bronze[1],2,ax,ay,kx,ky)
      path(bronze[3],1,ax,ay-1,kx,ky-1)
      disc(kx,ky,4,4,ink);disc(kx,ky,3,3,bronze[2]);rect(kx-2,ky-2,4,2,gold[3])
      rect(kx-2,ky-2,2,1,gold[4])
      poly(ink,kx-4,ky+1,kx+4,ky+1,tx+3,ty-4,tx,ty+1,tx-3,ty-4)
      poly(bronze[2],kx-2,ky+2,kx+2,ky+2,tx+1,ty-4,tx,ty-1,tx-1,ty-4)
      line(kx-1,ky+3,tx,ty-4,0,bronze[4])
      dot(kx,ky+2,blue[3])
    }})
  }
  legs.sort((a,b)=>a.y-b.y)
  for(const l of legs)if(l.y<.5)l.draw()
  at(bx,by-2,()=>{
    disc(0,0,19,17,ink);disc(0,0,17,15,bronze[0])
    disc(0,-3,17,13,bronze[1]);disc(0,-5,16,11,bronze[2])
    disc(-1,-8,14,8,bronze[3]);disc(-3,-10,10,5,bronze[4])
    for(let i=-2;i<=2;i++){
      const a=i*PI*.38+.32*heading
      const x=round(cos(a)*17),y=round(sin(a)*11-4)
      path(bronze[0],1,0,-6,x*.65,y*.65-2,x,y)
      path(gold[2],0,0,-7,x*.65,y*.65-3,x,y-1)
    }
    // Luminous fractures between old bronze plates.
    for(const q of [-1,1]){
      const pts=[q*5,-13,q*7,-9,q*6,-6,q*13,-4,q*12,-1,q*16,1]
      path(blue[1],1,...pts);path(blue[3],0,...pts)
      dot(q*7,-9,white);dot(q*13,-4,white)
    }
    gem(-1,-10,4,bronze)
    if(d>=3) {
      const x=d===3?-5:0
      for(let i=0;i<3;i++){
        path(ink,1,x-6+i,2+i*4,x,4+i*4,x+6-i,2+i*4)
        path(i===f?blue[4]:blue[2],0,x-5+i,2+i*4,x,4+i*4,x+5-i,2+i*4)
      }
      if(d===3)gem(13,-3,5,blue)
    }else{
      const x=round(F*11),y=round(S*4)
      for(const q of [-1,1]){
        if(q===1&&d===2)continue
        const a=heading+q*1.06
        gem(round(15*cos(a)),round(8*sin(a)),5,blue)
      }
      disc(x,y,10,10,ink);disc(x,y,9,9,bronze[1]);disc(x,y-1,8,8,bronze[3])
      path(gold[4],1,x-7,y-4,x-3,y-8,x+2,y-8)
      disc(x,y,7,7,ink)
      const lens=hurt?red:blue
      if(fall&&f>1)rect(x-4,y,9,2,blue[1])
      else {
        disc(x,y,6,6,lens[0]);disc(x,y,5,5,lens[1])
        disc(x+F,y+1,4,4,lens[2]);disc(x+F,y+1,3,3,lens[3])
        disc(x+F,y-1,2,2,lens[1]);rect(x+1,y-3,3,3,white)
        glint(x-2,y+3,lens[4],cast?[2,4,5,1][f]:idle&&f===2?2:1)
      }
    }
  })
  for(const l of legs)if(l.y>=.5)l.draw()
}
function roll(s){
  const {f,F,S}=s
  disc(0,0,21,21,ink);disc(0,0,19,19,copper[1]);disc(-2,-2,17,17,copper[2])
  for(let i=0;i<7;i++){
    const a=2*PI*(i+.25*f)/7-.45*F-.17*S
    const pt=(r,t)=>[round(r*cos(t)),round(r*sin(t))]
    const points=[...pt(19,a),...pt(14,a+.1),...pt(10,a+.54),...pt(6,a+.66)]
    path(copper[0],1,...points)
    path(copper[3],1,...pt(18,a+.14),...pt(13,a+.45),...pt(10,a+.82))
    path(copper[4],0,...pt(17,a+.16),...pt(13,a+.48))
  }
  gem(0,0,7,copper);gem(0,0,4,aqua);glint(-12,-13,gold[4])
}

function draw(hero,act,d,f){
  pixels=new Uint32Array(64*64)
  mirror=d>0&&d<4;ox=31;oy=hero==='guardian'||act==='ball'?30:39
  const s=pose(d,act,f)
  if(hero==='guardian')guardian(s)
  else if(act==='ball')roll(s)
  else rig(hero,s)
  // Unify the contours, including the thin scarf, hair tufts and jewelry.
  const result=pixels.slice()
  for(let y=1;y<63;y++)for(let x=1;x<63;x++){
    const i=x+64*y,c=pixels[i]
    if(!c&&(pixels[i-1]||pixels[i+1]||pixels[i-64]||pixels[i+64]))result[i]=ink
    if(c&&act==='hurt'&&f===0&&c!==ink){
      result[i]=(min(255,(c>>16)+65)<<16)|(min(255,(c>>8&255)+18)<<8)|min(255,(c&255)+25)
    }
  }
  return result
}
const actors=['adventurer','guardian','portal','cactus','armadillo']
for(const hero of actors){
  const states=['walk','idle','jump','slash','thrust','shoot','cast','hurt','defeat']
  if(hero==='armadillo')states.push('ball')
  for(const act of states){
    const sheet=new Uint32Array(256*512)
    for(let d=0;d<8;d++)for(let f=0;f<4;f++){
      const cell=draw(hero,act,d,f)
      for(let y=0;y<64;y++)sheet.set(cell.subarray(y*64,y*64+64),(y+64*d)*256+64*f)
    }
    const name='sheet_'+hero+(act==='walk'?'':'_'+act)+'.png'
    writeFileSync(new URL(name,dir),png(sheet,256,512))
  }
}
