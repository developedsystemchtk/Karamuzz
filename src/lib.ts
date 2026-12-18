import { createClient } from '@supabase/supabase-js'
import { useCallback, useEffect, useState } from 'react'

export const supabase = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY)

export type Song = { id: number; video_id: string; title: string; singer: string; status: 'queued' | 'playing'; pos: number }
export type Result = { videoId: string; title: string; thumbnail: string; channel: string }

export const thumb = (id: string) => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`
export const hostKey = (code: string) => `karaoke.host.${code}`

const errors: Record<string, string> = {
  room_not_found: 'ไม่พบห้องนี้',
  bad_input: 'ข้อมูลไม่ถูกต้อง',
  singer_limit: 'คุณต่อคิวครบ 5 เพลงแล้ว',
  wrong_code: 'รหัสไม่ถูกต้อง',
  locked: 'ใส่รหัสผิดหลายครั้ง รอสักครู่แล้วลองใหม่',
  duplicate: 'เพลงนี้อยู่ในคิวแล้ว',
  queue_full: 'คิวเต็มแล้ว ลองใหม่อีกครั้งภายหลัง',
  forbidden: 'ไม่มีสิทธิ์ควบคุมห้องนี้',
  quota: 'โควตาค้นหาวันนี้เต็มแล้ว ลองวางลิงก์ YouTube ของเพลงแทน',
  no_credits: 'เครดิตค้นหาวันนี้หมดแล้ว วางลิงก์ YouTube ของเพลงแทนได้ ไม่เสียเครดิต',
  not_embeddable: 'วิดีโอนี้ไม่อนุญาตให้เล่นนอก YouTube ลองเลือกลิงก์อื่น',
  no_era_match: 'หาเพลงช่วงปีนั้นไม่ได้ ลองขยายช่วงปี หรือเปลี่ยนเป็น "ทั้งหมด"',
  no_match: 'หาเพลงแนวใกล้เคียงกับเพลงก่อนหน้าไม่ได้ ลองสุ่มใหม่ หรือรอให้มีเพลงอื่นในคิว',
  random_failed: 'สุ่มเพลงไม่สำเร็จ ลองใหม่อีกครั้ง',
  video_not_found: 'ไม่พบวิดีโอจากลิงก์นี้',
}
export const errText = (m?: string) => errors[Object.keys(errors).find(k => m?.includes(k)) ?? ''] ?? 'เกิดข้อผิดพลาด ลองใหม่อีกครั้ง'

export async function searchYouTube(q: string): Promise<Result[]> {
  const r = await fetch(`/api/search?q=${encodeURIComponent(q)}`)
  const body = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(body.error ?? 'search_failed')
  return body.items
}

export function useQueue(code: string) {
  const [roomId, setRoomId] = useState<string | null>(null)
  const [items, setItems] = useState<Song[]>([])
  const [state, setState] = useState<'loading' | 'ok' | 'missing'>('loading')

  useEffect(() => {
    supabase.from('rooms').select('id').eq('code', code).maybeSingle()
      .then(({ data }) => (data ? setRoomId(data.id) : setState('missing')))
  }, [code])

  const refetch = useCallback(async () => {
    if (!roomId) return
    const { data } = await supabase.from('queue_items').select('id,video_id,title,singer,status,pos')
      .eq('room_id', roomId).in('status', ['queued', 'playing']).order('pos').order('id')
    if (data) { setItems(data as Song[]); setState('ok') }
  }, [roomId])

  useEffect(() => {
    if (!roomId) return
    refetch()
    const ch = supabase.channel(`queue:${roomId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'queue_items', filter: `room_id=eq.${roomId}` }, refetch)
      .subscribe()
    const poll = setInterval(refetch, 15000) // เผื่อ realtime หลุด
    const onVis = () => document.visibilityState === 'visible' && refetch()
    document.addEventListener('visibilitychange', onVis)
    return () => { supabase.removeChannel(ch); clearInterval(poll); document.removeEventListener('visibilitychange', onVis) }
  }, [roomId, refetch])

  return {
    state, refetch,
    playing: items.find(i => i.status === 'playing') ?? null,
    queued: items.filter(i => i.status === 'queued'),
  }
}

export type Credits = { limit: number; used: number; remaining: number }

export function useCredits() {
  const [credits, setCredits] = useState<Credits | null>(null)
  const load = useCallback(async () => {
    const { data } = await supabase.rpc('search_credits')
    if (data) setCredits(data as Credits)
  }, [])
  useEffect(() => {
    load()
    const ch = supabase.channel('credits')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'search_usage' }, load).subscribe()
    const t = setInterval(load, 60000)
    return () => { supabase.removeChannel(ch); clearInterval(t) }
  }, [load])
  return { credits, reload: load }
}

// เครดิตรีเซ็ตเที่ยงคืนเวลา Pacific (ตามโควตา YouTube) แสดงเป็นเวลาท้องถิ่นของผู้ใช้
export function resetTimeText(): string {
  const now = new Date()
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Los_Angeles', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(now).map(x => [x.type, x.value]))
  const ptAsUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second)
  const ms = 86400000 - (ptAsUtc % 86400000)
  return new Date(now.getTime() + ms).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) + ' น.'
}

