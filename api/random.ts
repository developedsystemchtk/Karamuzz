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
// ตัดเครื่องหมายและช่องว่างออก เพื่อเทียบว่าชื่อวิดีโอมีชื่อเพลงอยู่จริง
const norm = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '')
const shuffle = <T,>(a: T[]) => a.map(v => [Math.random(), v] as const).sort((x, y) => x[0] - y[0]).map(x => x[1])

// ตรวจภาษาของเพลงจากตัวอักษรไทยในชื่อเพลง/ศิลปิน/อัลบั้ม (เพลงไทยที่ใช้ชื่อภาษาอังกฤษล้วนจะไม่ถูกนับว่าเป็นเพลงไทย)
const THAI = /[\u0E00-\u0E7F]/
const fitsRegion = (t: any, region: string) => {
  if (region === 'all') return true
  const isTh = THAI.test(`${t.title} ${t.artist?.name ?? ''} ${t.album?.title ?? ''}`)
  return region === 'th' ? isTh : !isTh
}

type Detail = { year: number | null; genre: string | null; album: string | null }
// ปีที่ออกและแนวเพลงของเพลงจาก Deezer (ล้มเหลวได้ ไม่กระทบการสุ่ม)
async function detail(t: any): Promise<Detail> {
  try {
    const [tr, al] = await Promise.all([dz(`/track/${t.id}`), t.album?.id ? dz(`/album/${t.album.id}`) : Promise.resolve(null)])
    const date = tr.release_date || al?.release_date
    return { year: date ? Number(String(date).slice(0, 4)) : null, genre: al?.genres?.data?.[0]?.name ?? null, album: t.album?.title ?? al?.title ?? null }
  } catch { return { year: null, genre: null, album: t.album?.title ?? null } }
}

