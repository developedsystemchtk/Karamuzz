import { FormEvent, KeyboardEvent, useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import Ico from './Ico'
import { Clock, CreditMeter, TopUp, TopUpButton, CreditPill, EmptyVideo, Eq, Loader, Logo, Skel, Spinner, Sticker, YouTubeMark } from './ui'
import { Result, errText, saveLastRoom, searchYouTube, supabase, thumb, useCredits, useOnline, useQueue, visitorId } from './lib'

const TABS = ['search', 'queue'] as const
type Tab = (typeof TABS)[number]

const Avatar = ({ name }: { name: string }) => <span className="av" aria-hidden>{[...name][0]?.toUpperCase()}</span>
const Rows = ({ n }: { n: number }) => (
  <ul className="list" aria-hidden>
    {Array.from({ length: n }, (_, i) => <li key={i} className="res"><Skel w={104} h={58} r={10} /><div style={{ display: 'grid', gap: 8 }}><Skel h={14} /><Skel w="60%" h={12} /></div><Skel w={44} h={44} r={22} /></li>)}
  </ul>
)

export default function Singer() {
  const code = (useParams().code ?? '').toUpperCase()
  const { state, playing, queued, refetch } = useQueue(code)
  const { credits, reload } = useCredits()
  const [name, setName] = useState(() => localStorage.getItem('karaoke.name') ?? '')
  const [tab, setTab] = useState<Tab>('search')
  const [q, setQ] = useState('')
  const [karaoke, setKaraoke] = useState(true)
  const [results, setResults] = useState<Result[] | null>(null)
  const [searching, setSearching] = useState(false)
  const [topup, setTopup] = useState(false)
  const [adding, setAdding] = useState<Set<string>>(new Set())
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const nameRef = useRef<HTMLInputElement>(null)
  const online = useOnline(code, 'singer')
  useEffect(() => { if (state === 'ok') supabase.rpc('register_visit', { p_code: code, p_visitor: visitorId }) }, [code, state])
  useEffect(() => { if (state === 'ok') saveLastRoom({ code, role: 'singer' }) }, [code, state])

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

  async function search(e: FormEvent) {
    e.preventDefault()
    const text = q.trim()
    if (!text) return
    const isLink = /youtu/.test(text) || /^[\w-]{11}$/.test(text)
    if (out && !isLink) return setMsg({ ok: false, text: errText('no_credits') })
    setSearching(true); setMsg(null)
    try { setResults(await searchYouTube(karaoke && !isLink ? `${text} karaoke` : text)) }
    catch (err) { setMsg({ ok: false, text: errText((err as Error).message) }) }
    finally { setSearching(false); reload() }
  }

  async function add(r: Result) {
    const n = name.trim()
    if (!n) { setMsg({ ok: false, text: 'ใส่ชื่อของคุณก่อนต่อคิว' }); nameRef.current?.focus(); return }
    localStorage.setItem('karaoke.name', n)
    setAdding(s => new Set(s).add(r.videoId))
    const { error } = await supabase.rpc('add_song', { p_code: code, p_video_id: r.videoId, p_title: r.title, p_singer: n })
    setAdding(s => { const x = new Set(s); x.delete(r.videoId); return x })
    if (error) return setMsg({ ok: false, text: errText(error.message) })
    setMsg({ ok: true, text: `เพิ่มเข้าคิวแล้ว: ${r.title}` })
    await refetch()
  }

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
        <div className="bar-right"><CreditPill credits={credits} /><div className="codegroup"><div className="chip">ห้อง <b className="code">{code}</b></div><TopUpButton onClick={() => setTopup(true)} /></div></div>
      </header>

      <label className="field">
        <span>ชื่อที่จะขึ้นบนจอ</span>
        <input ref={nameRef} value={name} onChange={e => setName(e.target.value)} placeholder="เช่น แทน" maxLength={30} />
      </label>

      <section id="panel-search" role="tabpanel" aria-labelledby="tab-search" hidden={tab !== 'search'} className="panel">
        <form onSubmit={search} className="row">
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="ชื่อเพลง หรือวางลิงก์ YouTube" aria-label="ค้นหาเพลง" enterKeyHint="search" />
          <button className="hot icon" type="submit" disabled={searching} aria-label="ค้นหา">{searching ? <Spinner /> : <Ico n="search" />}</button>
        </form>
        <div className="subrow">
          <label className="check"><input type="checkbox" checked={karaoke} onChange={e => setKaraoke(e.target.checked)} /> เติมคำว่า karaoke</label>
          <span className="src"><YouTubeMark /> ค้นหาจาก YouTube</span>
        </div>
        <div className={`card credit-card ${out ? 'out' : ''}`}>
          {(out || (credits && credits.remaining <= 10)) && <Sticker n="warn" h={52} />}
          <div style={{ flex: 1 }}><CreditMeter credits={credits} />
            {out && <p className="warn-text">เครดิตหมดแล้ว วางลิงก์ YouTube แทนได้ ไม่เสียเครดิต</p>}
          </div>
        </div>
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
      </section>

      <section id="panel-queue" role="tabpanel" aria-labelledby="tab-queue" hidden={tab !== 'queue'} className="panel">
        {firstMine === 0 && <p className="mine-card"><Sticker n="mega" h={44} /> เพลงของคุณคือเพลงถัดไป เตรียมตัวได้เลย</p>}
        {firstMine > 0 && <p className="mine-card"><Sticker n="heart" h={44} /> อีก {firstMine + (playing ? 1 : 0)} เพลงจะถึงคิวของคุณ</p>}
        <p className="s presence"><i className="dot" aria-hidden /> ในห้องนี้ {online?.inRoom ?? "…"} คน · ออนไลน์ทั้งเว็บ {online?.total ?? "…"} คน</p>
        <div className="card"><CreditMeter credits={credits} compact /></div>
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
