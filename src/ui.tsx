import { FormEvent, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Credits, resetTimeText, supabase } from './lib'

export type Pose = 'hero' | 'cheer' | 'love' | 'laptop' | 'sign' | 'sing' | 'relax' | 'peek'
export type StickerName = 'thumbs' | 'mic' | 'play' | 'musicsign' | 'question' | 'ok' | 'no' | 'warn' | 'tip' | 'cal' | 'heart' | 'mega' | 'iHome' | 'iMusic' | 'iQueue'

export const Mascot = ({ pose, h = 160, className = '' }: { pose: Pose; h?: number; className?: string }) =>
  <img className={`mascot ${className}`} src={`/mascot/${pose}.webp`} alt="" style={{ height: h, width: 'auto' }} />

export const Sticker = ({ n, h = 72, className = '' }: { n: StickerName; h?: number; className?: string }) =>
  <img className={`sticker ${className}`} src={`/ui/${n}.webp`} alt="" style={{ height: h, width: 'auto' }} />

export const Spinner = ({ size = 20 }: { size?: number }) =>
  <span className="spin" style={{ width: size, height: size }} role="status" aria-label="กำลังโหลด" />

export const Eq = () => <span className="eq" aria-hidden><i /><i /><i /><i /></span>

export const Skel = ({ w = '100%', h = 16, r = 8 }: { w?: string | number; h?: number; r?: number }) =>
  <span className="skel" style={{ width: w, height: h, borderRadius: r }} aria-hidden />

// วงแหวนหมุนรอบสติกเกอร์ ใช้เป็นหน้าโหลด
export const Orbit = ({ n, size = 150 }: { n: StickerName; size?: number }) => (
  <div className="orbit" style={{ width: size, height: size }} role="status" aria-label="กำลังโหลด">
    <span className="ring" /><Sticker n={n} h={size * 0.72} className="bob" />
  </div>
)

// ไอคอนปุ่มเล่นของ YouTube ใช้บอกแหล่งที่มาของเพลง
export function YouTubeMark({ h = 16 }: { h?: number }) {
  return (
    <svg height={h} viewBox="0 0 28 20" role="img" aria-label="YouTube" style={{ flex: 'none' }}>
      <path fill="#f03" d="M27.4 3.1A3.5 3.5 0 0 0 24.9.6C22.7 0 14 0 14 0S5.3 0 3.1.6A3.5 3.5 0 0 0 .6 3.1C0 5.3 0 10 0 10s0 4.7.6 6.9a3.5 3.5 0 0 0 2.5 2.5C5.3 20 14 20 14 20s8.7 0 10.9-.6a3.5 3.5 0 0 0 2.5-2.5C28 14.7 28 10 28 10s0-4.7-.6-6.9Z" />
      <path fill="#fff" d="m11.2 14.3 7.2-4.3-7.2-4.3z" />
    </svg>
  )
}

export function Logo({ size = 26 }: { size?: number }) {
  return (
    <Link to="/" className="logo" aria-label="Karamuzz กลับหน้าหลัก">
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
        <defs><linearGradient id="kg" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stopColor="#a78bfa" /><stop offset="1" stopColor="#67e8f9" /></linearGradient></defs>
        <path d="M9 18.5V6.2L20 4v12.3" stroke="url(#kg)" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <ellipse cx="6.8" cy="18.5" rx="3" ry="2.4" fill="url(#kg)" /><ellipse cx="17.8" cy="16.3" rx="3" ry="2.4" fill="url(#kg)" />
      </svg>
      Karamuzz
    </Link>
  )
}

export function Loader({ text = 'กำลังโหลด' }: { text?: string }) {
  return (
    <main className="loader" aria-live="polite">
      <Orbit n="mic" size={170} />
      <Eq />
      <p>{text}</p>
    </main>
  )
}

const level = (c: Credits) => (c.remaining === 0 ? 'out' : c.remaining <= 10 ? 'low' : 'ok')

