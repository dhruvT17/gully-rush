import {buildSync} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
const {outputFiles}=buildSync({define:{'import.meta.env.PROD':'false'},entryPoints:['main.js'],loader:{'.hdr':'dataurl','.jpg':'dataurl','.png':'dataurl','.glb':'dataurl'},bundle:true,write:false,format:'iife',minify:true})
const script=outputFiles[0].text
const page=readFileSync('index.html','utf8').replace('<script type="module" src="/main.js"></script>',()=>'<script>'+script+'</script>')
if (!page.includes(script)) throw new Error('Cannot inline game module')
writeFileSync(process.argv[2] || 'Play.html',page)


