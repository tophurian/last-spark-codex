// Packaged by stamp.mjs. Startup needs no additional module, manifest or
// sprite downloads. Later live updates still use the individual files.
import '../peerjs.min.js'
import {begin} from '../app.js'
import * as R from '../rules.js'
import * as W from '../world.js'
import * as U from '../menus.js'
import css from '../style.css'
import info from '../version.json'

export async function start(){
  if(!getComputedStyle(document.documentElement).getPropertyValue('--gold')){
    const style=document.createElement('style')
    style.textContent=css
    document.head.append(style)
  }
  const images={}
  const pngs=__SPARK_PNGS__
  await Promise.all(Object.keys(info.sprites).map(async name=>{
    const bytes=Uint8Array.from(atob(pngs[name]),c=>c.charCodeAt(0))
    const img=new Image()
    // Small object URLs work for both canvas and HUD. The fragment preserves
    // weapon-specific icon styling without embedding PNG data into the DOM.
    img.src=URL.createObjectURL(new Blob([bytes],{type:'image/png'}))+'#'+name
    await img.decode()
    images[name]=img
  }))
  await begin({R,W,U,images,info})
}
