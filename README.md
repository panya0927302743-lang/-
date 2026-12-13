# NOVA Free Studio

ระบบสร้างวิดีโอแอนิเมชัน local-first ที่ไม่ต้องใช้ Gemini, Firebase หรือ API แบบเสียค่าใช้จ่าย

## ความสามารถ

- สร้าง storyboard และฉากวิดีโอจากไอเดีย
- Preview 16:9, 9:16 และ 1:1
- สร้างเสียงพากย์ภาษาไทยออฟไลน์ด้วย espeak-ng
- ส่งออก H264/AAC MP4 ด้วย FFmpeg
- สร้างไฟล์คำบรรยาย SRT
- แก้ไขโปรเจกต์ด้วยคำสั่งพื้นฐาน
- ตรวจสุขภาพ FFmpeg, FFprobe และฟอนต์ไทย

## ติดตั้งและรัน

```bash
apt-get install -y ffmpeg espeak-ng fonts-noto-core
npm install
npm run dev
```

Production:

```bash
npm run build
npm start
```

## API

- `GET /api/health`
- `POST /api/project/create`
- `POST /api/project/edit`
- `POST /api/tts`
- `POST /api/render/create`
- `GET /api/render/download/:jobId`
- `GET /api/render/srt/:jobId`
