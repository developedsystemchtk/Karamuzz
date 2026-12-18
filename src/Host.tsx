import { CSSProperties, MutableRefObject, useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import Ico from './Ico'
import { Clock, CreditBar, TopUp, TopUpButton, EmptyVideo, Eq, Loader, Logo, Mascot, Orbit, Skel, Spinner, Stat, Sticker, YouTubeMark } from './ui'
import { hostKey, saveLastRoom, supabase, thumb, useCredits, useOnline, useQueue, useScans } from './lib'

declare global { interface Window { YT: any; onYouTubeIframeAPIReady?: () => void } }

function loadYT(): Promise<void> {
  return new Promise(resolve => {
    if (window.YT?.Player) return resolve()
    const prev = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => { prev?.(); resolve() }
    if (!document.getElementById('yt-api')) {
      const s = document.createElement('script')
      s.id = 'yt-api'; s.src = 'https://www.youtube.com/iframe_api'
      document.head.appendChild(s)
    }
  })
}

function Player({ videoId, onEnd, apiRef }: { videoId: string; onEnd: () => void; apiRef: MutableRefObject<any> }) {
  const box = useRef<HTMLDivElement>(null)
  const end = useRef(onEnd); end.current = onEnd
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let dead = false
    setReady(false)
    const fallback = setTimeout(() => setReady(true), 8000) // กันม่านโหลดค้างถ้าเบราว์เซอร์บล็อกเล่นอัตโนมัติ
    loadYT().then(() => {
      if (dead) return
      if (apiRef.current) return apiRef.current.loadVideoById(videoId)
      apiRef.current = new window.YT.Player(box.current, {
        videoId, width: '100%', height: '100%',
        playerVars: { autoplay: 1, rel: 0, playsinline: 1 },
        events: {
          onReady: (e: any) => e.target.playVideo(),
          onStateChange: (e: any) => {
            if (e.data === 1 || e.data === 2) setReady(true)
            if (e.data === 0) end.current()
          },
          onError: () => end.current(), // ฝังไม่ได้/ถูกลบ: ข้ามไปเพลงถัดไป
        },
      })
    })
    return () => { dead = true; clearTimeout(fallback) }
  }, [videoId, apiRef])
  useEffect(() => () => { apiRef.current?.destroy?.(); apiRef.current = null }, [apiRef])

  return (
    <div className="frame player">
      <div ref={box} />
      <div className={`veil${ready ? ' off' : ''}`}><Orbit n="play" size={150} /><p>กำลังโหลดเพลง</p><Skel w={180} h={6} r={3} /></div>
    </div>
  )
}

const Avatar = ({ name }: { name: string }) => <span className="av" aria-hidden>{[...name][0]?.toUpperCase()}</span>

