# NOVA AI Studio — NOVA Frame Engine V1

แพลตฟอร์มสร้างแอนิเมชัน วิดีโอสารคดี AI Director เสียงพากย์ภาษาไทย ระบบตัดต่อ Timeline 7 แทร็ก กระดานงานทีม 3 คอลัมน์แบบเรียลไทม์ และระบบส่งออกวิดีโอ MP4 จริงด้วย FFmpeg

## โครงสร้างและความสามารถที่ทำงานได้จริง

1. **NOVA Frame Engine V1 (`/src/engine/NovaFrameEngine.ts`)**
   - เรนเดอร์แบบ Deterministic Time-Driven บน HTML5 Canvas 2D + `gsap` easing (`power2.out`, `power3.inOut`, `back.out`, `sine.inOut`)
   - รองรับความละเอียด `1920×1080` (16:9), `1080×1920` (9:16), และ `1080×1080` (1:1) ที่ `30 FPS` (ปรับได้ 24/30/60 FPS)
   - รองรับ Camera Pan & Zoom, Keyframe Interpolation, Kinetic Typography ภาษาไทย, Animated Bar/Line Charts, Prism Light Spectrum, Water Molecule Scattering, 2D Presenter, และ Scene Transitions (`crossfade`, `wipe_left`, `zoom_cut`, `slide_up`)

2. **Audio Engine & Voice Studio (`/src/engine/AudioEngine.ts` + `/server/geminiService.ts`)**
   - Provider Adapter รองรับ Gemini Speech พร้อมตั้งค่า TTS model ผ่าน environment (`gemini-2.5-flash-preview-tts` เป็นค่าเริ่มต้น ผ่าน `v1beta` server-side)
   - รองรับการนำเข้าไฟล์เสียงจริงจากผู้ใช้ (`.wav`, `.mp3`, `.ogg`) และสังเคราะห์เสียงประกอบ PCM WAV จริง (`ocean_ambience`, `whoosh`, `chime`, `riser`, `documentary_pad`)
   - ซิงก์เสียงกับ Playhead บน Timeline แบบเรียลไทม์

3. **Video Rendering Engine (`/server/renderService.ts` + `/src/engine/VideoRenderClient.ts`)**
   - จับภาพแต่ละเฟรมจาก `NovaFrameEngine` ตามลำดับเวลาจริง ส่งไปยัง Express Backend แล้วรวมภาพ + เสียงพากย์ (`amix` + `adelay`) + คำบรรยาย (`.srt` / `mov_text`) ด้วย `ffmpeg` (`libx264` + `aac`)
   - ตรวจสอบความสมบูรณ์ของไฟล์ `.mp4` หลัง Render ด้วย `ffprobe` ทุกครั้ง

4. **กระดานงานทีม 3 คอลัมน์และระบบสมาชิก Firebase**
   - ลงชื่อเข้าใช้ด้วย Google (Firebase Auth) และบันทึกโปรเจกต์ Brand Kit และกระดานงานทีมขึ้น Firestore ภายใต้กฎความปลอดภัย (`firestore.rules`)
   - รองรับลิงก์แชร์บอร์ด (`?board=<boardId>`) และลากการ์ดเปลี่ยนสถานะร่วมกัน

## Dependencies และความต้องการระบบ

- **Node.js**: v22+
- **FFmpeg & FFprobe**: จำเป็นสำหรับ `/api/render/compile` และ `/api/audio/upload` (ตรวจสอบด้วย `ffmpeg -version`)
- **ฟอนต์ภาษาไทยบน Linux**: `NotoSansThai-Regular.ttf` / `NotoSansThai-Bold.ttf` (`/usr/share/fonts/truetype/noto/`)
- **NPM Packages**: `@google/genai`, `firebase`, `gsap`, `jszip`, `express`, `lucide-react`, `react`, `tailwindcss`

## API และค่าใช้จ่ายที่อาจเกิดขึ้น

- **GEMINI_API_KEY** (ตั้งค่าในฝั่ง Server / Secrets เท่านั้น ห้ามเปิดเผยใน Frontend):
  - ใช้สำหรับ AI Director / Idea Lab / Translator (`GEMINI_TEXT_MODEL`, ค่าเริ่มต้น `gemini-2.5-flash`)
  - ใช้สำหรับ Thai TTS (`GEMINI_TTS_MODEL` / `GEMINI_TTS_DESIGN_MODEL`)
  - ค่าใช้จ่ายขึ้นอยู่กับโควตาและแพ็กเกจ Gemini API ของผู้ใช้
- **Firebase (Authentication & Firestore)**:
  - ใช้แพ็กเกจฟรี Spark Tier สำหรับการทดสอบและใช้งานทั่วไป (มีโควตาอ่าน/เขียนรายวันตามเงื่อนไขของ Google Cloud / Firebase)

## การติดตั้งและรันใช้งาน

```bash
npm install
npm run dev
```

สำหรับ Production:

```bash
npm run build
npm start
```

## API ที่พร้อมใช้งาน

- `GET /api/health` — สถานะระบบ FFmpeg, FFprobe, ฟอนต์ไทย และ provider
- `GET /api/status` — provider และ capabilities แบบละเอียด
- `POST /api/agent/one-idea` — สร้าง director brief และ scene architecture จากหนึ่งไอเดีย
- `POST /api/agent/editor-command` — แปลงคำสั่งแก้ไขภาษาธรรมชาติเป็น operations
- `POST /api/agent/code-engine` — สร้าง/แก้ Canvas 2D animation code ภายใต้ sandbox validator
- `POST /api/audio/tts` / `POST /api/audio/upload` / `POST /api/audio/sfx`
- `POST /api/render/start` / `POST /api/render/frames` / `POST /api/render/compile`

ระบบมีโหมด `nova-local` อัตโนมัติเมื่อไม่มี `GEMINI_API_KEY` จึงสร้างแผนฉากและโค้ดแอนิเมชันได้โดยไม่พึ่ง API ภายนอก สำหรับ TTS และ Gemini text generation สามารถเชื่อม key ผ่าน `GEMINI_API_KEY`
