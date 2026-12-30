import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const dir = '.cloudflare-public'
const html = readFileSync('.next/server/app/index.html', 'utf8')
if (html.includes('/_next/image?') || !html.includes('Upload 3D file')) throw Error('Studio is no longer a static page')
rmSync(dir, {recursive:true,force:true})
mkdirSync(join(dir,'_next'), {recursive:true})
cpSync('.next/static',join(dir,'_next/static'),{recursive:true})
for(const file of ['cad','impeller.webp',...Array.from({length:4},(_,i)=>'part-'+i+'.webp')]){
  cpSync(join('public',file),join(dir,file),{recursive:true})
}
cpSync('app/icon.svg',join(dir,'icon.svg'))
writeFileSync(join(dir,'index.html'),html)
for(const page of ['studio','login','register','dashboard','new-order','admin','filament']){
  cpSync('.next/server/app/'+page+'.html',join(dir,page+'.html'))
}
cpSync('.next/server/pages/404.html',join(dir,'404.html'))
writeFileSync(join(dir,'_headers'),'/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n/_next/static/*\n  Cache-Control: public, max-age=31536000, immutable\n')
