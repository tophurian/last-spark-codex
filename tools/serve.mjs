import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname} from 'node:path'
const types={'.js':'text/javascript','.html':'text/html','.png':'image/png','.css':'text/css','.woff2':'font/woff2','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml'}
export function serve(port=0){
  return new Promise(resolve=>{
    const server=createServer(async(req,res)=>{
      let name=new URL(req.url,'http://localhost').pathname.replace(/^\/last-spark-codex\//,'/').slice(1)||'index.html'
      try{
        if(!/^[a-z0-9_/.-]+$/i.test(name)||name.includes('..')||!types[extname(name)])throw Error()
        const data=await readFile(new URL('../'+name,import.meta.url))
        res.writeHead(200,{'Content-Type':types[extname(name)],'Cache-Control':'no-store'});res.end(data)
      }catch{res.writeHead(404);res.end()}
    }).listen(port,'127.0.0.1',()=>resolve(server))
  })
}
if(process.argv[1]?.endsWith('serve.mjs')){
  const s=await serve(48838)
  console.log('Play at http://127.0.0.1:'+s.address().port+'/last-spark-codex/')
}
