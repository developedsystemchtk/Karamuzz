import { createClient } from '@supabase/supabase-js'
import { useCallback, useEffect, useState } from 'react'

export const supabase = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY)

export type Song = { id: number; video_id: string; title: string; singer: string; status: 'queued' | 'playing' }
export type Result = { videoId: string; title: string; thumbnail: string; channel: string }

export const hostKey = (code: string) => `karaoke.host.${code}`

const errors: Record<string, string> = {
  room_not_found: 'ไม่พบห้องนี้',
  bad_input: 'ข้อมูลไม่ถูกต้อง',
  singer_limit: 'คุณต่อคิวได้สูงสุด 3 เพลงพร้อมกัน รอให้เพลงของคุณขึ้นก่อนนะ',
  duplicate: 'เพลงนี้อยู่ในคิวแล้ว',
  queue_full: 'คิวเต็มแล้ว ลองใหม่อีกครั้งภายหลัง',
  forbidden: 'ไม่มีสิทธิ์ควบคุมห้องนี้',
  quota: 'โควตาค้นหาวันนี้เต็มแล้ว ลองวางลิงก์ YouTube ของเพลงแทน',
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
