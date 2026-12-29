'use client'
import { useEffect, useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import {
  ArrowUpRight,
  Box,
  ChevronLeft,
  ChevronRight,
  Download,
  ImagePlus,
  Layers,
  Save,
  Sparkles,
} from 'lucide-react'
import TransferDesign from './transfer'
import Brand from '../brand'
import {
  blueprint,
  kinds,
  filaments,
  initial,
  dimensions,
  cm3,
  warnings,
  type Blueprint,
} from '@/lib/blueprint'
import { geometry } from '@/lib/solid'
import { calculateEstimate, formatCurrency } from '@/lib/utils'
import type { Version } from '@/lib/studio'
import s from './editor.module.css'
const Viewer = dynamic(() => import('../part-viewer'), { ssr: false })
type Account = {
  history: Version[]
  claude: boolean
  credits: { total: number; free: number; paid: number }
  pack: number
  price: number
}
const tabs = ['Assistant', 'Preview', 'Settings']
const templates = {
  plate: 'Mounting plate',
  tray: 'Open tray',
  spacer: 'Spacer',
  cylinder: 'Cylinder',
  block: 'Block',
  relief: 'Photo relief',
}
const inputLabels = { width: 'Width', depth: 'Depth', height: 'Height', hole: 'Hole Ø', inset: 'Edge offset' }
async function api(route: string, data?: object) {
  const r = await fetch(
    '/api/' + route,
    data
      ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }
      : { cache: 'no-store' },
  )
  const body = await r.json().catch(() => null)
  if (!r.ok || !body)
    throw Error(body?.error || 'Request unavailable. Check your connection and account before retrying.')
  return body
}
async function readPhoto(f: File) {
  if (!/^image\/(png|jpeg|webp)$/.test(f.type) || f.size > 8 * 1024 * 1024)
    throw Error('Choose a PNG, JPEG or WebP up to 8 MB.')
  const bitmap = await createImageBitmap(f)
  const canvas = document.createElement('canvas')
  const scale = Math.min(1, 900 / Math.max(bitmap.width, bitmap.height))
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = 'white'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  const image = canvas.toDataURL('image/jpeg', 0.8)
  const ratio = canvas.height / canvas.width
  canvas.width = canvas.height = 64
  ctx.fillStyle = 'white'
  ctx.fillRect(0, 0, 64, 64)
  ctx.translate(0, 64)
  ctx.scale(1, -1)
  ctx.drawImage(bitmap, 0, 0, 64, 64)
  bitmap.close()
  const a = ctx.getImageData(0, 0, 64, 64).data
  const pixels = Array.from(
    { length: 4096 },
    (_, i) => 255 - Math.round(0.299 * a[4 * i] + 0.587 * a[4 * i + 1] + 0.114 * a[4 * i + 2]),
  )
  return { image, pixels, ratio }
}

