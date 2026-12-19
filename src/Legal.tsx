import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Logo, YouTubeMark } from './ui'

const CONTACT = import.meta.env.VITE_CONTACT_EMAIL as string | undefined
type Lang = 'en' | 'th'
type Doc = { title: string; updated: string; sections: { h: string; p: string[] }[] }

const contact = (l: Lang) => CONTACT ?? (l === 'en' ? '(contact email not set yet)' : '(ยังไม่ได้ตั้งอีเมลติดต่อ)')
const YT_TOS = 'https://www.youtube.com/t/terms'
const G_PRIVACY = 'http://www.google.com/policies/privacy'

const privacy = (l: Lang): Doc => l === 'en' ? {
  title: 'Privacy Policy', updated: 'Last updated: 14 December 2026',
  sections: [
    { h: 'Who we are', p: ['Karamuzz is a free karaoke queue web app at https://karamuzz.vercel.app, run by an independent developer. Contact: ' + contact(l) + '.'] },
    { h: 'YouTube API Services', p: [
      'Karamuzz uses YouTube API Services. By using Karamuzz you agree to be bound by the YouTube Terms of Service (' + YT_TOS + '). The Google Privacy Policy (' + G_PRIVACY + ') applies to data handled by YouTube and Google.',
      'We use the YouTube Data API only to search public videos (search.list) and the YouTube embedded player to play them. We do not use OAuth, we never ask you to sign in with Google, we do not access any Google or YouTube account data, and we do not download or store video or audio files.',
      'Because we do not use OAuth, there is no Google account access to revoke. Anyway, you can review the apps connected to your Google account at https://security.google.com/settings/security/permissions.'] },
    { h: 'What we collect', p: [
      'Display name: the name you type when joining a room. It is shown on the room screen next to your songs and is saved in your browser.',
      'Song selections: the YouTube video ID, video title and the display name for each song added to a room queue.',
      'Random device ID: a random identifier stored in your browser, used to count people online and to count each device once when it opens a room link. It contains no personal information.',
      'Room data: a room code, and for the room owner a secret token stored in the owner’s browser.',
      'Search text you type is sent to our server and forwarded to YouTube to get results. We do not store it. Our hosting provider may keep standard technical request logs.'] },
    { h: 'How we use it', p: ['Only to run the service: show the queue in real time, play the next song, count online users and search credits, and prevent abuse. We do not sell data, show ads, or build advertising profiles.'] },
    { h: 'Third parties and cookies', p: [
      'YouTube / Google: the embedded player may set cookies and collect data under the Google Privacy Policy. If you are signed in to YouTube Premium in the same browser you may see fewer ads, depending on your settings.',
      'Supabase (database and realtime) and Vercel (hosting) process data on our behalf.',
      'Deezer (public API): for the random-song challenge, the title of a song already in the queue, or the year range and region you choose, is sent to Deezer to find similar or era-matching songs. No personal data is sent. For Thai songs by year, the same challenge searches Apple’s public iTunes Search API with common Thai words; no personal data is sent.',
      'Our app stores a few items in your browser (display name, device ID, room owner token) and caches its own static files for faster loading.'] },
    { h: 'Retention and deletion', p: [
      'All room data (rooms, queue items including video titles, display names and device IDs) is deleted automatically 30 days after the room was created. YouTube API data is not kept longer than 30 days. Search results may be cached for up to 24 hours.',
      'To delete your data earlier, clear this site’s data in your browser, or email ' + contact(l) + ' with the room code and we will delete the room.'] },
    { h: 'Changes', p: ['We may update this policy. The date above shows the latest version.'] },
  ] } : {
  title: 'นโยบายความเป็นส่วนตัว', updated: 'อัปเดตล่าสุด: 14 ธันวาคม 2569',
  sections: [
    { h: 'เราคือใคร', p: ['Karamuzz เป็นเว็บแอปคิวเพลงคาราโอเกะที่ใช้ฟรี ที่ https://karamuzz.vercel.app ดำเนินการโดยนักพัฒนาอิสระ ติดต่อ: ' + contact(l)] },
    { h: 'YouTube API Services', p: [
      'Karamuzz ใช้ YouTube API Services การใช้งานถือว่าคุณยอมรับข้อกำหนดการใช้งานของ YouTube (' + YT_TOS + ') และข้อมูลที่ YouTube และ Google จัดการอยู่ภายใต้นโยบายความเป็นส่วนตัวของ Google (' + G_PRIVACY + ')',
      'เราใช้ YouTube Data API เพื่อค้นหาวิดีโอสาธารณะเท่านั้น (search.list) และใช้ตัวเล่นฝังของ YouTube เพื่อเล่นเพลง เราไม่ใช้ OAuth ไม่ขอให้ลงชื่อเข้าใช้ด้วย Google ไม่เข้าถึงข้อมูลบัญชี Google หรือ YouTube และไม่ดาวน์โหลดหรือเก็บไฟล์วิดีโอหรือเสียง',
      'เมื่อไม่ได้ใช้ OAuth จึงไม่มีสิทธิ์เข้าถึงบัญชีให้เพิกถอน แต่ตรวจดูแอปที่เชื่อมกับบัญชีของคุณได้ที่ https://security.google.com/settings/security/permissions'] },
    { h: 'ข้อมูลที่เก็บ', p: [
      'ชื่อที่แสดง: ชื่อที่คุณพิมพ์ตอนเข้าห้อง แสดงบนหน้าจอห้องข้างเพลงของคุณ และจำไว้ในเบราว์เซอร์ของคุณ',
      'เพลงที่เลือก: รหัสวิดีโอ ชื่อวิดีโอ และชื่อที่แสดงของคนที่ต่อคิว',
      'รหัสเครื่องแบบสุ่ม: เก็บในเบราว์เซอร์ ใช้นับคนออนไลน์และนับเครื่องที่เปิดลิงก์ห้องครั้งเดียวต่อเครื่อง ไม่มีข้อมูลส่วนตัว',
      'ข้อมูลห้อง: รหัสห้อง และสำหรับเจ้าของห้อง มีโทเคนลับเก็บในเบราว์เซอร์ของเจ้าของ',
      'ข้อความที่คุณค้นหาจะถูกส่งไปที่เซิร์ฟเวอร์ของเราและส่งต่อให้ YouTube เพื่อหาผลลัพธ์ เราไม่เก็บไว้ ผู้ให้บริการโฮสติ้งอาจเก็บบันทึกคำขอทางเทคนิคตามปกติ'] },
    { h: 'ใช้ข้อมูลอย่างไร', p: ['ใช้เพื่อให้บริการเท่านั้น คือแสดงคิวแบบเรียลไทม์ เล่นเพลงถัดไป นับคนออนไลน์และเครดิตค้นหา และป้องกันการใช้งานผิดปกติ เราไม่ขายข้อมูล ไม่แสดงโฆษณา และไม่สร้างโปรไฟล์เพื่อการโฆษณา'] },
    { h: 'บุคคลที่สามและคุกกี้', p: [
      'YouTube / Google: ตัวเล่นฝังอาจตั้งคุกกี้และเก็บข้อมูลตามนโยบายของ Google ถ้าคุณลงชื่อเข้าใช้ YouTube Premium ในเบราว์เซอร์เดียวกัน อาจเห็นโฆษณาน้อยลงตามการตั้งค่า',
      'Supabase (ฐานข้อมูลและเรียลไทม์) และ Vercel (โฮสติ้ง) ประมวลผลข้อมูลแทนเรา',
      'Deezer (API สาธารณะ): ฟีเจอร์ชาเลนจ์สุ่มเพลงจะส่งชื่อเพลงที่อยู่ในคิว หรือช่วงปีและประเภทที่คุณเลือก ไปที่ Deezer เพื่อหาเพลงที่คล้ายกันหรือตรงช่วงปี ไม่มีการส่งข้อมูลส่วนตัว ส่วนการสุ่มเพลงไทยตามปีจะค้นใน iTunes Search API ของ Apple ด้วยคำไทยทั่วไป โดยไม่ส่งข้อมูลส่วนตัวเช่นกัน',
      'แอปเก็บข้อมูลไม่กี่อย่างในเบราว์เซอร์ (ชื่อที่แสดง รหัสเครื่อง โทเคนเจ้าของห้อง) และแคชไฟล์ของแอปเองเพื่อให้เปิดเร็วขึ้น'] },
    { h: 'ระยะเวลาเก็บและการลบ', p: [
      'ข้อมูลห้องทั้งหมด (ห้อง คิวเพลงรวมชื่อวิดีโอ ชื่อที่แสดง และรหัสเครื่อง) ถูกลบอัตโนมัติ 30 วันหลังสร้างห้อง ข้อมูลจาก YouTube API ไม่ถูกเก็บเกิน 30 วัน ผลค้นหาอาจถูกแคชไว้สูงสุด 24 ชั่วโมง',
      'ถ้าต้องการลบก่อนกำหนด ล้างข้อมูลของเว็บนี้ในเบราว์เซอร์ หรืออีเมลมาที่ ' + contact(l) + ' พร้อมรหัสห้อง เราจะลบห้องให้'] },
    { h: 'การเปลี่ยนแปลง', p: ['เราอาจปรับปรุงนโยบายนี้ วันที่ด้านบนคือฉบับล่าสุด'] },
  ] }

