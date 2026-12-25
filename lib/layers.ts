// Intersect each triangle with horizontal mid-layer planes. Ignore triangles
// on the build plate when measuring downward-facing area.
export function layers(p:Float32Array, scale:number, step:number) {
  let low=Infinity, high=-Infinity, area=0, risky=0, work=0
  for(let i=2;i<p.length;i+=3){low=Math.min(low,p[i]);high=Math.max(high,p[i])}
  const height=(high-low)*scale
  const count=Math.ceil(height/step)
  if(!Number.isFinite(count)||count<1||count>5000) return null
  const lengths=new Float64Array(count)
  const danger=new Uint8Array(p.length/9)
  for(let i=0;i<p.length;i+=9) {
    const x=p[i],y=p[i+1],z=p[i+2]
    const u=p[i+3]-x,v=p[i+4]-y,w=p[i+5]-z
    const a=p[i+6]-x,b=p[i+7]-y,c=p[i+8]-z
    const nz=u*b-v*a
    const mag=Math.hypot(v*c-w*b,w*a-u*c,nz)
    area+=mag
    const top=z+Math.max(0,w,c)-low
    if(nz < -Math.SQRT1_2*mag && top*scale>0.001){risky+=mag;danger[i/9]=1}
    const start=Math.max(0,Math.ceil((z+Math.min(0,w,c)-low)*scale/step-.5))
    const end=Math.min(count,Math.ceil(top*scale/step-.5))
    work+=end-start
    if(work>8000000) return null
    for(let k=start;k<end;k++){
      const plane=low+(k+.5)*step/scale
      let px=0,py=0,hit=false
      for(let j=0;j<3;j++){
        const r=i+3*j,s=i+3*((j+1)%3)
        if((p[r+2]>plane)===(p[s+2]>plane)) continue
        const t=(plane-p[r+2])/(p[s+2]-p[r+2])
        const X=p[r]+(p[s]-p[r])*t,Y=p[r+1]+(p[s+1]-p[r+1])*t
        if(hit) lengths[k]+=Math.hypot(X-px,Y-py)*scale
        px=X;py=Y;hit=true
      }
    }
  }
  return {count,danger,lengths,area:area*scale*scale/2,risk:100*risky/area}
}