export function useInstall() {
  const [evt, setEvt] = useState<any>(null)
  const standalone = matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true
  const [installed, setInstalled] = useState(standalone)
  useEffect(() => {
    const on = (e: Event) => { e.preventDefault(); setEvt(e) }
    const done = () => { setEvt(null); setInstalled(true) }
    addEventListener('beforeinstallprompt', on); addEventListener('appinstalled', done)
    return () => { removeEventListener('beforeinstallprompt', on); removeEventListener('appinstalled', done) }
  }, [])
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent)
  return { installed, canInstall: !!evt, ios, install: async () => { await evt?.prompt(); setEvt(null) } }
}

export type LastRoom = { code: string; role: 'host' | 'singer' }
export const saveLastRoom = (r: LastRoom) => localStorage.setItem('karaoke.last', JSON.stringify(r))
export function getLastRoom(): LastRoom | null {
  try { return JSON.parse(localStorage.getItem('karaoke.last') ?? 'null') } catch { return null }
}

// รหัสสุ่มประจำเครื่อง ใช้นับคนออนไลน์และคนสแกน ไม่เก็บชื่อหรือข้อมูลส่วนตัว
export const visitorId = (() => {
  let v = localStorage.getItem('karaoke.vid')
  if (!v) { v = crypto.randomUUID(); localStorage.setItem('karaoke.vid', v) }
  return v
})()

// จำนวนคนออนไลน์ทั้งเว็บ และคนที่อยู่ในห้องนี้ (นับเฉพาะฝั่งคนร้อง) ผ่าน Realtime Presence
export function useOnline(room: string | null, role: 'home' | 'host' | 'singer') {
  const [online, setOnline] = useState<{ total: number; inRoom: number } | null>(null)
  useEffect(() => {
    const ch = supabase.channel('online', { config: { presence: { key: visitorId } } })
    // เครื่องของเจ้าของห้อง (หน้าทีวี หรือเครื่องที่ถือโทเคนของห้องนี้) ไม่นับเป็นผู้ใช้
    const sync = () => {
      const st = ch.presenceState() as Record<string, any[]>
      const users = Object.keys(st).filter(k => !st[k].some(m => m.owner))
      setOnline({ total: users.length, inRoom: users.filter(k => st[k].some(m => m.room === room && m.role === 'singer')).length })
    }
    ch.on('presence', { event: 'sync' }, sync)
      .subscribe(async status => { if (status === 'SUBSCRIBED') await ch.track({ room, role, owner: role === 'host' || (!!room && !!localStorage.getItem(hostKey(room))) }) })
    return () => { supabase.removeChannel(ch) }
  }, [room, role])
  return online
}

// จำนวนเครื่องที่เปิดลิงก์ห้องนี้ (สแกน QR) สะสม
export function useScans(code: string) {
  const [scans, setScans] = useState<number | null>(null)
  useEffect(() => {
    const load = async () => {
      const { data } = await supabase.from('rooms').select('scans').eq('code', code).maybeSingle()
      if (data) setScans(data.scans)
    }
    load()
    const ch = supabase.channel(`scans:${code}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'rooms', filter: `code=eq.${code}` }, p => setScans((p.new as { scans: number }).scans))
      .subscribe()
    const t = setInterval(load, 30000)
    return () => { supabase.removeChannel(ch); clearInterval(t) }
  }, [code])
  return scans
}

// ---- ลิงก์ YouTube (ไม่เสียเครดิตค้นหา) ----
export const extractUrl = (s: string) => s.match(/https?:\/\/[^\s]+/)?.[0] ?? s.trim()
export function parseVideoId(input: string): string | null {
  const s = input.trim()
  if (/^[\w-]{11}$/.test(s)) return s
  return s.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:[^#\s]*&)?v=|shorts\/|embed\/|live\/|v\/))([\w-]{11})/)?.[1] ?? null
}
export const isPlaylistLink = (s: string) => /youtube\.com\/playlist/.test(s) || (/[?&]list=/.test(s) && !/[?&]v=/.test(s))

// ชาเลนจ์สุ่มเพลง: แนวเดียวกับเพลงอ้างอิง หรือย้อนเวลาตามช่วงปี (ทั้งสองแบบใช้ 1 เครดิต)
export type Challenge = {
  ref?: { artist: string; title: string }
  pick: { artist: string; title: string; year: number | null; genre: string | null; album: string | null }
  item: Result
}
export type EraSettings = { from: number; to: number; region: 'all' | 'th' | 'intl' }
export async function randomChallenge(p: { title: string } | EraSettings): Promise<Challenge> {
  const qs = 'title' in p ? `title=${encodeURIComponent(p.title)}` : `from=${p.from}&to=${p.to}&region=${p.region}`
  const r = await fetch(`/api/random?${qs}`)
  const body = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(body.error ?? 'random_failed')
  return body
}

const GENRES: Record<string, string> = {
  Pop: 'ป็อป', Rock: 'ร็อก', Dance: 'แดนซ์', 'Rap/Hip Hop': 'แร็ป/ฮิปฮอป', 'R&B': 'อาร์แอนด์บี', Alternative: 'อัลเทอร์เนทีฟ',
  Electro: 'อิเล็กทรอนิกส์', Reggae: 'เร็กเก้', Country: 'คันทรี', Jazz: 'แจ๊ส', Classical: 'คลาสสิก', Metal: 'เมทัล',
  Folk: 'โฟล์ก', Blues: 'บลูส์', 'Latin Music': 'ละติน', 'Asian Music': 'เพลงเอเชีย', 'Soul & Funk': 'โซล/ฟังก์', 'Films/Games': 'เพลงประกอบ',
}
export const genreTh = (g: string) => GENRES[g] ?? g