const terms = (l: Lang): Doc => l === 'en' ? {
  title: 'Terms of Service', updated: 'Last updated: 14 December 2026',
  sections: [
    { h: 'The service', p: ['Karamuzz lets people in a room add songs from YouTube to a shared queue and plays them on a host screen. It is free and provided “as is”, without warranties of any kind.'] },
    { h: 'YouTube', p: ['Karamuzz uses YouTube API Services. By using Karamuzz you agree to be bound by the YouTube Terms of Service (' + YT_TOS + '). Videos belong to their owners and are played only through the YouTube embedded player. Some videos may be unavailable or show ads.'] },
    { h: 'Your use', p: ['Do not abuse the service, try to bypass its limits (for example the per-person and per-queue limits or search credits), or add content that is unlawful or infringes others’ rights. We may remove queue items or rooms, or limit access, at any time.'] },
    { h: 'Limits', p: ['Search is limited by the daily YouTube API quota, so it may be unavailable at times. To the extent allowed by law, we are not liable for loss or damage from using the service.'] },
    { h: 'Privacy and changes', p: ['See our Privacy Policy for how data is handled. We may update these terms; continued use means you accept the update. Contact: ' + contact(l) + '.'] },
  ] } : {
  title: 'ข้อกำหนดการใช้งาน', updated: 'อัปเดตล่าสุด: 14 ธันวาคม 2569',
  sections: [
    { h: 'บริการ', p: ['Karamuzz ให้คนในห้องเพิ่มเพลงจาก YouTube เข้าคิวร่วมกัน และเล่นบนหน้าจอของเจ้าของห้อง ใช้ฟรีและให้บริการตามสภาพ โดยไม่มีการรับประกันใด ๆ'] },
    { h: 'YouTube', p: ['Karamuzz ใช้ YouTube API Services การใช้งานถือว่าคุณยอมรับข้อกำหนดการใช้งานของ YouTube (' + YT_TOS + ') วิดีโอเป็นของเจ้าของ และเล่นผ่านตัวเล่นฝังของ YouTube เท่านั้น บางวิดีโออาจเล่นไม่ได้หรือมีโฆษณา'] },
    { h: 'การใช้งานของคุณ', p: ['ห้ามใช้บริการในทางที่ผิด พยายามเลี่ยงข้อจำกัด (เช่น จำนวนเพลงต่อคน ความยาวคิว หรือเครดิตค้นหา) หรือเพิ่มเนื้อหาที่ผิดกฎหมายหรือละเมิดสิทธิ์ผู้อื่น เราอาจลบเพลง ห้อง หรือจำกัดการเข้าถึงได้ทุกเมื่อ'] },
    { h: 'ข้อจำกัด', p: ['การค้นหาถูกจำกัดด้วยโควตา YouTube API รายวัน จึงอาจใช้ไม่ได้บางช่วง เท่าที่กฎหมายอนุญาต เราไม่รับผิดชอบต่อความเสียหายจากการใช้บริการ'] },
    { h: 'ความเป็นส่วนตัวและการเปลี่ยนแปลง', p: ['ดูวิธีจัดการข้อมูลในนโยบายความเป็นส่วนตัว เราอาจปรับข้อกำหนดนี้ การใช้งานต่อหมายถึงยอมรับฉบับใหม่ ติดต่อ: ' + contact(l)] },
  ] }

