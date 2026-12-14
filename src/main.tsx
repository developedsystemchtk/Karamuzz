import { FormEvent, useState } from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, Link, Route, Routes, useNavigate } from 'react-router-dom'
import { getLastRoom, hostKey, supabase, useInstall, useOnline } from './lib'
import { Clock, Logo, Mascot, Spinner, Sticker, YouTubeMark } from './ui'
import Ico from './Ico'
import Host from './Host'
import Singer from './Singer'
import { Privacy, Terms } from './Legal'
import './styles.css'

function Home() {
  const nav = useNavigate()
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const { installed, canInstall, ios, install } = useInstall()
  const last = getLastRoom()
  const online = useOnline(null, 'home')

  async function create() {
    setBusy(true); setErr('')
    const { data, error } = await supabase.rpc('create_room')
    if (error || !data) { setBusy(false); return setErr('สร้างห้องไม่สำเร็จ ลองใหม่อีกครั้ง') }
    localStorage.setItem(hostKey(data.code), data.host_token)
    nav(`/host/${data.code}`)
  }
  function join(e: FormEvent) { e.preventDefault(); if (code.trim()) nav(`/r/${code.trim().toUpperCase()}`) }

  return (
    <main className="home">
      <div className="copy">
        <Clock />
        <Logo size={34} />
        <h1>ร้องเพลงสนุก ต่อคิวง่ายจากมือถือ</h1>
        <p>เปิดห้องบนจอทีวี ให้เพื่อนสแกน QR แล้วเลือกเพลงจาก YouTube เข้าคิว คิวอัปเดตบนจอทันที</p>
        <div className="actions">
          <button className="hot big" onClick={create} disabled={busy}>
            {busy ? <><Spinner /> กำลังสร้างห้อง</> : <><Ico n="plus" /> สร้างห้องคาราโอเกะ</>}
          </button>
          {last && <Link to={last.role === 'host' ? `/host/${last.code}` : `/r/${last.code}`}><button className="pink resume">กลับเข้าห้อง <b className="code">{last.code}</b></button></Link>}
          {err && <p className="err" role="alert"><Sticker n="no" h={28} /> {err}</p>}
          <form onSubmit={join} className="row">
            <input value={code} onChange={e => setCode(e.target.value)} placeholder="มีรหัสห้องแล้ว? ใส่ที่นี่" maxLength={5} aria-label="รหัสห้อง" autoCapitalize="characters" />
            <button type="submit" className="pink">เข้าห้อง</button>
          </form>
        </div>
        <ol className="steps">
          <li><Sticker n="iHome" h={48} /><b>สร้างห้อง</b><span>เปิดบนจอทีวี</span></li>
          <li><Sticker n="iMusic" h={48} /><b>สแกน QR</b><span>เลือกเพลงจากมือถือ</span></li>
          <li><Sticker n="iQueue" h={48} /><b>ร้องตามคิว</b><span>เพลงเล่นต่อกันเอง</span></li>
        </ol>
        {!installed && canInstall && <button onClick={install}><Ico n="plus" /> ติดตั้งแอปบนเครื่องนี้</button>}
        {!installed && !canInstall && ios && <p className="s">iPhone/iPad: กดปุ่มแชร์ แล้วเลือก "เพิ่มไปยังหน้าจอโฮม" เพื่อติดตั้งแอป</p>}
        <p className="src"><YouTubeMark /> เพลงทั้งหมดเล่นจาก YouTube</p>
        <p className="s legal-links"><YouTubeMark h={14} /> Karamuzz uses YouTube API Services · <Link to="/privacy">นโยบายความเป็นส่วนตัว</Link> · <Link to="/terms">ข้อกำหนดการใช้งาน</Link></p>
        {online && <p className="s presence"><i className="dot" aria-hidden /> ตอนนี้มี {online.total} คนออนไลน์</p>}
      </div>
      <div className="art"><Mascot pose="hero" h={480} className="bob" /></div>
    </main>
  )
}

if ('serviceWorker' in navigator && import.meta.env.PROD) addEventListener('load', () => navigator.serviceWorker.register('/sw.js'))

ReactDOM.createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/host/:code" element={<Host />} />
      <Route path="/r/:code" element={<Singer />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route path="/terms" element={<Terms />} />
    </Routes>
  </BrowserRouter>
)
