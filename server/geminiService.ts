import { GoogleGenAI, Type } from '@google/genai';

function getApiKey(): string {
  return (process.env.GEMINI_API_KEY || '').trim();
}

function getTextModel(): string {
  return (process.env.GEMINI_TEXT_MODEL || 'gemini-2.5-flash').trim();
}

function getTtsModel(useDesignModel: boolean): string {
  const configured = useDesignModel
    ? process.env.GEMINI_TTS_DESIGN_MODEL
    : process.env.GEMINI_TTS_MODEL;
  return (configured || (useDesignModel ? 'gemini-2.5-flash-preview-tts' : 'gemini-2.5-flash-preview-tts')).trim();
}

export function hasGeminiKey(): boolean {
  const key = getApiKey();
  return key.length > 0 && key !== 'MY_GEMINI_API_KEY';
}

function getAiClient(): GoogleGenAI {
  const apiKey = getApiKey();
  if (!hasGeminiKey()) {
    throw new Error('GEMINI_API_KEY is not configured in server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getTtsClient(): GoogleGenAI {
  const apiKey = getApiKey();
  if (!hasGeminiKey()) {
    throw new Error('GEMINI_API_KEY is not configured in server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export async function generateDirectorPlan(params: {
  topic: string;
  script?: string;
  style?: string;
  aspectRatio?: string;
  sceneCount?: number;
  targetDuration?: number;
}) {
  if (!hasGeminiKey()) {
    const count = Math.min(Math.max(params.sceneCount || 6, 3), 12);
    const totalSec = Math.min(Math.max(params.targetDuration || 36, 15), 90);
    const perScene = Math.round(totalSec / count);
    const backgrounds = ['deep_gradient', 'prism_light', 'ocean_caustics', 'grid_tech', 'starfield', 'sunset_cinema'];
    const visuals = ['kinetic_text', 'shape_orb', 'light_ray', 'chart_bar', 'character_presenter', 'water_molecule'];
    return {
      projectTitle: `NOVA: ${params.topic}`,
      creativeSummary: `แผนสารคดี ${params.style || 'Cinematic Documentary'} ที่เตรียมไว้สำหรับการผลิตอัตโนมัติในความยาว ${totalSec} วินาที`,
      recommendedVoice: 'Charon',
      scenes: Array.from({ length: count }, (_, index) => ({
        title: `ฉาก ${index + 1}: ${index === 0 ? 'เปิดเรื่อง' : index === count - 1 ? 'สรุปและปิดเรื่อง' : `พัฒนาความเข้าใจ ${index}`}`,
        duration: perScene,
        backgroundType: backgrounds[index % backgrounds.length],
        primaryColor: index % 2 === 0 ? '#38BDF8' : '#8B5CF6',
        secondaryColor: index % 2 === 0 ? '#F59E0B' : '#22D3EE',
        headline: index === 0 ? params.topic : index === count - 1 ? 'สรุปแก่นเรื่อง' : `มุมมองสำคัญ ${index}`,
        subheadline: index === 0 ? 'Hook เปิดเรื่องด้วยภาพและความเร็วที่ชัดเจน' : 'เล่าอย่างกระชับ เชื่อมโยงปัจจัยและผลลัพธ์',
        visualType: visuals[index % visuals.length],
        animationPreset: ['kinetic_pop', 'fade_slide_up', 'orbit', 'chart_grow', 'ray_sweep', 'float_wave'][index % 6],
        cameraNote: 'Camera drift พร้อม Keyframe ที่ชัดเจน',
        startZoom: 0.92,
        endZoom: 1.12,
        startX: -2,
        endX: 3,
        transitionType: ['crossfade', 'wipe_left', 'zoom_cut', 'slide_up'][index % 4],
        sfxType: index === 0 ? 'riser' : index === count - 1 ? 'chime' : 'documentary_pad',
        voiceText: index === 0
          ? `${params.topic} คือเรื่องที่น่าตั้งคำถาม เพราะแต่ละมุมมองช่วยให้เราเข้าใจภาพรวมได้ดีขึ้น`
          : `พิจารณาองค์ประกอบสำคัญของ ${params.topic} จากหลักการที่เห็นได้ชัด และเชื่อมโยงไปสู่ข้อสรุป`,
        voiceStyle: 'Clear, natural Thai documentary narrator',
        subtitleText: index === 0 ? `${params.topic} — เปิดเรื่อง` : `มุมมองสำคัญ ${index}`,
        chartData: index === 3 ? [
          { label: 'พื้นฐาน', value: 72, color: '#38BDF8' },
          { label: 'บริบท', value: 86, color: '#8B5CF6' },
          { label: 'ผลลัพธ์', value: 64, color: '#F59E0B' },
        ] : undefined,
      })),
      provider: 'nova-local',
    };
  }

  const ai = getAiClient();
  const count = Math.min(Math.max(params.sceneCount || 6, 3), 12);
  const totalSec = Math.min(Math.max(params.targetDuration || 36, 15), 90);
  const perScene = Math.max(3, Math.round(totalSec / count));

  const prompt = `คุณคือ AI Director ระดับโลกของ NOVA AI Studio
สร้างแผนการผลิตวิดีโอแอนิเมชันและสารคดีภาษาไทยแบบละเอียดสำหรับ:
- หัวข้อ: ${params.topic}
- สไตล์: ${params.style || 'Cinematic Documentary'}
- สัดส่วนภาพ: ${params.aspectRatio || '16:9'}
- จำนวนฉาก: ${count} ฉาก (ฉากละประมาณ ${perScene} วินาที)
${params.script ? `- สคริปต์ตั้งต้นจากผู้ใช้:\n${params.script}` : ''}

ข้อกำหนด:
1. ทุกฉากต้องมี visualType ที่เหมาะสม ('kinetic_text', 'chart_bar', 'light_ray', 'water_molecule', 'glass_vs_ocean', 'character_presenter', 'shape_orb', 'shape_ring')
2. แนะนำ backgroundType ('ocean_caustics', 'prism_light', 'deep_gradient', 'starfield', 'grid_tech', 'sunset_cinema')
3. แนะนำ cameraMovement (startZoom, endZoom, startX, endX), transition ('crossfade', 'wipe_left', 'zoom_cut', 'slide_up'), และ sfxType ('ocean_ambience', 'whoosh', 'chime', 'riser', 'documentary_pad', 'none')
4. เขียนบทพากย์ภาษาไทย (voiceText) และคำบรรยายภาษาไทย (subtitleText) ให้กระชับ อ่านจบพอดีกับความยาวฉาก
5. ถ้าฉากใดเหมาะกับการแสดงข้อมูล ให้สร้าง chartData (3-5 รายการ)`;

  const response = await ai.models.generateContent({
    model: getTextModel(),
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          projectTitle: { type: Type.STRING },
          creativeSummary: { type: Type.STRING },
          recommendedVoice: { type: Type.STRING },
          scenes: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                duration: { type: Type.NUMBER },
                backgroundType: { type: Type.STRING },
                primaryColor: { type: Type.STRING },
                secondaryColor: { type: Type.STRING },
                headline: { type: Type.STRING },
                subheadline: { type: Type.STRING },
                visualType: { type: Type.STRING },
                animationPreset: { type: Type.STRING },
                cameraNote: { type: Type.STRING },
                startZoom: { type: Type.NUMBER },
                endZoom: { type: Type.NUMBER },
                startX: { type: Type.NUMBER },
                endX: { type: Type.NUMBER },
                transitionType: { type: Type.STRING },
                sfxType: { type: Type.STRING },
                voiceText: { type: Type.STRING },
                voiceStyle: { type: Type.STRING },
                subtitleText: { type: Type.STRING },
                chartData: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      label: { type: Type.STRING },
                      value: { type: Type.NUMBER },
                      color: { type: Type.STRING },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  const raw = (response.text || '{}').trim();
  return JSON.parse(raw);
}

export async function generateIdeas(topic: string, category: string) {
  if (!hasGeminiKey()) {
    return [
      { title: `เปิดภาพ ${topic} อย่างน่าทึ่ง`, hook: `ทำไมเรื่องนี้ถึงเปลี่ยนมุมมองของเราได้`, angle: 'เริ่มจากความอยากรู้แล้วขยายสู่หลักการ', recommendedFormat: 'Cinematic Documentary' },
      { title: `เข้าใจ ${topic} ใน 3 ขั้นตอน`, hook: 'มีเพียงสามคำถามที่พาเราไปถึงคำตอบ', angle: 'อธิบายแบบลำดับขั้นพร้อมกราฟเปรียบเทียบ', recommendedFormat: 'Explainer Kinetic' },
      { title: `ด้านที่คนมักมองข้ามของ ${topic}`, hook: 'สิ่งที่ดูเงียบและเล็กอาจมีผลต่อทุกอย่าง', angle: 'ใช้ตัวอย่างคอนทราสต์และเหตุผลเชิงระบบ', recommendedFormat: 'Motion Graphics Essay' },
      { title: `${category}: มองอนาคตของ ${topic}`, hook: 'ถ้าแนวโน้มนี้ดำเนินต่อไป ผลจะเป็นอย่างไร', angle: 'เชื่อมอดีต ปัจจุบัน และฉากอนาคต', recommendedFormat: 'Future Visual Story' },
    ];
  }
  const ai = getAiClient();
  const response = await ai.models.generateContent({
    model: getTextModel(),
    contents: `ช่วยคิดไอเดียวิดีโอแอนิเมชันภาษาไทย 4 แนวทางสำหรับหมวดหมู่ "${category}" จากคีย์เวิร์ด "${topic}" พร้อม Hook เปิดคลิป 3 วินาทีแรก และโครงเรื่องสั้นๆ`,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            hook: { type: Type.STRING },
            angle: { type: Type.STRING },
            recommendedFormat: { type: Type.STRING },
          },
        },
      },
    },
  });
  return JSON.parse((response.text || '[]').trim());
}

export async function translateLines(lines: string[], targetLanguage: string) {
  if (!hasGeminiKey()) {
    return {
      translations: lines.map((line) => `[${targetLanguage}] ${line}`),
      provider: 'nova-local',
    };
  }
  const ai = getAiClient();
  const response = await ai.models.generateContent({
    model: getTextModel(),
    contents: `แปลข้อความคำบรรยายและบทพากย์ต่อไปนี้เป็นภาษา ${targetLanguage} โดยรักษาโทนสารคดีที่เป็นธรรมชาติและกระชับ:\n${JSON.stringify(lines)}`,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          translations: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
      },
    },
  });
  return JSON.parse((response.text || '{"translations":[]}').trim());
}

export async function synthesizeGeminiSpeech(params: {
  text: string;
  voiceName: 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';
  style?: string;
  useDesignModel?: boolean;
}): Promise<Buffer> {
  const ttsAi = getTtsClient();
  const model = getTtsModel(Boolean(params.useDesignModel));
  const validVoices = new Set(['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr']);
  const voiceName = validVoices.has(params.voiceName) ? params.voiceName : 'Kore';

  const response = await ttsAi.models.generateContent({
    model,
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: params.text,
            speechMetadata: {
              style: params.style || 'Clear, natural Thai documentary narrator',
            },
          },
        ],
      },
    ],
    config: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName },
        },
      },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) {
    throw new Error('Gemini TTS did not return audio data.');
  }
  return Buffer.from(base64Audio, 'base64');
}
