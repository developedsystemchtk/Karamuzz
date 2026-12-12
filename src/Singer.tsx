import { FormEvent, useState } from 'react'
import Ico from './Ico'
import { Result, errText, searchYouTube, supabase, useQueue } from './lib'
import { useParams } from 'react-router-dom'

export default function Singer() {
  const code = (useParams().code ?? '').toUpperCase()
  const { state, playing, queued, refetch } = useQueue(code)
  const [name, setName] = useState(() => localStorage.getItem('karaoke.name') ?? '')
  const [tab, setTab] = useState<'search' | 'queue'>('search')
  const [q, setQ] = useState('')
  const [karaoke, setKaraoke] = useState(true)
  const [results, setResults] = useState<Result[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const me = name.trim().toLowerCase()
  const mine = (singer: string) => !!me && singer.toLowerCase() === me
  const queuedIds = new Set([playing, ...queued].filter(Boolean).map(s => s!.video_id))
  const firstMine = queued.findIndex(s => mine(s.singer))

  async function search(e: FormEvent) {
    e.preventDefault()
    const text = q.trim()
    if (!text) return
    setBusy(true); setMsg(null)
    try { setResults(await searchYouTube(karaoke && !/youtu/.test(text) ? `${text} karaoke` : text)) }
    catch (err) { setMsg({ ok: false, text: errText((err as Error).message) }) }
    finally { setBusy(false) }
  }

  async function add(r: Result) {
    if (!name.trim()) return setMsg({ ok: false, text: 'ใส่ชื่อของคุณก่อนต่อคิว' })
    localStorage.setItem('karaoke.name', name.trim())
    const { error } = await supabase.rpc('add_song', { p_code: code, p_video_id: r.videoId, p_title: r.title, p_singer: name.trim() })
    setMsg(error ? { ok: false, text: errText(error.message) } : { ok: true, text: `เพิ่ม “${r.title}” เข้าคิวแล้ว` })
    if (!error) refetch()
  }

  if (state === 'missing') return <main className="home"><h1>ไม่พบห้อง {code}</h1><p>ตรวจสอบรหัสห้อง หรือสแกน QR บนจออีกครั้ง</p></main>

  return (
    <main className="singer">
      <div className="top"><h1 className="display">ห้อง <span className="code">{code}</span></h1></div>
      <input value={name} onChange={e => setName(e.target.value)} placeholder="ชื่อของคุณ (แสดงบนจอ)" maxLength={30} aria-label="ชื่อของคุณ" />
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'search'} onClick={() => setTab('search')}>ค้นหาเพลง</button>
        <button role="tab" aria-selected={tab === 'queue'} onClick={() => setTab('queue')}>คิว ({queued.length + (playing ? 1 : 0)})</button>
      </div>

      {tab === 'search' ? (
        <>
          <form onSubmit={search} className="row">
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="ชื่อเพลง หรือวางลิงก์ YouTube" aria-label="ค้นหาเพลง" />
            <button className="hot" type="submit" disabled={busy} aria-label="ค้นหา"><Ico n="search" /></button>
          </form>
          <label className="s check"><input type="checkbox" checked={karaoke} onChange={e => setKaraoke(e.target.checked)} /> เติมคำว่า karaoke ให้อัตโนมัติ</label>
          {busy && <p className="s">กำลังค้นหา…</p>}
          {results?.length === 0 && <p className="s">ไม่พบเพลง ลองคำค้นอื่น</p>}
          <ul className="list">
            {results?.map(r => (
              <li key={r.videoId} className="res">
                <img src={r.thumbnail} alt="" loading="lazy" />
                <div><div className="t2">{r.title}</div><div className="s">{r.channel}</div></div>
                <button className="hot" onClick={() => add(r)} disabled={queuedIds.has(r.videoId)} aria-label={`ต่อคิว ${r.title}`}>
                  {queuedIds.has(r.videoId) ? 'อยู่ในคิว' : <Ico n="plus" />}
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <>
          {firstMine >= 0 && <p className="mine">อีก {firstMine + (playing ? 1 : 0)} เพลงจะถึงคิวของคุณ</p>}
          <ol className="list">
            {playing && <li className="res q"><span className="pos now">ร้อง</span><div><div className="t2">{playing.title}</div><div className="s">{playing.singer} กำลังร้อง</div></div></li>}
            {queued.map((s, i) => (
              <li key={s.id} className="res q">
                <span className="pos num">{i + 1}</span>
                <div><div className="t2">{s.title}</div><div className={mine(s.singer) ? 's mine' : 's'}>{s.singer}{mine(s.singer) && ' (คุณ)'}</div></div>
              </li>
            ))}
            {!playing && !queued.length && <li className="s">คิวว่าง ไปค้นหาเพลงแรกกันเลย</li>}
          </ol>
        </>
      )}
      {msg && <div className={`toast ${msg.ok ? 'ok' : 'bad'}`} role="status">{msg.text}</div>}
    </main>
  )
}
