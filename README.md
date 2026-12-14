# คาราโอเกะคิวเพลง (React + Supabase + YouTube)

จอทีวี (`/host/ABCDE`) เล่นเพลงจาก YouTube และแสดงคิว + QR. มือถือ (`/r/ABCDE`) ค้นหาแล้วต่อคิว. ทุกอย่างอัปเดตผ่าน Supabase Realtime.

## ตั้งค่า
1. **Supabase**: สร้างโปรเจกต์ แล้วรัน `supabase/schema.sql` ใน SQL Editor. คัดลอก Project URL และ anon key (Settings > API)
2. **YouTube**: Google Cloud Console > เปิด YouTube Data API v3 > สร้าง API key
3. **GitHub**: push โฟลเดอร์นี้ขึ้น repo
4. **Vercel**: Import repo (Framework: Vite). ตั้ง env ตาม `.env.example` แล้ว Deploy
5. รันในเครื่อง: `npm i && npx vercel dev` (`npm run dev` ไม่รัน `/api/search`)

## โควตา YouTube
ค้นหาด้วย search.list ได้ 100 ครั้งต่อวันตามค่าเริ่มต้น (ฟรี). ผลค้นหาถูกแคช 24 ชม. และการวางลิงก์ YouTube ไม่เสียโควตา. ขอเพิ่มได้ผ่านการ audit ของ YouTube

## ความปลอดภัย
เขียนข้อมูลได้ผ่านฟังก์ชัน SQL เท่านั้น. เจ้าของห้องถือ host token ใน localStorage ของเครื่องที่สร้างห้อง. จำกัด 5 เพลงต่อคน (เกินได้เมื่อใส่รหัส) และ 50 เพลงต่อคิว

## ข้อควรรู้
- วิดีโอที่ปิดการฝัง (embed) จะถูกข้ามอัตโนมัติ
- ต้องกด "เริ่มคาราโอเกะ" หนึ่งครั้งเพื่อให้เบราว์เซอร์อนุญาตเล่นเสียงอัตโนมัติ
