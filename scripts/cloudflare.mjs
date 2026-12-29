import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const origin = new URL(process.env.PORTAL_ORIGIN?.trim() || 'https://slicedynamics.vercel.app')
if (origin.protocol !== 'https:' || origin.href !== origin.origin + '/' || origin.username || origin.password) {
  throw Error('Set PORTAL_ORIGIN to the existing HTTPS portal origin without a path.')
}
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
const studio = readFileSync('.next/server/app/guest.html','utf8')
if(!studio.includes('Guest preview')||!studio.includes('Mounting plate')) throw Error('Missing guest editor')
writeFileSync(join(dir,'studio.html'),studio)
cpSync('.next/server/pages/404.html',join(dir,'404.html'))
writeFileSync(join(dir,'_redirects'),['login','admin','dashboard','register','new-order'].map(route =>
  '/'+route+' '+origin.origin+'/'+route+' 302').join('\n')+'\n')
writeFileSync(join(dir,'_headers'),'/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n/_next/static/*\n  Cache-Control: public, max-age=31536000, immutable\n')