// แถบเครดิตเล็ก ๆ วางบนหัวหน้าจอ ชี้เมาส์/กดค้างเพื่อดูเวลารีเซ็ต
export function CreditBar({ credits }: { credits: Credits | null }) {
  if (!credits) return <Skel w={150} h={30} r={15} />
  return (
    <div className={`creditbar ${level(credits)}`} title={`เครดิตค้นหาเพลงวันนี้ (ค้นหาใหม่ 1 ครั้ง = 1 เครดิต วางลิงก์ไม่เสีย) รีเซ็ตเวลา ${resetTimeText()}`}>
      <span className="cb-label">เครดิต</span>
      <div className="cb-track" role="progressbar" aria-label="เครดิตค้นหาเพลงที่เหลือ" aria-valuemin={0} aria-valuemax={credits.limit} aria-valuenow={credits.remaining}>
        <i style={{ width: `${(credits.remaining / credits.limit) * 100}%` }} />
      </div>
      <b className="num">{credits.remaining}<small>/{credits.limit}</small></b>
    </div>
  )
}

export function CreditMeter({ credits, compact = false }: { credits: Credits | null; compact?: boolean }) {
  if (!credits) return <div className="credit"><Skel h={18} /><Skel h={10} r={5} /></div>
  const pct = (credits.remaining / credits.limit) * 100
  return (
    <div className={`credit ${level(credits)}`}>
      <div className="credit-top">
        <span>เครดิตค้นหาเพลงวันนี้</span>
        <b className="num">{credits.remaining}<small> / {credits.limit}</small></b>
      </div>
      <div className="meter" role="progressbar" aria-label="เครดิตค้นหาเพลงที่เหลือ" aria-valuemin={0} aria-valuemax={credits.limit} aria-valuenow={credits.remaining}>
        <i style={{ width: `${pct}%` }} />
      </div>
      {!compact && <p className="s">ค้นหาคำใหม่ใช้ 1 เครดิต วางลิงก์ YouTube ไม่เสียเครดิต เครดิตรีเซ็ตเวลา {resetTimeText()}</p>}
    </div>
  )
}

// นาฬิกาเวลาจริงตามเครื่อง อัปเดตทุกวินาที
export function Clock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [])
  const hm = now.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', hour12: false })
  return (
    <time className="clock" dateTime={now.toISOString()}>
      <b className="num">{hm}<small aria-hidden>:{String(now.getSeconds()).padStart(2, '0')}</small></b>
      <span className="date">{now.toLocaleDateString('th-TH', { weekday: 'short', day: 'numeric', month: 'short' })}</span>
    </time>
  )
}

const topupErr: Record<string, string> = {
  wrong_code: 'รหัสไม่ถูกต้อง',
  locked: 'ใส่รหัสผิดหลายครั้ง รอ 10 นาทีแล้วลองใหม่',
}

// กล่องขอเครดิตเพิ่ม +100 ตรวจรหัสที่ฝั่งฐานข้อมูล ไม่เก็บรหัสไว้ในโค้ดหน้าเว็บ
export function TopUpButton({ onClick }: { onClick: () => void }) {
  return <button className="ghost" onClick={onClick} aria-label="ขอเครดิตเพิ่ม +100" title="ขอเครดิตเพิ่ม +100">+100</button>
}

export function TopUp({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [done, setDone] = useState(false)
  const ref = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    setCode(''); setErr(''); setDone(false)
    setTimeout(() => ref.current?.focus(), 50)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    addEventListener('keydown', esc)
    return () => removeEventListener('keydown', esc)
  }, [open, onClose])

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!code || busy) return
    setBusy(true); setErr('')
    const { data, error } = await supabase.rpc('add_search_credits', { p_code: code })
    setBusy(false)
    if (error || !data) return setErr('เชื่อมต่อไม่ได้ ลองใหม่อีกครั้ง')
    if (!data.ok) return setErr(topupErr[data.error] ?? 'ทำรายการไม่สำเร็จ')
    setDone(true); onDone()
    setTimeout(onClose, 1600)
  }

  if (!open) return null
  return (
    <div className="scrim" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <form className="dialog card" role="dialog" aria-modal="true" aria-labelledby="topup-title" onSubmit={submit}>
        {done ? (
          <div className="done-box"><Sticker n="ok" h={96} className="bob" /><h2>เพิ่มเครดิต +100 แล้ว</h2></div>
        ) : (
          <>
            <Sticker n="heart" h={72} />
            <h2 id="topup-title">ขอเครดิตเพิ่ม +100</h2>
            <p className="s">ใส่รหัสแอดมินเพื่อเพิ่มเครดิตค้นหาของวันนี้ เครดิตเป็นตัวนับของแอป โควตาจริงของ YouTube ยังเป็นของ Google</p>
            <input ref={ref} type="password" value={code} onChange={e => setCode(e.target.value)} placeholder="รหัสแอดมิน" autoComplete="off" aria-label="รหัสแอดมิน" aria-invalid={!!err} />
            {err && <p className="err" role="alert"><Sticker n="no" h={26} /> {err}</p>}
            <div className="row">
              <button type="button" onClick={onClose}>ยกเลิก</button>
              <button type="submit" className="hot" disabled={!code || busy} style={{ flex: 1 }}>{busy ? <><Spinner /> กำลังตรวจรหัส</> : 'ยืนยัน'}</button>
            </div>
          </>
        )}
      </form>
    </div>
  )
}

