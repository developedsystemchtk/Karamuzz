import { FormEvent, KeyboardEvent, useEffect, useRef, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import Ico from './Ico'
import { Clock, CodeDialog, CreditBar, CreditMeter, EmptyVideo, Eq, Loader, Logo, Skel, Spinner, Sticker, TopUp, TopUpButton, YouTubeMark } from './ui'
import { Challenge, EraSettings, Result, errText, genreTh, extractUrl, isPlaylistLink, parseVideoId, randomChallenge, saveLastRoom, searchYouTube, supabase, thumb, useCredits, useOnline, useQueue, visitorId } from './lib'

const THIS_YEAR = new Date().getFullYear()
const YEARS = Array.from({ length: THIS_YEAR - 1979 }, (_, i) => THIS_YEAR - i)
const DECADES = [{ l: '90s', f: 1990, t: 1999 }, { l: '00s', f: 2000, t: 2009 }, { l: '10s', f: 2010, t: 2019 }, { l: '20s', f: 2020, t: THIS_YEAR }]
const REGIONS = [['all', 'ทั้งหมด'], ['th', 'เพลงไทย'], ['intl', 'เพลงสากล']] as const
const TABS = ['search', 'queue'] as const
type Tab = (typeof TABS)[number]
type Link = { s: 'idle' } | { s: 'loading' } | { s: 'ok'; r: Result } | { s: 'error'; err: string }

const Avatar = ({ name }: { name: string }) => <span className="av" aria-hidden>{[...name][0]?.toUpperCase()}</span>
const Rows = ({ n }: { n: number }) => (
  <ul className="list" aria-hidden>
    {Array.from({ length: n }, (_, i) => <li key={i} className="res"><Skel w={104} h={58} r={10} /><div style={{ display: 'grid', gap: 8 }}><Skel h={14} /><Skel w="60%" h={12} /></div><Skel w={44} h={44} r={22} /></li>)}
  </ul>
)

export default function Singer() {
  const code = (useParams().code ?? '').toUpperCase()
  const [params, setParams] = useSearchParams()
  const { state, playing, queued, refetch } = useQueue(code)
  const { credits, reload } = useCredits()
  const [name, setName] = useState(() => localStorage.getItem('karaoke.name') ?? '')
  const [tab, setTab] = useState<Tab>('search')
  const [mode, setMode] = useState<'search' | 'link' | 'random'>('search')
  const [q, setQ] = useState('')
  const [karaoke, setKaraoke] = useState(true)
  const [results, setResults] = useState<Result[] | null>(null)
  const [searching, setSearching] = useState(false)
  const [linkText, setLinkText] = useState('')
  const [link, setLink] = useState<Link>({ s: 'idle' })
  const [topup, setTopup] = useState(false)
  const [rmode, setRmode] = useState<'similar' | 'era'>('similar')
  const [era, setEraState] = useState<EraSettings>(() => {
    try { return { from: 2008, to: 2009, region: 'all', ...JSON.parse(localStorage.getItem('karaoke.era') ?? '{}') } } catch { return { from: 2008, to: 2009, region: 'all' } }
  })
  const setEra = (e: EraSettings) => { setEraState(e); localStorage.setItem('karaoke.era', JSON.stringify(e)); setCh({ s: 'idle' }) }
  // เลือกปีเริ่ม/ปีสิ้นสุด ช่วงต้องไม่เกิน 10 ปี และปีเริ่มไม่เกินปีสิ้นสุด
  const setRange = (from: number, to: number, changed: 'from' | 'to') => {
    if (changed === 'from') { if (to < from) to = from; if (to - from > 9) to = Math.min(from + 9, THIS_YEAR) }
    else { if (from > to) from = to; if (to - from > 9) from = to - 9 }
    setEra({ ...era, from, to })
  }
  const [ch, setCh] = useState<{ s: 'idle' } | { s: 'rolling' } | { s: 'ok'; c: Challenge } | { s: 'error'; err: string }>({ s: 'idle' })
  const [adding, setAdding] = useState<Set<string>>(new Set())
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const nameRef = useRef<HTMLInputElement>(null)
  const online = useOnline(code, 'singer')
  useEffect(() => { if (state === 'ok') supabase.rpc('register_visit', { p_code: code, p_visitor: visitorId }) }, [code, state])

  useEffect(() => {
    if (!msg) return
    const t = setTimeout(() => setMsg(null), 4000)
    return () => clearTimeout(t)
  }, [msg])

  const me = name.trim().toLowerCase()
  const mine = (singer: string) => !!me && singer.toLowerCase() === me
  const inQueue = new Set([playing, ...queued].filter(Boolean).map(s => s!.video_id))
  const total = queued.length + (playing ? 1 : 0)
  const firstMine = queued.findIndex(s => mine(s.singer))
  const out = credits?.remaining === 0
  const low = !!credits && credits.remaining <= 10
  const installed = matchMedia('(display-mode: standalone)').matches

  // เครดิตหมดแล้ว สลับไปโหมดวางลิงก์ให้เอง (ครั้งเดียว)
  const switched = useRef(false)
  useEffect(() => { if (out && !switched.current) { switched.current = true; setMode('link') } }, [out])

  // ลิงก์ที่ส่งมาจากปุ่มแชร์ของแอป YouTube (/share → /r/CODE?link=...)
  useEffect(() => {
    const shared = params.get('link')
    if (shared && state === 'ok') { setParams({}, { replace: true }); setTab('search'); setMode('link'); resolveLink(shared) }
  }, [state])

  async function resolveLink(raw: string) {
    const url = extractUrl(raw)
    setLinkText(url)
    if (!url) return setLink({ s: 'idle' })
    if (isPlaylistLink(url)) return setLink({ s: 'error', err: 'ลิงก์เพลย์ลิสต์ยังไม่รองรับ เปิดเพลงเดียวแล้วคัดลอกลิงก์ของเพลงนั้น' })
    const id = parseVideoId(url)
    if (!id) return setLink({ s: 'error', err: 'นี่ไม่ใช่ลิงก์วิดีโอ YouTube' })
    setLink({ s: 'loading' })
    try {
      const [r] = await searchYouTube(`https://www.youtube.com/watch?v=${id}`)
      setLink({ s: 'ok', r })
    } catch (err) { setLink({ s: 'error', err: errText((err as Error).message) }) }
  }
  async function pasteFromClipboard() {
    try { resolveLink(await navigator.clipboard.readText()) }
    catch { setMsg({ ok: false, text: 'เบราว์เซอร์ไม่อนุญาตให้อ่านคลิปบอร์ด กดค้างที่ช่องแล้ววางเอง' }) }
  }
  // เพลงอ้างอิงของชาเลนจ์: เพลงท้ายคิว ถ้าคิวว่างใช้เพลงที่กำลังเล่น
  const refSong = queued.length ? queued[queued.length - 1] : playing
  async function roll() {
    if (out || (rmode === 'similar' && !refSong)) return
    setCh({ s: 'rolling' })
    try {
      const [c] = await Promise.all([randomChallenge(rmode === 'era' ? era : { title: refSong!.title }), new Promise(r => setTimeout(r, 1400))]) // หน่วงให้ลุ้นเล็กน้อย
      setCh({ s: 'ok', c })
    } catch (err) { setCh({ s: 'error', err: errText((err as Error).message) }) }
    finally { reload() }
  }
  const clearLink = () => { setLinkText(''); setLink({ s: 'idle' }) }

  async function search(e: FormEvent) {
    e.preventDefault()
    const text = q.trim()
    if (!text) return
    if (/youtu/.test(text)) { setMode('link'); setQ(''); return resolveLink(text) } // พิมพ์ลิงก์ในช่องค้นหา: ไปโหมดลิงก์ ไม่เสียเครดิต
    if (out) return setMsg({ ok: false, text: errText('no_credits') })
    setSearching(true); setMsg(null)
    try { setResults(await searchYouTube(karaoke ? `${text} karaoke` : text)) }
    catch (err) { setMsg({ ok: false, text: errText((err as Error).message) }) }
    finally { setSearching(false); reload() }
  }

  const extraCode = useRef<string | null>(null) // รหัสที่ใส่ถูกแล้ว จำไว้จนกว่าจะปิดหน้า ไม่ต้องใส่ซ้ำทุกเพลง
  const [extra, setExtra] = useState<Result | null>(null)

  async function rpcAdd(r: Result, override: string | null): Promise<{ ok: boolean; error?: string }> {
    const { data, error } = await supabase.rpc('add_song', { p_code: code, p_video_id: r.videoId, p_title: r.title, p_singer: name.trim(), p_override: override })
    return error ? { ok: false, error: error.message } : (data as { ok: boolean; error?: string })
  }
  async function add(r: Result): Promise<boolean> {
    const n = name.trim()
    if (!n) { setMsg({ ok: false, text: 'ใส่ชื่อของคุณก่อนต่อคิว' }); nameRef.current?.focus(); return false }
    localStorage.setItem('karaoke.name', n)
    setAdding(s => new Set(s).add(r.videoId))
    const res = await rpcAdd(r, extraCode.current)
    setAdding(s => { const x = new Set(s); x.delete(r.videoId); return x })
    if (!res.ok) {
      if (res.error === 'singer_limit') { setExtra(r); return false } // ครบ 5 เพลง: ขอรหัสเพื่อต่อเพิ่ม
      if (res.error === 'wrong_code') extraCode.current = null
      setMsg({ ok: false, text: errText(res.error) })
      return false
    }
    setMsg({ ok: true, text: `เพิ่มเข้าคิวแล้ว: ${r.title}` })
    await refetch()
    return true
  }
  async function submitExtra(code: string): Promise<string | null> {
    if (!extra) return null
    const res = await rpcAdd(extra, code)
    if (!res.ok) return errText(res.error)
    extraCode.current = code
    setMsg({ ok: true, text: `เพิ่มเข้าคิวแล้ว: ${extra.title}` })
    if (link.s === 'ok' && link.r.videoId === extra.videoId) clearLink()
    setExtra(null)
    await refetch()
    return null
  }
  async function addLink(r: Result) { if (await add(r)) clearLink() }

  function onTabKey(e: KeyboardEvent, i: number) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    const n = TABS[(i + (e.key === 'ArrowRight' ? 1 : -1) + TABS.length) % TABS.length]
    setTab(n); document.getElementById(`tab-${n}`)?.focus()
  }

  if (state === 'missing')
    return <main className="empty-page"><Sticker n="question" h={150} className="bob" /><h1>ไม่พบห้อง {code}</h1><p>ตรวจรหัสห้อง หรือสแกน QR บนจออีกครั้ง</p></main>
  if (state === 'loading') return <Loader text="กำลังเข้าห้อง" />

  return (
    <div className="singer">
      <header className="bar">
        <div className="bar-left"><Clock /><Logo /></div>
        <div className="bar-right"><CreditBar credits={credits} /><div className="codegroup"><div className="chip">ห้อง <b className="code">{code}</b></div><TopUpButton onClick={() => setTopup(true)} /></div></div>
      </header>

      <label className="field">
        <span>ชื่อที่จะขึ้นบนจอ</span>
        <input ref={nameRef} value={name} onChange={e => setName(e.target.value)} placeholder="เช่น แทน" maxLength={30} />
      </label>

      <section id="panel-search" role="tabpanel" aria-labelledby="tab-search" hidden={tab !== 'search'} className="panel">
        <div className="seg" role="group" aria-label="วิธีเลือกเพลง">
          <button aria-pressed={mode === 'search'} onClick={() => setMode('search')}><Ico n="search" size={18} /> ค้นหา <small>1 เครดิต</small></button>
          <button aria-pressed={mode === 'link'} onClick={() => setMode('link')}><Ico n="link" size={18} /> วางลิงก์ <small className="free">ฟรี</small></button>
          <button aria-pressed={mode === 'random'} onClick={() => setMode('random')}><Ico n="dice" size={18} /> สุ่มท้าทาย <small>1 เครดิต</small></button>
        </div>

        {mode === 'search' ? (
          <>
            <form onSubmit={search} className="row">
              <input value={q} onChange={e => setQ(e.target.value)} placeholder="ชื่อเพลง หรือวางลิงก์ YouTube" aria-label="ค้นหาเพลง" enterKeyHint="search" />
              <button className="hot icon" type="submit" disabled={searching} aria-label="ค้นหา">{searching ? <Spinner /> : <Ico n="search" />}</button>
            </form>
            <div className="subrow">
              <label className="check"><input type="checkbox" checked={karaoke} onChange={e => setKaraoke(e.target.checked)} /> เติมคำว่า karaoke</label>
              <span className="src"><YouTubeMark /> ค้นหาจาก YouTube</span>
            </div>
            {(out || low) && <div className={`card credit-card ${out ? 'out' : ''}`}>
              {(out || low) && <Sticker n="warn" h={52} />}
              <div style={{ flex: 1 }}><CreditMeter credits={credits} />
                {(out || low) && (
                  <>
                    <p className="warn-text">{out ? 'เครดิตหมดแล้ว' : 'เครดิตเหลือน้อย'} วางลิงก์แทนได้ ไม่เสียเครดิต</p>
                    <button className="pink wide" onClick={() => setMode('link')}><Ico n="link" size={18} /> วางลิงก์แทน (ฟรี)</button>
                  </>
                )}
              </div>
            </div>}
            {searching && <Rows n={5} />}
            {!searching && results === null && (
              <div className="empty"><Sticker n="tip" h={110} className="bob" /><p>พิมพ์ชื่อเพลงหรือวางลิงก์ แล้วกดค้นหา</p></div>
            )}
            {!searching && results?.length === 0 && <div className="empty"><Sticker n="question" h={110} /><p>ไม่พบเพลงนี้ ลองเปลี่ยนคำค้น</p></div>}
            {!searching && results && results.length > 0 && (
              <ul className="list">
                {results.map(r => {
                  const done = inQueue.has(r.videoId), pending = adding.has(r.videoId)
                  return (
                    <li key={r.videoId} className="res">
                      <div className="thwrap"><img src={r.thumbnail} alt="" loading="lazy" /><span className="ytb"><YouTubeMark h={12} /></span></div>
                      <div className="meta"><div className="t2">{r.title}</div><div className="s">{r.channel}</div></div>
                      <button className={done ? 'round done' : 'round hot'} onClick={() => add(r)} disabled={done || pending} aria-label={done ? 'อยู่ในคิวแล้ว' : `ต่อคิว ${r.title}`}>
                        {pending ? <Spinner /> : <Ico n={done ? 'check' : 'plus'} />}
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </>
        ) : mode === 'link' ? (
          <>
            <p className="free-note"><Sticker n="ok" h={30} /> ลิงก์ไม่เสียเครดิตค้นหา วางได้ไม่จำกัด</p>
            <form className="row" onSubmit={e => { e.preventDefault(); resolveLink(linkText) }}>
              <input value={linkText} onChange={e => { setLinkText(e.target.value); if (link.s !== 'idle') setLink({ s: 'idle' }) }}
                onPaste={e => { e.preventDefault(); resolveLink(e.clipboardData.getData('text')) }}
                placeholder="วางลิงก์ YouTube ที่นี่" aria-label="ลิงก์ YouTube" inputMode="url" autoCapitalize="none" autoCorrect="off" />
              {linkText
                ? <button type="button" className="round" onClick={clearLink} aria-label="ล้างลิงก์"><Ico n="x" /></button>
                : typeof navigator.clipboard?.readText === 'function' && <button type="button" className="pink" onClick={pasteFromClipboard}><Ico n="clip" size={18} /> วาง</button>}
            </form>

            {link.s === 'loading' && (
              <div className="card preview" aria-hidden><Skel h={180} r={12} /><Skel h={18} /><Skel w="50%" h={14} /><Skel h={52} r={26} /></div>
            )}
            {link.s === 'error' && <p className="err" role="alert"><Sticker n="no" h={34} /> {link.err}</p>}
            {link.s === 'ok' && (() => {
              const r = link.r, done = inQueue.has(r.videoId), pending = adding.has(r.videoId)
              return (
                <div className="card preview">
                  <div className="thwrap big"><img src={r.thumbnail} alt="" /><span className="ytb"><YouTubeMark h={14} /></span></div>
                  <div className="t2">{r.title}</div>
                  <div className="s">{r.channel}</div>
                  <button className="hot big" onClick={() => addLink(r)} disabled={done || pending}>
                    {pending ? <><Spinner /> กำลังต่อคิว</> : done ? <><Ico n="check" /> อยู่ในคิวแล้ว</> : <><Ico n="plus" /> ต่อคิว · ฟรี</>}
                  </button>
                </div>
              )
            })()}
            {link.s === 'idle' && (
              <div className="empty">
                <Sticker n="tip" h={100} className="bob" />
                <ol className="howto">
                  <li>เปิดเพลงใน YouTube</li>
                  <li>กดแชร์ แล้วเลือก "คัดลอกลิงก์"</li>
                  <li>กลับมาที่นี่ กดวาง</li>
                </ol>
                {installed && <p className="s">แชร์จากแอป YouTube แล้วเลือก Karamuzz ได้เลย (Android)</p>}
              </div>
            )}
          </>
        ) : (
          <>
            <div className="card challenge">
              <Ico n="dice" size={38} />
              <div><h2>ชาเลนจ์สุ่มเพลง</h2><p className="s">สุ่มเพลงให้คุณลองร้อง แล้วดูว่าไหวไหม</p></div>
            </div>
            <div className="seg two" role="group" aria-label="รูปแบบชาเลนจ์">
              <button aria-pressed={rmode === 'similar'} onClick={() => { setRmode('similar'); setCh({ s: 'idle' }) }}>แนวเดียวกับเพลงก่อนหน้า</button>
              <button aria-pressed={rmode === 'era'} onClick={() => { setRmode('era'); setCh({ s: 'idle' }) }}>ย้อนเวลาเลือกปี</button>
            </div>
            {rmode === 'similar' ? (
              refSong
                ? <p className="s">อ้างอิงจากเพลง: <b>{refSong.title}</b></p>
                : <p className="s">ต้องมีเพลงในคิวก่อน จึงจะสุ่มแบบนี้ได้ หรือลอง "ย้อนเวลาเลือกปี"</p>
            ) : (
              <div className="card era">
                <div className="chips" role="group" aria-label="ช่วงปีด่วน">
                  {DECADES.map(d => <button key={d.l} className="chip-btn" aria-pressed={era.from === d.f && era.to === d.t} onClick={() => setEra({ ...era, from: d.f, to: d.t })}>{d.l}</button>)}
                </div>
                <div className="yearrow">
                  <label className="field"><span>ตั้งแต่ปี</span>
                    <select value={era.from} onChange={e => setRange(+e.target.value, era.to, 'from')}>{YEARS.map(y => <option key={y} value={y}>{y}</option>)}</select></label>
                  <label className="field"><span>ถึงปี</span>
                    <select value={era.to} onChange={e => setRange(era.from, +e.target.value, 'to')}>{YEARS.map(y => <option key={y} value={y}>{y}</option>)}</select></label>
                </div>
                <div className="chips" role="group" aria-label="ประเภทเพลง">
                  {REGIONS.map(([v, l]) => <button key={v} className="chip-btn" aria-pressed={era.region === v} onClick={() => setEra({ ...era, region: v })}>{l}</button>)}
                </div>
                <p className="s">เลือกได้ไม่เกิน 10 ปี · ปีที่แสดงอ้างอิงจากปีที่ออกอัลบั้มใน Deezer</p>
              </div>
            )}
            {ch.s === 'rolling' && (
              <div className="card rolling" role="status"><span className="dice-roll"><Ico n="dice" size={72} /></span><p>{rmode === 'era' ? 'กำลังย้อนเวลา…' : 'กำลังสุ่มเพลง…'}</p><Eq /></div>
            )}
            {ch.s === 'error' && <p className="err" role="alert"><Sticker n="no" h={34} /> {ch.err}</p>}
            {ch.s === 'ok' && (() => {
              const c = ch.c, done = inQueue.has(c.item.videoId), pending = adding.has(c.item.videoId)
              const ago = c.pick.year ? THIS_YEAR - c.pick.year : null
              return (
                <div className="card preview">
                  <p className="lead">{rmode === 'era' ? 'เครื่องย้อนเวลาพาคุณไปที่…' : 'ชาเลนจ์ของคุณคือ…'}</p>
                  {c.pick.year && <div className="yearbadge"><b className="num">{c.pick.year}</b><span>{ago ? `${ago} ปีที่แล้ว` : 'ปีนี้'}</span></div>}
                  <div className="thwrap big"><img src={c.item.thumbnail} alt="" /><span className="ytb"><YouTubeMark h={14} /></span></div>
                  <div className="t2">{c.item.title}</div>
                  <div className="tags">
                    {c.pick.genre && <span className="tag">แนว {genreTh(c.pick.genre)}</span>}
                    <span className="tag">ศิลปิน {c.pick.artist}</span>
                    {c.pick.album && <span className="tag">อัลบั้ม {c.pick.album}</span>}
                  </div>
                  {c.ref && <div className="s">แนวใกล้เคียงกับ {c.ref.artist}</div>}
                  <div className="row">
                    <button className="pink" onClick={roll} disabled={out || pending}><Ico n="dice" size={18} /> สุ่มใหม่</button>
                    <button className="hot big" style={{ flex: 1 }} onClick={async () => { if (await add(c.item)) setCh({ s: 'idle' }) }} disabled={done || pending}>
                      {pending ? <><Spinner /> กำลังต่อคิว</> : done ? <><Ico n="check" /> อยู่ในคิวแล้ว</> : <><Ico n="plus" /> รับชาเลนจ์</>}
                    </button>
                  </div>
                </div>
              )
            })()}
            {(ch.s === 'idle' || ch.s === 'error') && (
              <button className="hot big wide" onClick={roll} disabled={(rmode === 'similar' && !refSong) || out}><Ico n="dice" /> {rmode === 'era' ? 'ย้อนเวลา สุ่มเลย!' : 'สุ่มเพลงเลย!'} <small>(1 เครดิต)</small></button>
            )}
            {out && <p className="warn-text">เครดิตหมดแล้ว สุ่มเพลงไม่ได้ ลองวางลิงก์แทน (ฟรี)</p>}
          </>
        )}
      </section>

      <section id="panel-queue" role="tabpanel" aria-labelledby="tab-queue" hidden={tab !== 'queue'} className="panel">
        {firstMine === 0 && <p className="mine-card"><Sticker n="mega" h={44} /> เพลงของคุณคือเพลงถัดไป เตรียมตัวได้เลย</p>}
        {firstMine > 0 && <p className="mine-card"><Sticker n="heart" h={44} /> อีก {firstMine + (playing ? 1 : 0)} เพลงจะถึงคิวของคุณ</p>}
        <p className="s presence"><i className="dot" aria-hidden /> ในห้องนี้ {online?.inRoom ?? '…'} คน · ออนไลน์ทั้งเว็บ {online?.total ?? '…'} คน</p>
        {total === 0 ? (
          <div className="empty"><EmptyVideo size={240} /><p>คิวยังว่าง ไปค้นหาเพลงแรกกันเลย</p></div>
        ) : (
          <ol className="list">
            {playing && (
              <li className="res q now">
                <Eq />
                <div className="meta"><div className="t2">{playing.title}</div><div className="s who"><Avatar name={playing.singer} /> {playing.singer} กำลังร้อง</div></div>
              </li>
            )}
            {queued.map((s, i) => (
              <li key={s.id} className={`res q${mine(s.singer) ? ' me' : ''}`}>
                <span className="pos num">{i + 1}</span>
                <div className="meta"><div className="t2">{s.title}</div><div className="s who"><Avatar name={s.singer} /> {s.singer}{mine(s.singer) && ' (คุณ)'}</div></div>
              </li>
            ))}
          </ol>
        )}
      </section>

      {msg && <div className={`toast ${msg.ok ? 'ok' : 'bad'}`} role="status"><Sticker n={msg.ok ? 'ok' : 'no'} h={40} />{msg.text}</div>}

      <CodeDialog open={!!extra} title="ต่อคิวครบ 5 เพลงแล้ว" desc="ใส่รหัสเพื่อต่อคิวเพิ่มเกินโควตาต่อคน" onSubmit={submitExtra} onClose={() => setExtra(null)} />
      <TopUp open={topup} onClose={() => setTopup(false)} onDone={reload} />

      <nav className="tabbar" aria-label="เมนูห้อง">
        {playing && (
          <button className="mini" onClick={() => setTab('queue')}>
            <img className="mini-th" src={thumb(playing.video_id)} alt="" /><Eq />
            <span className="meta"><span className="t">{playing.title}</span><span className="s">{playing.singer} · คิวอีก {queued.length}</span></span>
          </button>
        )}
        <div role="tablist">
          {TABS.map((t, i) => (
            <button key={t} id={`tab-${t}`} role="tab" className="tab" aria-selected={tab === t} aria-controls={`panel-${t}`}
              tabIndex={tab === t ? 0 : -1} onClick={() => setTab(t)} onKeyDown={e => onTabKey(e, i)}>
              <span className="tabico"><Ico n={t === 'search' ? 'search' : 'list'} />{t === 'queue' && total > 0 && <b key={total} className="badge num">{total}</b>}</span>
              {t === 'search' ? 'ค้นหาเพลง' : 'คิว'}
            </button>
          ))}
        </div>
      </nav>
    </div>
  )
}