// เพลงไทยตามช่วงปี: Deezer มีเพลย์ลิสต์เพลงไทยน้อย จึงใช้ iTunes Search (ร้านไทย) ค้นด้วยคำไทยทั่วไป แล้วกรองตามวันที่ออกจริง
const THAI_WORDS = ['รัก', 'ใจ', 'เธอ', 'คิดถึง', 'ฉัน', 'ฝัน', 'หัวใจ', 'ลืม', 'คืน', 'ฟ้า', 'น้ำตา', 'เหงา', 'ที่รัก', 'ขอ', 'เพียง', 'วันนี้']
async function thaiEra(from: number, to: number) {
  const words = shuffle(THAI_WORDS).slice(0, 4)
  const rs = await Promise.all(words.map(w =>
    fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(w)}&country=TH&media=music&entity=song&limit=200`, { signal: AbortSignal.timeout(5000) })
      .then(r => r.json()).then(j => (j.results ?? []) as any[]).catch(() => [] as any[])))
  const hits = rs.flat().filter(x => {
    const y = Number(String(x.releaseDate ?? '').slice(0, 4))
    return x.trackName && x.artistName && y >= from && y <= to && THAI.test(`${x.trackName} ${x.artistName}`)
  })
  if (!hits.length) return null
  const x = shuffle(hits)[0]
  return { t: { title: x.trackName as string, artist: { name: x.artistName as string } }, d: { year: Number(String(x.releaseDate).slice(0, 4)), genre: (x.primaryGenreName as string) ?? null, album: (x.collectionName as string) ?? null } as Detail }
}

// ชาเลนจ์ย้อนเวลา: หาเพลงจากเพลย์ลิสต์ "เพลงฮิตปี X" แล้วตรวจปีที่ออกจริงอยู่ในช่วงที่เลือก
async function eraPick(from: number, to: number, region: string, deadline: number) {
  const years = shuffle(Array.from({ length: to - from + 1 }, (_, i) => from + i))
  for (const y of years) {
    const be = y + 543 // เพลย์ลิสต์ไทยมักใช้ปี พ.ศ.
    const th = [`เพลงฮิต ${y}`, `เพลงไทย ${y}`, `thai hits ${y}`, `เพลงฮิต ${be}`, `เพลงไทย ${be}`]
    const intl = [`hits ${y}`, `top hits ${y}`, `best of ${y}`]
    const queries = shuffle(region === 'th' ? th : region === 'intl' ? intl : [...th, ...intl]).slice(0, 3)
    for (const q of queries) {
      if (Date.now() > deadline) return null
      const pl = await dz(`/search/playlist?q=${encodeURIComponent(q)}&limit=10`)
      const lists = (pl.data ?? []).filter((p: any) => p.nb_tracks >= 15 && (String(p.title).includes(String(y)) || (region !== 'intl' && String(p.title).includes(String(be)))))
      for (const p of shuffle<any>(lists).slice(0, 2)) {
        if (Date.now() > deadline) return null
        const tr = await dz(`/playlist/${p.id}/tracks?limit=100`)
        const cands = shuffle<any>(tr.data ?? []).filter(t => t.title && t.artist?.name && fitsRegion(t, region)).slice(0, 6)
        const details = await Promise.all(cands.map(detail))
        const i = details.findIndex(d => d.year && d.year >= from && d.year <= to)
        if (i >= 0) return { t: cands[i], d: details[i] }
      }
    }
  }
  return null
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store') // ทุกครั้งต้องสุ่มใหม่
  const deadline = Date.now() + 8000
  const fromQ = Number(req.query.from), toQ = Number(req.query.to)
  const era = Number.isInteger(fromQ) && Number.isInteger(toQ)
  try {
    let pick: { artist: string; title: string } & Detail
    let ref: { artist: string; title: string } | undefined

    if (era) {
      const thisYear = new Date().getFullYear()
      const from = Math.max(1950, Math.min(fromQ, thisYear))
      const to = Math.max(from, Math.min(toQ, thisYear, from + 9)) // ช่วงปีไม่เกิน 10 ปี
      const region = ['th', 'intl'].includes(String(req.query.region)) ? String(req.query.region) : 'all'
      const found = (region === 'th' ? await thaiEra(from, to).catch(() => null) : null) ?? await eraPick(from, to, region, deadline)
      if (!found) return res.status(404).json({ error: 'no_era_match' })
      pick = { artist: found.t.artist.name, title: found.t.title, ...found.d }
    } else {
      // แนวเดียวกับเพลงก่อนหน้า: เพลงต้นทาง → ศิลปินที่เกี่ยวข้อง → เพลงดังของศิลปินที่สุ่มได้
      const title = clean(String(req.query.title ?? '').slice(0, 150))
      if (!title) return res.status(400).json({ error: 'empty' })
      const found = await dz(`/search?q=${encodeURIComponent(title)}&limit=5`)
      const seed = found.data?.[0]
      if (!seed) return res.status(404).json({ error: 'no_match' })
      const related = await dz(`/artist/${seed.artist.id}/related?limit=15`)
      const artists: { id: number; name: string }[] = related.data?.length ? related.data : [seed.artist]
      let chosen: any = null
      for (const a of shuffle(artists).slice(0, 4)) {
        const top = await dz(`/artist/${a.id}/top?limit=15`)
        const tracks = (top.data ?? []).filter((t: any) => t.title && t.title.toLowerCase() !== String(seed.title).toLowerCase())
        if (tracks.length) { chosen = shuffle<any>(tracks)[0]; chosen.artist = chosen.artist ?? a; break }
      }
      if (!chosen) return res.status(404).json({ error: 'no_match' })
      pick = { artist: chosen.artist.name, title: chosen.title, ...(await detail(chosen)) }
      ref = { artist: seed.artist.name, title: seed.title }
    }

    // หาวิดีโอคาราโอเกะของเพลงที่สุ่มได้ (ใช้ 1 เครดิต)
    const c = await credit()
    if (c && !c.ok) return res.status(429).json({ error: 'no_credits' })
    const key = process.env.YOUTUBE_API_KEY
    if (!key) return res.status(500).json({ error: 'no_api_key' })
    const params = new URLSearchParams({ part: 'snippet', type: 'video', videoEmbeddable: 'true', maxResults: '10', q: `${pick.artist} ${pick.title} karaoke`, key })
    const r = await fetch(`https://www.googleapis.com/youtube/v3/search?${params}`)
    const d = await r.json()
    if (!r.ok) {
      const quota = d.error?.errors?.[0]?.reason === 'quotaExceeded'
      if (quota) await credit(true)
      return res.status(502).json({ error: quota ? 'quota' : 'youtube_error' })
    }
    // เลือกวิดีโอที่ชื่อมีชื่อเพลงจริง กันได้วิดีโอคนละเพลง
    const want = norm(clean(pick.title))
    const list: any[] = d.items ?? []
    const v = want ? list.find(i => norm(decode(i.snippet.title)).includes(want)) : list[0]
    if (!v) return res.status(404).json({ error: 'no_match' })
    res.json({
      ref, pick,
      item: { videoId: v.id.videoId, title: decode(v.snippet.title), thumbnail: `https://i.ytimg.com/vi/${v.id.videoId}/mqdefault.jpg`, channel: decode(v.snippet.channelTitle) },
    })
  } catch {
    res.status(502).json({ error: 'random_failed' })
  }
}
