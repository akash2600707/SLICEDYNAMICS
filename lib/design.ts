// Small nearest-example classifier. All inference stays on the device.
const examples = {
  TPU: 'soft rubber flexible grip shoe vibration seal bumper bend elastic gasket feet',
  NYLON: 'gear friction bearing wear hinge fatigue mechanical moving',
  PETG: 'outdoor enclosure water waterproof humid rain bracket durable impact bottle',
  ABS: 'heat hot temperature dashboard car housing',
  PLA: 'indoor prototype decor display figurine model toy cosmetic sample vase',
}
const shapes = {
  spacer:'washer spacer ring tube bushing sleeve hollow',
  cylinder:'cylinder rod pin dowel disk disc round puck',
  block:'plate block rectangle box rectangular base tile cube',
}
function classify<T extends string>(prompt:string, corpus:Record<T,string>) {
  const words=Array.from(new Set(prompt.toLowerCase().match(/[a-z]+/g)))
  let best:T|undefined, score=0
  for(const name of Object.keys(corpus) as T[]) {
    const sample=corpus[name].split(' ')
    const similarity=words.filter(w=>sample.includes(w)).length/Math.sqrt(sample.length*Math.max(1,words.length))
    if(similarity>score){best=name; score=similarity}
  }
  return best
}
export function suggest(text:string) {
  return {shape:classify(text,shapes), material:classify(text,examples),
    sizes:(text.match(/\d+(?:\.\d+)?/g)||[]).slice(0,3).map(Number)}
}
export type Shape = keyof typeof shapes
export function design(shape:Shape, a:number,b:number,h:number) {
  const bore=shape==='spacer'
  if (![a,b,h].every(n=>Number.isFinite(n)&&n>=0.4&&n<=1000) || (bore && a-b<1.6)) throw Error('Use dimensions from 0.4 to 1000 mm and at least 0.8 mm wall thickness.')
  const n=shape==='block'?4:96
  const lines=['# SliceDynamics / mm']
  for(const z of [0,h]){
    for(const radius of bore?[a/2,b/2]:[a/2]){
      for(let i=0;i<n;i++){
        const t=2*Math.PI*i/n
        const x=n===4?(i===0||i===3?-a/2:a/2):radius*Math.cos(t)
        const y=n===4?(i<2?-b/2:b/2):radius*Math.sin(t)
        lines.push('v '+[x,y,z].join(' '))
      }
    }
  }
  const stride=bore?2*n:n
  for(let i=1;i<=n;i++){
    const j=i%n+1
    lines.push('f '+[i,j,j+stride,i+stride].join(' '))
    if(bore) {
      lines.push('f '+[j+n,i+n,i+3*n,j+3*n].join(' '),
        'f '+[i,i+n,j+n,j].join(' '),'f '+[i+stride,j+stride,j+3*n,i+3*n].join(' '))
    } else if(i>1 && i<n) lines.push('f 1 '+j+' '+i,'f '+[1+n,i+n,j+n].join(' '))
  }
  return lines.join('\n')
}
