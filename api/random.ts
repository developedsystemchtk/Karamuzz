import type { VercelRequest, VercelResponse } from '@vercel/node'

const SB = process.env.VITE_SUPABASE_URL
const SBK = process.env.VITE_SUPABASE_ANON_KEY
const DZ = 'https://api.deezer.com'

// ตัดเครดิต 1 ครั้งต่อการสุ่ม (การค้นหา YouTube ที่ใช้โควตาจริง) ถ้าระบบเครดิตล่มให้ทำงานต่อ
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

const dz = async (path: string) => {
  const r = await fetch(DZ + path, { signal: AbortSignal.timeout(6000) })
  if (!r.ok) throw new Error('deezer')
  return r.json()
}
const decode = (s: string) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
// ตัดคำที่ไม่ใช่ชื่อเพลงออกจากชื่อวิดีโอคาราโอเกะ เพื่อให้ค้นหาเจอ
const clean = (t: string) => t
  .replace(/[(\[【（].*?[)\]】）]/g, ' ')
  .replace(/karaoke|instrumental|official|lyrics?|music video|\bmv\b|backing track|no vocal|คาราโอเกะ|เนื้อเพลง|ซับไทย|\bhd\b|\b4k\b/gi, ' ')
  .replace(/\s+/g, ' ').trim()
const shuffle = <T,>(a: T[]) => a.map(v => [Math.random(), v] as const).sort((x, y) => x[0] - y[0]).map(x => x[1])

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store') // ทุกครั้งต้องสุ่มใหม่
  const title = clean(String(req.query.title ?? '').slice(0, 150))
  if (!title) return res.status(400).json({ error: 'empty' })
  try {
    // 1) หาเพลงต้นทางและศิลปิน  2) ศิลปินที่เกี่ยวข้อง  3) เพลงดังของศิลปินที่สุ่มได้
    const found = await dz(`/search?q=${encodeURIComponent(title)}&limit=5`)
    const seed = found.data?.[0]
    if (!seed) return res.status(404).json({ error: 'no_match' })
    const related = await dz(`/artist/${seed.artist.id}/related?limit=15`)
    const artists: { id: number; name: string }[] = related.data?.length ? related.data : [seed.artist]

    let pick: { artist: string; title: string } | null = null
    for (const a of shuffle(artists).slice(0, 4)) {
      const top = await dz(`/artist/${a.id}/top?limit=15`)
      const tracks = (top.data ?? []).filter((t: any) => t.title && t.title.toLowerCase() !== String(seed.title).toLowerCase())
      if (tracks.length) { pick = { artist: a.name, title: shuffle<any>(tracks)[0].title }; break }
    }
    if (!pick) return res.status(404).json({ error: 'no_match' })

    // 4) หาวิดีโอคาราโอเกะของเพลงที่สุ่มได้ (ใช้ 1 เครดิต)
    const c = await credit()
    if (c && !c.ok) return res.status(429).json({ error: 'no_credits' })
    const key = process.env.YOUTUBE_API_KEY
    if (!key) return res.status(500).json({ error: 'no_api_key' })
    const params = new URLSearchParams({ part: 'snippet', type: 'video', videoEmbeddable: 'true', maxResults: '3', q: `${pick.artist} ${pick.title} karaoke`, key })
    const r = await fetch(`https://www.googleapis.com/youtube/v3/search?${params}`)
    const d = await r.json()
    if (!r.ok) {
      const quota = d.error?.errors?.[0]?.reason === 'quotaExceeded'
      if (quota) await credit(true)
      return res.status(502).json({ error: quota ? 'quota' : 'youtube_error' })
    }
    const v = d.items?.[0]
    if (!v) return res.status(404).json({ error: 'no_match' })
    res.json({
      ref: { artist: seed.artist.name, title: seed.title },
      pick,
      item: { videoId: v.id.videoId, title: decode(v.snippet.title), thumbnail: `https://i.ytimg.com/vi/${v.id.videoId}/mqdefault.jpg`, channel: decode(v.snippet.channelTitle) },
    })
  } catch {
    res.status(502).json({ error: 'random_failed' })
  }
}
