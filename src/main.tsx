import { FormEvent, useState } from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, Route, Routes, useNavigate } from 'react-router-dom'
import { hostKey, supabase } from './lib'
import { Logo, Mascot, Spinner, Sticker, YouTubeMark } from './ui'
import Ico from './Ico'
import Host from './Host'
import Singer from './Singer'
import './styles.css'

function Home() {
  const nav = useNavigate()
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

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
        <Logo size={34} />
        <h1>ร้องเพลงสนุก ต่อคิวง่ายจากมือถือ</h1>
        <p>เปิดห้องบนจอทีวี ให้เพื่อนสแกน QR แล้วเลือกเพลงจาก YouTube เข้าคิว คิวอัปเดตบนจอทันที</p>
        <div className="actions">
          <button className="hot big" onClick={create} disabled={busy}>
            {busy ? <><Spinner /> กำลังสร้างห้อง</> : <><Ico n="plus" /> สร้างห้องคาราโอเกะ</>}
          </button>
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
        <p className="src"><YouTubeMark /> เพลงทั้งหมดเล่นจาก YouTube</p>
      </div>
      <div className="art"><Mascot pose="hero" h={480} className="bob" /></div>
    </main>
  )
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/host/:code" element={<Host />} />
      <Route path="/r/:code" element={<Singer />} />
    </Routes>
  </BrowserRouter>
)