export default function Host() {
  const code = (useParams().code ?? '').toUpperCase()
  const token = localStorage.getItem(hostKey(code))
  const { state, playing, queued, refetch } = useQueue(code)
  const { credits, reload } = useCredits()
  const [topup, setTopup] = useState(false)
  const [started, setStarted] = useState(false)
  const [busy, setBusy] = useState(false)
  const [removing, setRemoving] = useState<number | null>(null)
  const [moving, setMoving] = useState<string | null>(null)
  const online = useOnline(code, 'host')
  const scans = useScans(code)
  const [muted, setMuted] = useState(false)
  const [fs, setFs] = useState(false)
  const [bigQr, setBigQr] = useState(false)
  const [theater, setTheater] = useState(() => localStorage.getItem('karaoke.theater') === '1')
  const playerRef = useRef<any>(null)
  useEffect(() => { if (token && state === 'ok') saveLastRoom({ code, role: 'host' }) }, [code, token, state])

  const next = useCallback(async () => {
    setBusy(true)
    try {
      await supabase.rpc('host_next', { p_code: code, p_token: token, p_from: playing?.id ?? null })
      await refetch()
    } finally { setBusy(false) }
  }, [code, token, playing?.id, refetch])

  // เริ่มแล้ว ถ้าไม่มีเพลงเล่นอยู่แต่มีคนต่อคิว ให้เริ่มเพลงแรกเอง
  useEffect(() => { if (started && !playing && queued.length) next() }, [started, playing, queued.length, next])
  useEffect(() => {
    const on = () => setFs(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', on)
    return () => document.removeEventListener('fullscreenchange', on)
  }, [])

  async function remove(id: number) {
    setRemoving(id)
    await supabase.rpc('host_remove', { p_code: code, p_token: token, p_id: id })
    await refetch()
    setRemoving(null)
  }
  async function move(id: number, dir: 'up' | 'down' | 'top') {
    setMoving(`${id}:${dir}`)
    await supabase.rpc('host_move', { p_code: code, p_token: token, p_id: id, p_dir: dir })
    await refetch()
    setMoving(null)
  }
  function toggleTheater() {
    setTheater(t => { localStorage.setItem('karaoke.theater', t ? '0' : '1'); return !t })
  }
  function toggleMute() {
    const p = playerRef.current
    if (!p) return
    if (p.isMuted()) p.unMute(); else p.mute()
    setMuted(p.isMuted())
  }
  const toggleFs = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())

  if (!token || state === 'missing')
    return (
      <main className="empty-page">
        <Sticker n="question" h={150} className="bob" />
        <h1>เข้าห้องนี้ไม่ได้</h1>
        <p>{state === 'missing' ? 'ไม่พบห้องนี้' : 'เครื่องนี้ไม่ใช่เจ้าของห้อง'} กลับไปสร้างห้องใหม่ได้เลย</p>
        <Link to="/"><button className="hot">กลับหน้าแรก</button></Link>
      </main>
    )
  if (state === 'loading') return <Loader text="กำลังเตรียมห้อง" />

  return (
    <main className={`host${theater ? ' theater' : ''}`}>
      <header className="bar">
        <div className="bar-left"><Clock /><Logo /></div>
        <div className="bar-right">
          <CreditBar credits={credits} />
          <button className="round" onClick={toggleMute} disabled={!playing} aria-label={muted ? 'เปิดเสียง' : 'ปิดเสียง'}><Ico n={muted ? 'mute' : 'volume'} /></button>
          <button className="round" onClick={toggleTheater} aria-pressed={theater} aria-label={theater ? 'แสดงคิวและ QR' : 'ขยายจอวิดีโอ'} title={theater ? 'แสดงคิวและ QR' : 'ขยายจอวิดีโอ (ซ่อนคิวและ QR)'}><Ico n="wide" /></button>
          <button className="round" onClick={toggleFs} aria-label={fs ? 'ออกจากเต็มจอ' : 'เต็มจอ'}><Ico n={fs ? 'exitfs' : 'full'} /></button>
          <div className="codegroup"><div className="chip">รหัสห้อง <b className="code">{code}</b></div><TopUpButton onClick={() => setTopup(true)} /></div>
        </div>
      </header>

      <section className="stage">
        <div className="screen">
          {playing ? <Player videoId={playing.video_id} onEnd={next} apiRef={playerRef} /> : (
            <div className="frame idle">
              <EmptyVideo size="min(80cqh, 38cqw)" />
              <div className="idle-text">
                <h1>{queued.length ? 'พร้อมเล่นเพลงแรกแล้ว' : 'ยังไม่มีเพลงในคิว'}</h1>
                <p>สแกน QR ทางขวา แล้วเลือกเพลงที่อยากร้อง</p>
              </div>
            </div>
          )}
        </div>
        <div className="nowbar">
          {playing ? <Eq /> : null}
          <div className="meta">
            <div className="t">{playing?.title ?? 'รอเพลงถัดไป'}</div>
            <div className="s">{playing ? <>{playing.singer} กำลังร้อง</> : 'คิวจะเริ่มเมื่อมีคนเลือกเพลง'}</div>
          </div>
          <span className="src"><YouTubeMark /></span>
          {playing && <button className="pink" onClick={next} disabled={busy}>{busy ? <Spinner /> : <Ico n="skip" />} ข้ามเพลง</button>}
        </div>
        {theater && (
          <button className="float-qr" style={{ '--qr': bigQr ? '280px' : '150px' } as CSSProperties} onClick={() => setBigQr(b => !b)}
            aria-label={bigQr ? 'ย่อ QR' : 'ขยาย QR'} title="กดเพื่อขยาย/ย่อ QR">
            <span className="qr"><QRCodeSVG value={`${location.origin}/r/${code}`} size={160} /></span>
            <span className="lead">สแกนเพื่อต่อคิว</span>
            <span className="code">{code}</span>
          </button>
        )}
        {!started && (
          <div className="gate">
            <Mascot pose="sing" h={210} className="bob" />
            <button className="hot big" onClick={() => setStarted(true)}><Ico n="play" /> เริ่มคาราโอเกะ</button>
            <p className="s">กดหนึ่งครั้งเพื่อให้เบราว์เซอร์เล่นเสียงได้</p>
            <p className="s">อยากให้ไม่มีโฆษณา: เข้าสู่ระบบบัญชี YouTube Premium ในเบราว์เซอร์นี้ (ไม่ใช้โหมดไม่ระบุตัวตน)</p>
          </div>
        )}
      </section>

      <aside className="side">
        <div className="card join">
          <div className="qr"><QRCodeSVG value={`${location.origin}/r/${code}`} size={152} /></div>
          <div>
            <p className="lead">สแกนเพื่อต่อคิว</p>
            <p className="code big">{code}</p>
            <p className="s">หรือเปิด {location.host}</p>
          </div>
        </div>
        <div className="card stats">
          <Stat label="ออนไลน์ทั้งเว็บ" value={online?.total} />
          <Stat label="อยู่ในห้องนี้" value={online?.inRoom} />
          <Stat label="สแกน QR แล้ว" value={scans} />
        </div>
        <section className="card qpanel" aria-label="คิวเพลง">
          <h2><Sticker n="iQueue" h={32} /> คิวถัดไป <span className="count num">{queued.length}</span></h2>
          <ol className="queue">
            {queued.length === 0 && <li className="none"><Sticker n="musicsign" h={72} /><span className="s">ยังไม่มีใครต่อคิว</span></li>}
            {queued.map((s, i) => (
              <li key={s.id}>
                <span className="pos num">{i + 1}</span>
                <span className="th"><img src={thumb(s.video_id)} alt="" loading="lazy" /></span>
                <div className="meta"><div className="t">{s.title}</div><div className="s who"><Avatar name={s.singer} /> {s.singer}</div></div>
                <div className="acts">
                  <button className="round sm" onClick={() => move(s.id, 'top')} disabled={i === 0 || !!moving} aria-label={`ให้ ${s.title} เป็นเพลงถัดไป`} title="ร้องถัดไป">{moving === `${s.id}:top` ? <Spinner size={14} /> : <Ico n="top" size={16} />}</button>
                  <button className="round sm" onClick={() => move(s.id, 'up')} disabled={i === 0 || !!moving} aria-label={`เลื่อน ${s.title} ขึ้น`} title="เลื่อนขึ้น">{moving === `${s.id}:up` ? <Spinner size={14} /> : <Ico n="up" size={16} />}</button>
                  <button className="round sm" onClick={() => move(s.id, 'down')} disabled={i === queued.length - 1 || !!moving} aria-label={`เลื่อน ${s.title} ลง`} title="เลื่อนลง">{moving === `${s.id}:down` ? <Spinner size={14} /> : <Ico n="down" size={16} />}</button>
                  <button className="round sm" onClick={() => remove(s.id)} disabled={removing === s.id} aria-label={`ลบ ${s.title} ออกจากคิว`} title="ลบออก">
                    {removing === s.id ? <Spinner size={14} /> : <Ico n="x" size={16} />}
                  </button>
                </div>
              </li>
            ))}
            {busy && <li aria-hidden><Skel w={28} h={28} r={14} /><Skel w={64} h={36} /><Skel h={14} /></li>}
          </ol>
        </section>
      </aside>
      <TopUp open={topup} onClose={() => setTopup(false)} onDone={reload} />
    </main>
  )
}
