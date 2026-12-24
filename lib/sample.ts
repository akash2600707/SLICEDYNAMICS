// A closed 36 mm, twelve-flute twist for exploring the viewer without a file.
export function samplePart() {
  const sides = 96
  const rows = 24
  const obj = ['# SliceDynamics · twisted column · mm']
  for (let row = 0; row <= rows; row++) {
    for (let i = 0; i < sides; i++) {
      const t = 2 * Math.PI * i / sides
      const a = t + row * Math.PI / 60
      const r = 12 + 2 * Math.cos(12 * t) + 2 * Math.sin(row * Math.PI / rows)
      obj.push('v ' + [r * Math.cos(a), r * Math.sin(a), row * 1.5].join(' '))
    }
  }
  const bottom = (rows + 1) * sides + 1
  obj.push('v 0 0 0','v 0 0 36')
  for (let i = 1; i <= sides; i++) {
    const j = i % sides + 1
    obj.push(`f ${bottom} ${j} ${i}`, `f ${bottom+1} ${i+rows*sides} ${j+rows*sides}`)
    for (let row = 0; row < rows; row++) {
      const a = row*sides + i, b = row*sides + j
      obj.push(`f ${a} ${b} ${b+sides} ${a+sides}`)
    }
  }
  return new File([obj.join('\n')], 'Helix-36.obj')
}
