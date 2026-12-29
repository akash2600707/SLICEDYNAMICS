const orig = global.fetch,
  links = new Map()
global.fetch = async (input, opts) => {
  const url = String(input.url || input)
  if (url.startsWith('https://api.anthropic.com/')) {
    const brief = JSON.parse(JSON.parse(opts.body).messages[0].content.at(-1).text),
      text = brief.prompt
    if (brief.analysis)
      return Response.json({
        content: [{ text: JSON.stringify({ type: 'evaluation', message: 'Test assessment' }) }],
      })
    if (text === 'fail') return new Response(null, { status: 500 })
    return Response.json({
      content: [
        {
          text: JSON.stringify({
            type: 'design',
            message: 'Test PETG plate',
            spec: { shape: 'plate', width: 90, depth: 65, height: 5, inset: 8, hole: 4, material: 'PETG' },
          }),
        },
      ],
      usage: { input_tokens: 10, output_tokens: 10 },
    })
  }
  if (url.startsWith('https://api.razorpay.com')) {
    if (opts.method === 'POST') {
      const d = JSON.parse(opts.body)
      const l = { ...d, id: 'plink_demo', short_url: 'https://rzp.io/' + d.reference_id, status: 'created' }
      links.set(d.reference_id, l)
      return Response.json(l)
    }
    const l = links.get(new URL(url).searchParams.get('reference_id'))
    return Response.json({ payment_links: l ? [{ ...l, status: 'paid', amount_paid: l.amount }] : [] })
  }
  return orig(input, opts)
}
