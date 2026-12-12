import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import Ico from './Ico'
import { hostKey, supabase, useQueue } from './lib'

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

function Player({ videoId, onEnd }: { videoId: string; onEnd: () => void }) {
  const box = useRef<HTMLDivElement>(null)
  const player = useRef<any>(null)
  const end = useRef(onEnd); end.current = onEnd

  useEffect(() => {
    let dead = false
    loadYT().then(() => {
      if (dead) return
      if (player.current) return player.current.loadVideoById(videoId)
      player.current = new window.YT.Player(box.current, {
        videoId, width: '100%', height: '100%',
        playerVars: { autoplay: 1, rel: 0, playsinline: 1 },
        events: {
          onReady: (e: any) => e.target.playVideo(),
          onStateChange: (e: any) => e.data === 0 && end.current(), // ended
          onError: () => end.current(), // ฝังไม่ได้/ถูกลบ: ข้ามไปเพลงถัดไป
        },
      })
    })
    return () => { dead = true }
  }, [videoId])
  useEffect(() => () => { player.current?.destroy?.(); player.current = null }, [])

  return <div className="frame player"><div ref={box} /></div>
}

export default function Host() {
  const code = (useParams().code ?? '').toUpperCase()
  const token = localStorage.getItem(hostKey(code))
  const { state, playing, queued, refetch } = useQueue(code)
  const [started, setStarted] = useState(false)

  const next = useCallback(async () => {
    await supabase.rpc('host_next', { p_code: code, p_token: token, p_from: playing?.id ?? null })
    refetch()
  }, [code, token, playing?.id, refetch])

  // เริ่มแล้ว ถ้าไม่มีเพลงเล่นอยู่แต่มีคนต่อคิว ให้เริ่มเพลงแรกเอง
  useEffect(() => { if (started && !playing && queued.length) next() }, [started, playing, queued.length, next])

  async function remove(id: number) {
    await supabase.rpc('host_remove', { p_code: code, p_token: token, p_id: id })
    refetch()
  }

  if (!token || state === 'missing')
    return <main className="home"><h1>เข้าห้องนี้ไม่ได้</h1><p>{state === 'missing' ? 'ไม่พบห้อง' : 'เครื่องนี้ไม่ใช่เจ้าของห้อง'} กลับไปสร้างห้องใหม่ได้เลย</p><Link to="/"><button className="hot">กลับหน้าแรก</button></Link></main>

  return (
    <main className="host">
      <section className="stage">
        <div className="screen">
          {playing ? <Player videoId={playing.video_id} onEnd={next} /> : (
            <div className="frame idle">
              <h1>{queued.length ? 'พร้อมเล่นเพลงแรก' : 'ยังไม่มีเพลงในคิว'}</h1>
              <p>สแกน QR ทางขวาด้วยมือถือ แล้วเลือกเพลงที่อยากร้อง</p>
            </div>
          )}
        </div>
        <div className="nowbar">
          <div>
            <div className="t">{playing?.title ?? 'รอเพลงถัดไป'}</div>
            {playing && <div className="s">{playing.singer} กำลังร้อง</div>}
          </div>
          {playing && <button onClick={next}><Ico n="skip" /> ข้ามเพลง</button>}
        </div>
        {!started && <div className="gate"><button className="hot" onClick={() => setStarted(true)}>เริ่มคาราโอเกะ</button></div>}
      </section>
      <aside className="side">
        <div className="join">
          <div className="qr"><QRCodeSVG value={`${location.origin}/r/${code}`} size={200} /></div>
          <div><p className="s">สแกนเพื่อเลือกเพลง หรือใส่รหัส</p><p className="code">{code}</p></div>
        </div>
        <ol className="queue">
          {queued.length === 0 && <li className="s">คิวว่าง</li>}
          {queued.map((s, i) => (
            <li key={s.id}>
              <span className="pos num">{i + 1}</span>
              <div><div className="t">{s.title}</div><div className="s">{s.singer}</div></div>
              <button onClick={() => remove(s.id)} aria-label={`ลบ ${s.title} ออกจากคิว`}><Ico n="x" /></button>
            </li>
          ))}
        </ol>
      </aside>
    </main>
  )
}
