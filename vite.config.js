import {readFile} from 'node:fs/promises'
import {basename} from 'node:path'
import {gzipSync} from 'node:zlib'
import sharp from 'sharp'

// Preserve editable originals. Only the web build ships compressed assets.
export default {
  plugins:[{
    name:'ride-assets',
    apply:'build',
    enforce:'pre',
    async load(id){
      const [path,query]=id.split('?')
      if(query!=='url')return
      const mesh=path.endsWith('.glb')
      if(!mesh && !path.endsWith('.jpg'))return
      const name=basename(path)+(mesh?'.gz':'.webp')
      const source=mesh
        ? gzipSync(await readFile(path),{level:9})
        : await sharp(path).webp({quality:path.includes('_normal')?91:83}).toBuffer()
      const ref=this.emitFile({type:'asset',name,source})
      return 'export default import.meta.ROLLUP_FILE_URL_'+ref
    }
  }]
}