const VID = '/assets/karamuzz-empty-queue-loop-12s'
const POSTER = '/assets/karamuzz-empty-queue-poster.webp'

// มาสคอตเต้นวนสำหรับสถานะรอเพลง/คิวว่าง ถ้าผู้ใช้ตั้งลดการเคลื่อนไหว จะแสดงภาพนิ่งแทน
export function EmptyVideo({ size = 260 }: { size?: number | string }) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  const ref = (el: HTMLVideoElement | null) => { // React ไม่ใส่ attribute muted ให้ จึงตั้งเองเพื่อให้เล่นอัตโนมัติได้บน iOS
    if (!el) return
    el.muted = true
    el.play().catch(() => {})
  }
  return (
    <div className="empty-mascot" style={{ width: size }} aria-hidden>
      {still ? <img src={POSTER} alt="" /> : (
        <video ref={ref} autoPlay muted loop playsInline preload="auto" poster={POSTER} disablePictureInPicture tabIndex={-1}>
          <source src={`${VID}.webm`} type="video/webm" />
          <source src={`${VID}.mp4`} type="video/mp4" />
        </video>
      )}
    </div>
  )
}

export function Stat({ label, value }: { label: string; value: number | null | undefined }) {
  return (
    <div className="stat">
      {value == null ? <Skel w={36} h={26} r={6} /> : <b className="num" key={value}>{value}</b>}
      <span>{label}</span>
    </div>
  )
}

// กล่องใส่รหัส ใช้ตอนต่อคิวเกินโควตาต่อคน onSubmit คืนข้อความผิดพลาด หรือ null ถ้าสำเร็จ
export function CodeDialog({ open, title, desc, onSubmit, onClose }: {
  open: boolean; title: string; desc: string; onSubmit: (code: string) => Promise<string | null>; onClose: () => void
}) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const ref = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    setCode(''); setErr(''); setBusy(false)
    setTimeout(() => ref.current?.focus(), 50)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    addEventListener('keydown', esc)
    return () => removeEventListener('keydown', esc)
  }, [open, onClose])

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!code || busy) return
    setBusy(true); setErr('')
    const res = await onSubmit(code)
    setBusy(false)
    if (res) setErr(res)
  }

  if (!open) return null
  return (
    <div className="scrim" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <form className="dialog card" role="dialog" aria-modal="true" aria-labelledby="code-title" onSubmit={submit}>
        <Sticker n="warn" h={72} />
        <h2 id="code-title">{title}</h2>
        <p className="s">{desc}</p>
        <input ref={ref} type="password" inputMode="numeric" value={code} onChange={e => setCode(e.target.value)} placeholder="รหัส" autoComplete="off" aria-label="รหัส" aria-invalid={!!err} />
        {err && <p className="err" role="alert"><Sticker n="no" h={26} /> {err}</p>}
        <div className="row">
          <button type="button" onClick={onClose}>ยกเลิก</button>
          <button type="submit" className="hot" disabled={!code || busy} style={{ flex: 1 }}>{busy ? <><Spinner /> กำลังตรวจรหัส</> : 'ยืนยัน'}</button>
        </div>
      </form>
    </div>
  )
}