export default function Editor({ guest = false }: { guest?: boolean }) {
  const [tab, focus] = useState(1)
  const [account, load] = useState<Account>()
  const [id, identify] = useState<string | null>(null)
  const [spec, set] = useState(initial)
  const [undo, back] = useState<Blueprint[]>([]),
    [redo, next] = useState<Blueprint[]>([])
  const [prompt, type] = useState('')
  useEffect(() => {
    if (guest) return
    try {
      const brief = sessionStorage.getItem('sd-design-brief')
      if (brief) {
        type(brief.slice(0, 1200))
        sessionStorage.removeItem('sd-design-brief')
      }
    } catch { /* The editor also works without storage. */ }
  }, [guest])
  const [photo, attach] = useState<Awaited<ReturnType<typeof readPhoto>>>()
  const [messages, chat] = useState<string[]>([])
  const [proposal, offer] = useState<Blueprint>()
  const [busy, wait] = useState(false),
    [notice, say] = useState('')
  const [quantity, count] = useState(1),
    [delivery, ship] = useState('India shipping'),
    [notes, write] = useState('')
  const [confirmed, confirm] = useState(false)
  const current = account?.history.find((h) => h.id === id)
  const validated = useMemo(() => blueprint.safeParse(spec), [spec])
  const solid = validated.success ? validated.data : null
  const points = useMemo(() => (solid ? geometry(solid, true) : null), [solid])
  const changed =
    !current || !solid || JSON.stringify(blueprint.parse(current.spec)) !== JSON.stringify(solid)
  const round = spec.shape === 'spacer' || spec.shape === 'cylinder'
  function edit(p: Blueprint) {
    back([...undo.slice(-24), spec])
    next([])
    set(p)
    confirm(false)
    say('')
  }
  function open(v: Version) {
    identify(v.id)
    edit(v.spec)
    offer(undefined)
    focus(1)
  }
  async function run(work: () => Promise<void>) {
    wait(true)
    say('')
    try {
      await work()
    } catch (e) {
      say((e as Error).message)
    } finally {
      wait(false)
    }
  }
  useEffect(() => {
    if (guest) return
    const opener = window.opener
    let received = false
    function receive(e: MessageEvent) {
      if (
        !opener ||
        e.source !== opener ||
        e.data?.type !== 'studio:draft' ||
        ![
          'https://a.slicedynamics.com',
          'https://slicedynamics.com',
          'https://www.slicedynamics.com',
          location.origin,
        ].includes(e.origin)
      )
        return
      const d = e.data.draft
      const parsed = blueprint.safeParse(d?.spec)
      if (
        !parsed.success ||
        !Number.isInteger(d.quantity) ||
        d.quantity < 1 ||
        d.quantity > 1000 ||
        !['India shipping', 'Local pickup'].includes(d.delivery) ||
        typeof d.notes !== 'string' ||
        d.notes.length > 1000
      )
        return
      received = true
      window.removeEventListener('message', receive)
      set(parsed.data)
      count(d.quantity)
      write(d.notes)
      ship(d.delivery)
      identify(null)
      confirm(false)
      say('Design restored. Check the dimensions, then save a version.')
      opener.postMessage('studio:received', e.origin)
    }
    if (opener) window.addEventListener('message', receive)
    void run(async () => {
      const params = new URLSearchParams(location.search)
      const payment = params.get('payment')
      if (payment) {
        try {
          const r = await api('store', { check: payment })
          say(r.paid ? 'Payment verified.' : 'Payment pending. Refresh to check again.')
        } catch {
          say('Could not verify payment. Check before paying again.')
        }
      }
      const a: Account = await api('studio')
      load(a)
      const v = a.history.find((h) => h.id === params.get('version')) || a.history[0]
      if (v && !received) {
        identify(v.id)
        set(v.spec)
      }
    })
    opener?.postMessage('studio:ready', '*')
    return () => window.removeEventListener('message', receive)
  }, [guest])
  async function ask() {
    const { pixels, ...current } = spec
    const analysis =
      solid && prompt.startsWith('Evaluate')
        ? solid.shape +
          ' · ' +
          dimensions(solid).join(' × ') +
          ' mm · ' +
          cm3(solid).toFixed(2) +
          ' cm³ · ' +
          solid.material +
          ' · ' +
          warnings(solid).join(' ')
        : undefined
    const answer = await api('designer', {
      id: crypto.randomUUID(),
      prompt,
      analysis,
      history: messages.slice(-6),
      image: photo?.image,
      current: !pixels && solid ? current : undefined,
    })
    chat([...messages, prompt, answer.message])
    type('')
    offer(answer.spec)
    load(await api('studio'))
  }
  async function save() {
    const saved = await api('studio', { action: 'save', parent: id, spec })
    identify(saved.id)
    load(await api('studio'))
    say('Version saved. This design is private.')
  }
  async function buy(design: string | null) {
    const r = await api('store', { design })
    if (r.url) location.assign(r.url)
    else {
      load(await api('studio'))
      say(r.paid ? 'Payment verified.' : 'Previous link closed. Start a new checkout.')
    }
  }
  async function order() {
    const result = await api('studio', { action: 'print', id, quantity, delivery, notes })
    location.assign('/dashboard?sent=' + encodeURIComponent(result.orderNumber))
  }
  const price =
    solid && quantity > 0 && quantity <= 1000 && Number.isInteger(quantity)
      ? calculateEstimate({
          material: spec.material,
          quantity,
          volumeCm3: cm3(solid),
          infill: 20,
          finish: 'STANDARD',
        })
      : null
  return (
    <main className={s.studio}>
      <header>
        <Brand />
        <span className={s.tag}>DESIGN STUDIO</span>
        <a href="/dashboard">
          My orders <ArrowUpRight className="inline" size={15} />
        </a>
        <span className={s.credit}>
          {guest ? 'Guest preview' : account ? account.credits.total + ' credits' : 'Connecting…'}
        </span>
      </header>
      <nav>
        {tabs.map((name, i) => (
          <button key={i} aria-pressed={i === tab} onClick={() => focus(i)}>
            {name}
          </button>
        ))}
      </nav>
      {notice && (
        <p role="status" className={s.notice}>
          {notice}
        </p>
      )}
      <fieldset disabled={busy} className={s.columns}>
        <section data-visible={tab === 0}>
          <h2>
            <Sparkles />
            {guest ? 'Design tools' : 'Design assistant'}
          </h2>
          {guest ? (
            <>
              <p>
                Choose a shape in Settings, adjust its dimensions and rotate the preview. Your changes stay in
                this tab.
              </p>
              <button onClick={() => focus(2)}>Edit dimensions</button>
              <p>Turn an image into a raised surface. Dark areas stand higher than light areas.</p>
            </>
          ) : (
            <>
              <small>
                {account?.claude ? 'Claude · 1 credit per response' : 'Claude offline · manual CAD available'}
              </small>
              <p>
                Describe the fit, intended use and dimensions. Review the proposed measurements before
                applying them.
              </p>
              {messages.map((m, i) => (
                <p key={i} className={i % 2 ? s.reply : s.question}>
                  {m}
                </p>
              ))}
              {proposal && (
                <button
                  className={s.primary}
                  onClick={() => {
                    edit(proposal)
                    offer(undefined)
                    focus(1)
                  }}
                >
                  Apply {proposal.shape} · {dimensions(proposal).join(' × ')} mm
                </button>
              )}
              <textarea
                aria-label="Design request"
                maxLength={1200}
                value={prompt}
                onChange={(e) => type(e.target.value)}
                rows={4}
                placeholder="A PETG mounting plate, 100 × 60 × 5 mm, with four 5 mm holes…"
              />
            </>
          )}
          <label className={s.upload}>
            <ImagePlus size={17} /> Add photo or sketch
            <input
              type="file"
              className="sr-only"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => {
                const f = e.target.files?.[0]
                e.target.value = ''
                if (f) void run(async () => attach(await readPhoto(f)))
              }}
            />
          </label>
          {photo && (
            <>
              <img className={s.photo} src={photo.image} alt="Reference" />
              <button
                onClick={() => {
                  edit({
                    ...initial,
                    shape: 'relief',
                    height: 3,
                    depth: Math.max(2, Math.min(1000, Math.round(100 * photo.ratio))),
                    pixels: photo.pixels,
                  })
                  focus(1)
                }}
              >
                Create raised photo relief
              </button>
              <small>Darker areas rise higher. Saves a 64 × 64 height map with your design.</small>
              <button onClick={() => attach(undefined)}>Remove reference</button>
            </>
          )}
          {!guest && (
            <>
              <button
                className={s.primary}
                disabled={!account?.claude || prompt.trim().length < 3}
                onClick={() => run(ask)}
              >
                Ask Claude <ArrowUpRight />
              </button>
              <small>
                Asking shares your text, recent chat, dimensions and attached reference with Anthropic. Only
                upload images you can share.
              </small>
              {!!account?.pack && (
                <button onClick={() => run(() => buy(null))}>
                  Buy 10 credits · {formatCurrency(account.pack / 100)}
                </button>
              )}
            </>
          )}
          <a href={guest ? '/#pricing' : '/new-order'}>
            Inspect an existing model <ArrowUpRight size={15} />
          </a>
        </section>
        <section data-visible={tab === 1} className={s.canvas}>
          <div className={s.row}>
            <h2>
              <Box />
              {templates[spec.shape]}
            </h2>
            <button
              aria-label="Undo"
              disabled={!undo.length}
              onClick={() => {
                next([spec, ...redo])
                set(undo.at(-1)!)
                back(undo.slice(0, -1))
                confirm(false)
              }}
            >
              <ChevronLeft />
            </button>
            <button
              aria-label="Redo"
              disabled={!redo.length}
              onClick={() => {
                back([...undo, spec])
                set(redo[0])
                next(redo.slice(1))
                confirm(false)
              }}
            >
              <ChevronRight />
            </button>
          </div>
          {points && solid ? (
            <>
              <Viewer positions={points} solid scaleMM={1} color="#ff671c" />
              <div className={s.row}>
                <strong>{dimensions(solid).join(' × ')} mm</strong>
                <span>{cm3(solid).toFixed(2)} cm³</span>
              </div>
              <p>
                {warnings(solid).join(' ') ||
                  'Within nominal build bounds. Fit, strength and supports need engineering review.'}
              </p>
              <small>Reduced detail preview · approximate volume · FDM</small>
              {!guest && (
                <button
                  disabled={!account?.claude}
                  onClick={() => {
                    focus(0)
                    type(
                      'Evaluate this ' +
                        solid.shape +
                        ' for printability, orientation, material choice and cost. Intended use: ',
                    )
                  }}
                >
                  Evaluate with Claude
                </button>
              )}
            </>
          ) : (
            <p role="alert">{validated.error?.issues[0].message}</p>
          )}
          <button className={s.mobile} onClick={() => focus(2)}>
            Adjust dimensions & request a print →
          </button>
          {!guest && (
            <>
              <h2>
                <Layers />
                Version history
              </h2>
              <div className={s.versions}>
                {account?.history.map((v, i) => (
                  <button key={v.id} aria-pressed={id === v.id} onClick={() => open(v)}>
                    V{account.history.length - i} · {v.spec.shape} · {dimensions(v.spec).join('×')}{' '}
                    {v.unlocked ? '✓' : ''}
                  </button>
                ))}
              </div>
              {!account?.history.length && <small>Save your first design to return to it later.</small>}
            </>
          )}
        </section>
        <section data-visible={tab === 2}>
          <h2>
            Parameters <small>mm</small>
          </h2>
          <select
            aria-label="Part type"
            value={spec.shape}
            onChange={(e) => {
              const shape = e.target.value as Blueprint['shape']
              edit({
                ...initial,
                shape,
                height: shape === 'tray' ? 28 : 5,
                inset: shape === 'tray' ? 2 : 9,
                material: spec.material,
              })
            }}
          >
            {kinds
              .filter((k) => k !== 'relief' || spec.shape === 'relief')
              .map((k) => (
                <option key={k} value={k}>
                  {templates[k]}
                </option>
              ))}
          </select>
          {(Object.keys(inputLabels) as (keyof typeof inputLabels)[]).map((k) => {
            if (
              (k === 'depth' && round) ||
              (k === 'hole' && !['plate', 'spacer'].includes(spec.shape)) ||
              (k === 'inset' && !['plate', 'tray'].includes(spec.shape))
            )
              return null
            return (
              <label key={k}>
                {round && k === 'width'
                  ? 'Diameter'
                  : spec.shape === 'tray' && k === 'inset'
                    ? 'Wall'
                    : inputLabels[k]}
                <input
                  type="number"
                  min=".8"
                  max="1000"
                  step=".1"
                  value={spec[k] || ''}
                  onChange={(e) => edit({ ...spec, [k]: Number(e.target.value) })}
                />
              </label>
            )
          })}
          <label>
            Filament
            <select
              value={spec.material}
              onChange={(e) => edit({ ...spec, material: e.target.value as Blueprint['material'] })}
            >
              {filaments.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>
          {!validated.success && <p role="alert">{validated.error.issues[0].message}</p>}
          {!guest && (
            <>
              <button
                className={s.primary}
                disabled={!account || !solid || !changed}
                onClick={() => run(save)}
              >
                <Save size={16} />
                {!changed && id ? 'Saved' : 'Save version'}
              </button>
              {current &&
                !changed &&
                (current.unlocked ? (
                  <a href={'/api/studio?download=' + id}>
                    <Download size={15} /> Download OBJ
                  </a>
                ) : (
                  !!account?.price && (
                    <button onClick={() => run(() => buy(id))}>
                      Buy OBJ · {formatCurrency(account.price / 100)}
                    </button>
                  )
                ))}
              <small>Production OBJ included with a paid print of the saved version.</small>
            </>
          )}
          <hr />
          <h2>Print request</h2>
          <label>
            Quantity
            <input
              type="number"
              min="1"
              max="1000"
              value={quantity || ''}
              onChange={(e) => count(+e.target.value)}
            />
          </label>
          <select aria-label="Delivery" value={delivery} onChange={(e) => ship(e.target.value)}>
            <option>India shipping</option>
            <option>Local pickup</option>
          </select>
          <textarea
            aria-label="Print notes"
            placeholder="PIN code, colour, finish or fit requirements"
            rows={2}
            maxLength={1000}
            value={notes}
            onChange={(e) => write(e.target.value)}
          />
          <div className={s.row}>
            Estimate <strong>{price === null ? '—' : formatCurrency(price)}</strong>
          </div>
          <small>
            Standard finish · 20% infill · orange. Shipping and support costs confirmed after review.
          </small>
          {guest ? (
            <TransferDesign draft={solid && price ? { spec: solid, quantity, notes, delivery } : null} />
          ) : (
            <>
              <label className={s.confirm}>
                <input
                  type="checkbox"
                  disabled={!id || changed || !solid}
                  checked={confirmed}
                  onChange={(e) => confirm(e.target.checked)}
                />{' '}
                I confirm the saved dimensions and agree to share this version with staff.
              </label>
              <button disabled={!confirmed || !id || changed || !price} onClick={() => run(order)}>
                Request engineering review →
              </button>
              <small>One open request per version. Reopening it keeps the original settings.</small>
            </>
          )}
        </section>
      </fieldset>
    </main>
  )
}
