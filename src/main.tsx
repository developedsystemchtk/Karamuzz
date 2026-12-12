import { FormEvent, useState } from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, Route, Routes, useNavigate } from 'react-router-dom'
import { hostKey, supabase } from './lib'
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
    if (error || !data) { setBusy(false); return setErr('สร้างห้องไม่สำเร็จ ตรวจสอบการตั้งค่า Supabase') }
    localStorage.setItem(hostKey(data.code), data.host_token)
    nav(`/host/${data.code}`)
  }
  function join(e: FormEvent) { e.preventDefault(); if (code.trim()) nav(`/r/${code.trim().toUpperCase()}`) }

  return (
    <main className="home">
      <h1>คาราโอเกะ</h1>
      <p>เปิดห้องบนจอทีวี ให้ทุกคนสแกน QR แล้วต่อคิวเพลงจากมือถือ เล่นจาก YouTube แบบเรียลไทม์</p>
      <div>
        <button className="hot" onClick={create} disabled={busy}>{busy ? 'กำลังสร้างห้อง…' : 'สร้างห้องคาราโอเกะ'}</button>
        {err && <p className="err">{err}</p>}
      </div>
      <form onSubmit={join} className="row">
        <input value={code} onChange={e => setCode(e.target.value)} placeholder="มีรหัสห้องแล้ว? พิมพ์ที่นี่" maxLength={5} aria-label="รหัสห้อง" />
        <button type="submit">เข้าห้อง</button>
      </form>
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
