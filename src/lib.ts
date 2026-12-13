import { createClient } from '@supabase/supabase-js'
import { useCallback, useEffect, useState } from 'react'

export const supabase = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY)

export type Song = { id: number; video_id: string; title: string; singer: string; status: 'queued' | 'playing' }
export type Result = { videoId: string; title: string; thumbnail: string; channel: string }

export const thumb = (id: string) => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`
export const hostKey = (code: string) => `karaoke.host.${code}`

const errors: Record<string, string> = {
  room_not_found: 'ไม่พบห้องนี้',
  bad_input: 'ข้อมูลไม่ถูกต้อง',
  singer_limit: 'คุณต่อคิวได้สูงสุด 3 เพลงพร้อมกัน รอให้เพลงของคุณขึ้นก่อนนะ',
  duplicate: 'เพลงนี้อยู่ในคิวแล้ว',
  queue_full: 'คิวเต็มแล้ว ลองใหม่อีกครั้งภายหลัง',
  forbidden: 'ไม่มีสิทธิ์ควบคุมห้องนี้',
  quota: 'โควตาค้นหาวันนี้เต็มแล้ว ลองวางลิงก์ YouTube ของเพลงแทน',
  no_credits: 'เครดิตค้นหาวันนี้หมดแล้ว วางลิงก์ YouTube ของเพลงแทนได้ ไม่เสียเครดิต',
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
    const { data } = await supabase.from('queue_items').select('id,video_id,title,singer,status')
      .eq('room_id', roomId).in('status', ['queued', 'playing']).order('id')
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