function Doc({ kind }: { kind: 'privacy' | 'terms' }) {
  const [lang, setLang] = useState<Lang>('en')
  const wide = new URLSearchParams(location.search).has('shot') // ?shot=1 จัดสองคอลัมน์ ถ่ายภาพหลักฐานให้พอดีหนึ่งจอ
  const d = (kind === 'privacy' ? privacy : terms)(lang)
  return (
    <main className={`legal${wide ? ' wide' : ''}`}>
      <header className="bar"><Logo /><div className="row"><button className={lang === 'en' ? 'hot' : ''} onClick={() => setLang('en')}>English</button><button className={lang === 'th' ? 'hot' : ''} onClick={() => setLang('th')}>ไทย</button></div></header>
      <article className="card">
        <p className="src"><YouTubeMark /> Karamuzz uses YouTube API Services</p>
        <h1>{d.title}</h1>
        <p className="s">{d.updated}</p>
        {d.sections.map(s => <section key={s.h}><h2>{s.h}</h2>{s.p.map((t, i) => <p key={i}>{t}</p>)}</section>)}
      </article>
      <p className="s"><Link to="/">← Karamuzz</Link> · <Link to={kind === 'privacy' ? '/terms' : '/privacy'}>{kind === 'privacy' ? 'Terms of Service' : 'Privacy Policy'}</Link></p>
    </main>
  )
}
export const Privacy = () => <Doc kind="privacy" />
export const Terms = () => <Doc kind="terms" />
