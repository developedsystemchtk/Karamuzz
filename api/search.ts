import type { VercelRequest, VercelResponse } from '@vercel/node'

const parseId = (s: string) => s.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:[^#\s]*&)?v=|shorts\/|embed\/|live\/|v\/))([\w-]{11})/)?.[1] ?? null
const decode = (s: string) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
const SB = process.env.VITE_SUPABASE_URL
const SBK = process.env.VITE_SUPABASE_ANON_KEY
// ตัดเครดิต 1 ครั้งต่อการค้นหาที่ถึง YouTube จริง (ผลที่แคชบน CDN ไม่เรียกฟังก์ชันนี้ จึงไม่เสียเครดิต)
async function credit(exhausted = false): Promise<{ ok: boolean } | null> {
  try {
    const r = await fetch(`${SB}/rest/v1/rpc/use_search_credit`, {
      method: 'POST',
      headers: { apikey: SBK!, Authorization: `Bearer ${SBK}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_secret: process.env.CREDIT_SECRET, p_exhausted: exhausted }),
    })
    return r.ok ? await r.json() : null
  } catch { return null }
}
const thumb = (id: string) => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const q = String(req.query.q ?? '').trim().slice(0, 100)
  if (!q) return res.status(400).json({ error: 'empty' })
  try {
    const id = parseId(q)
    if (id) { // วางลิงก์/ไอดี: ใช้ oEmbed ไม่เสียโควตา
      const o = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent('https://www.youtube.com/watch?v=' + id)}`)
      if (o.status === 401) return res.status(403).json({ error: 'not_embeddable' })
      if (!o.ok) return res.status(404).json({ error: 'video_not_found' })
      const d = await o.json()
      return res.json({ items: [{ videoId: id, title: d.title, thumbnail: thumb(id), channel: d.author_name }] })
    }
    const key = process.env.YOUTUBE_API_KEY
    if (!key) return res.status(500).json({ error: 'no_api_key' })
    const c = await credit()
    if (c && !c.ok) return res.status(429).json({ error: 'no_credits' })
    const params = new URLSearchParams({ part: 'snippet', type: 'video', videoEmbeddable: 'true', maxResults: '12', q: q.toLowerCase(), key })
    const r = await fetch(`https://www.googleapis.com/youtube/v3/search?${params}`)
    const d = await r.json()
    if (!r.ok) {
      const quota = d.error?.errors?.[0]?.reason === 'quotaExceeded'
      if (quota) await credit(true)
      return res.status(502).json({ error: quota ? 'quota' : 'youtube_error' })
    }
    res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate')
    res.json({ items: d.items.map((i: any) => ({ videoId: i.id.videoId, title: decode(i.snippet.title), thumbnail: thumb(i.id.videoId), channel: decode(i.snippet.channelTitle) })) })
  } catch {
    res.status(502).json({ error: 'youtube_error' })
  }
}
