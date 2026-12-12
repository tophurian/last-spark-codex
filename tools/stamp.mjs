import {readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const hash=f=>createHash('sha256').update(readFileSync(f)).digest('hex').slice(0,12)
const sprites=Object.fromEntries(readdirSync('sprites').filter(f=>f.endsWith('.png')).sort().map(f=>[f.slice(0,-4),hash('sprites/'+f)]))
const files=Object.fromEntries(['rules','world','menus'].map(k=>[k,hash(k+'.js')]))
const id=createHash('sha256').update(JSON.stringify([files,sprites, ...['index.html','app.js','art.js','input.js','network.js','engine.js','style.css'].map(hash)])).digest('hex').slice(0,7)
writeFileSync('version.json',JSON.stringify({id,note:process.argv.slice(2).join(' ')||'Last Spark',...files,sprites},null,2)+'\n')
console.log('Build',id)
