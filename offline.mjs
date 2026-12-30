import {buildSync} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
const {outputFiles}=buildSync({entryPoints:['main.js'],bundle:true,write:false,format:'iife',minify:true})
const script=outputFiles[0].text
const page=readFileSync('index.html','utf8').replace('<script type=module src="/main.js"></script>',()=>'<script>'+script+'</script>')
writeFileSync(process.argv[2] || 'Play.html',page)
