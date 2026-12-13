import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import crypto from 'node:crypto';
import { hasGeminiKey } from './geminiService.ts';
import { validateAnimationCode } from './sandboxValidator.ts';

function getAiClient(): GoogleGenAI {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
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

async function generateJsonWithRetry(
  ai: GoogleGenAI,
  contents: string,
  responseSchema: Record<string, unknown>
): Promise<string> {
  const modelsToTry: Array<{ model: string; useThinking: boolean }> = [
    { model: process.env.GEMINI_TEXT_MODEL || 'gemini-2.5-flash', useThinking: true },
    { model: process.env.GEMINI_TEXT_FALLBACK_MODEL || 'gemini-2.5-flash-lite', useThinking: false },
    { model: 'gemini-2.5-flash-lite', useThinking: false },
  ];

  let lastErr: unknown = null;
  for (let i = 0; i < modelsToTry.length; i++) {
    const attempt = modelsToTry[i];
    try {
      const response = await ai.models.generateContent({
        model: attempt.model,
        contents,
        config: {
          systemInstruction:
            'You are a precision JSON generator for NOVA AI Studio. Always emit compact, valid JSON matching the schema. Keep every string concise (1-2 sentences max) with zero padding, zero repeated whitespace, and exact requested array counts.',
          responseMimeType: 'application/json',
          responseSchema,
          ...(attempt.useThinking
            ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
            : {}),
        },
      });
      return (response.text || '{}').trim();
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient = /503|429|UNAVAILABLE|RESOURCE_EXHAUSTED|overloaded/i.test(msg);
      if (!isTransient || i === modelsToTry.length - 1) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 700 * (i + 1)));
    }
  }
  throw lastErr;
}

// Simple bounded cache for cost & performance optimization (Part 11)
const responseCache = new Map<string, { data: unknown; createdAt: number }>();
const CACHE_TTL_MS = 1000 * 60 * 30; // 30 minutes

function getCached<T>(key: string): T | null {
  const hit = responseCache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.createdAt > CACHE_TTL_MS) {
    responseCache.delete(key);
    return null;
  }
  return hit.data as T;
}

function setCached(key: string, data: unknown) {
  if (responseCache.size > 80) {
    const oldest = responseCache.keys().next().value;
    if (oldest) responseCache.delete(oldest);
  }
  responseCache.set(key, { data, createdAt: Date.now() });
}

function hashKey(prefix: string, payload: unknown): string {
  return `${prefix}:${crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex').slice(0, 24)}`;
}

/**
 * Multi-Agent One-Idea Autonomous Production Pipeline
 * Runs Director + Writer + Research + Storyboard + Animation + Creative Intelligence
 */
export async function runAutonomousDirectorPipeline(params: {
  idea: string;
  durationSec: number;
  format: string;
  style: string;
  language: 'th' | 'en';
  aspectRatio: string;
  preferredVoice?: string;
  preferredColorGrade?: string;
}) {
  const cacheKey = hashKey('one_idea', params);
  const cached = getCached<Record<string, unknown>>(cacheKey);
  if (cached) {
    return { ...cached, cacheHit: true };
  }

  if (!hasGeminiKey()) {
    const dur = Math.min(Math.max(Number(params.durationSec || 30), 12), 90);
    const sceneCount = Math.min(Math.max(Math.round(dur / 5.5), 3), 8);
    const perScene = Math.round(dur / sceneCount);
    const backgrounds = ['deep_gradient', 'prism_light', 'ocean_caustics', 'grid_tech', 'starfield', 'sunset_cinema'];
    const visuals = ['kinetic_text', 'shape_orb', 'light_ray', 'chart_bar', 'character_presenter', 'water_molecule'];
    const result = {
      directorBrief: {
        projectTitle: `NOVA: ${params.idea}`,
        targetAudience: 'ผู้ชมทั่วไปที่ต้องการเข้าใจเรื่องราวอย่างรวดเร็ว',
        videoGoal: 'นำเสนอไอเดียอย่างชัดเจนและน่าติดตาม',
        creativeConcept: `เล่า ${params.idea} ด้วยสถาปัตยกรรม Hook → Insight → Climax → Takeaway`,
        recommendedVoice: recommendVoiceForContent(params.idea, params.style, params.preferredVoice).voiceName,
        recommendedSpeed: recommendVoiceForContent(params.idea, params.style, params.preferredVoice).speed,
        colorGrade: ['natural', 'cinematic_teal', 'warm_doc', 'high_contrast'].includes(params.preferredColorGrade || '')
          ? params.preferredColorGrade
          : 'cinematic_teal',
      },
      creativeMeta: {
        styleGuide: `${params.style} · คอมโพสิตชัดเจน · Movement มีจังหวะ`,
        pacingNote: 'เปิดอย่างรวดเร็ว เพิ่มข้อมูลทีละชั้น และลดความเร็วตอนสรุป',
        storyArc: {
          hook: 'เปิดด้วยคำถามหรือคอนทราสต์ที่ชัด',
          turningPoint: 'แสดงข้อเท็จจริงหรือมุมมองสำคัญ',
          climax: 'เชื่อมข้อมูลเข้ากับผลกระทบ',
          conclusion: 'สรุปข้อควรจำและ Call to Action',
        },
        characters: [],
        researchFacts: [
          { claim: 'เนื้อหาควรแยกข้อเท็จจริงออกจากการตีความ', source: 'หลักการสารคดีที่ตรวจสอบได้', confidence: 'high' },
        ],
      },
      scenes: Array.from({ length: sceneCount }, (_, index) => ({
        title: index === 0 ? 'Hook เปิดเรื่อง' : index === sceneCount - 1 ? 'สรุปและปิดเรื่อง' : `Insight ${index}`,
        duration: perScene,
        backgroundType: backgrounds[index % backgrounds.length],
        primaryColor: index % 2 === 0 ? '#38BDF8' : '#8B5CF6',
        secondaryColor: index % 2 === 0 ? '#F59E0B' : '#22D3EE',
        headline: index === 0 ? params.idea : index === sceneCount - 1 ? 'นำความรู้ไปใช้ได้ทันที' : `มุมมองสำคัญที่ ${index}`,
        subheadline: 'กระชับชัดเจนและเชื่อมโยงภาพ',
        visualType: visuals[index % visuals.length],
        animationPreset: ['kinetic_pop', 'fade_slide_up', 'orbit', 'chart_grow', 'ray_sweep', 'float_wave'][index % 6],
        cameraNote: 'Pan และ Zoom แบบค่อยเป็นค่อยไป',
        startZoom: 0.94,
        endZoom: 1.12,
        startX: -2,
        endX: 3,
        transitionType: ['crossfade', 'wipe_left', 'zoom_cut', 'slide_up'][index % 4],
        sfxType: index === 0 ? 'riser' : index === sceneCount - 1 ? 'chime' : 'documentary_pad',
        voiceText: index === 0
          ? `${params.idea} ถ้าเราดูให้ลึกขึ้น จะพบว่ามีองค์ประกอบสำคัญที่เชื่อมกัน`
          : index === sceneCount - 1
            ? 'สรุปแล้ว สิ่งสำคัญคือเข้าใจบริบท และนำข้อสรุปไปตรวจสอบกับหลักฐานจริง'
            : `มุมมองที่ ${index} ช่วยเราเห็นความเชื่อมโยงของเนื้อหาได้ชัดขึ้น`,
        voiceStyle: 'Clear, natural documentary narration',
        subtitleText: index === 0 ? params.idea : index === sceneCount - 1 ? 'สรุปและนำไปใช้' : `มุมมองสำคัญ ${index}`,
        chartData: index === 3 ? [
          { label: 'องค์ประกอบ', value: 78, color: '#38BDF8' },
          { label: 'บริบท', value: 92, color: '#8B5CF6' },
          { label: 'ผลลัพธ์', value: 68, color: '#F59E0B' },
        ] : undefined,
      })),
      provider: 'nova-local',
      cacheHit: false,
    };
    setCached(cacheKey, result);
    return result;
  }

  const ai = getAiClient();
  const dur = Math.min(Math.max(Number(params.durationSec || 30), 12), 90);
  const sceneCount = Math.min(Math.max(Math.round(dur / 5.5), 3), 8);
  const perScene = Math.max(3, Math.round(dur / sceneCount));
  const langLabel = params.language === 'en' ? 'English' : 'Thai (ภาษาไทยธรรมชาติ)';

  const prompt = `คุณคือระบบ Autonomous AI Agent Team ของ NOVA AI Studio ประกอบด้วย 8 Agent:
1. Director Agent: วิเคราะห์ไอเดีย กลุ่มเป้าหมาย ประเภทวิดีโอ แนวภาพ และจังหวะเล่าเรื่อง
2. Research Agent: รวบรวมข้อเท็จจริงสำคัญที่เชื่อถือได้พร้อมระบุแหล่งอ้างอิง/หลักการ
3. Writer Agent: เขียนสคริปต์ที่มี Hook เปิดเรื่อง, จุดเปลี่ยน, Climax และ CTA/บทสรุป
4. Storyboard Agent: ออกแบบ ${sceneCount} ฉาก (ฉากละ ~${perScene} วินาที รวม ~${dur} วินาที) มุมกล้อง และ Transition
5. Animation Agent: กำหนด Visual Elements, Background และ Animation Preset ที่เคลื่อนไหวจริงใน Canvas
6. Voice Agent: เลือกเสียงพากย์จาก [Kore, Puck, Charon, Fenrir, Zephyr] พร้อมสไตล์และความเร็วที่เหมาะกับเนื้อหา
7. Editor Agent: กำหนด Subtitle และ Sound Effect ที่เหมาะกับแต่ละฉาก
8. Creative Intelligence: รักษา Character Consistency, Style Guide, Pacing และ Cinematic Mood

ข้อมูลจากผู้ใช้:
- ไอเดีย: "${params.idea}"
- รูปแบบวิดีโอ: ${params.format}
- สไตล์ภาพ: ${params.style}
- ภาษาหลัก: ${langLabel}
- อัตราส่วนภาพ: ${params.aspectRatio}
- เสียงที่ผู้ใช้ชอบ (ถ้ามี): ${params.preferredVoice || 'ให้ Agent เลือกที่เหมาะสมที่สุด'}
- โทนสีที่ชอบ (ถ้ามี): ${params.preferredColorGrade || 'natural'}

ข้อกำหนดเทคนิค:
- visualType ต้องเลือกจาก: kinetic_text, chart_bar, chart_line, light_ray, water_molecule, glass_vs_ocean, character_presenter, shape_orb, shape_ring
- backgroundType ต้องเลือกจาก: ocean_caustics, prism_light, deep_gradient, starfield, grid_tech, sunset_cinema
- animationPreset ต้องเลือกจาก: fade_slide_up, kinetic_pop, float_wave, chart_grow, orbit, ray_sweep, pulse_glow
- transitionType ต้องเลือกจาก: crossfade, wipe_left, zoom_cut, slide_up
- sfxType ต้องเลือกจาก: ocean_ambience, whoosh, chime, riser, documentary_pad, none
- colorGrade ต้องเลือกจาก: natural, cinematic_teal, warm_doc, high_contrast
- ความกระชับ: ตอบเฉพาะ ${sceneCount} ฉาก, researchFacts สูงสุด 3 ข้อ, characters สูงสุด 2 ตัว, ทุกข้อความสั้นกระชับ (voiceText 1-2 ประโยคต่อฉาก)`;

  const rawText = await generateJsonWithRetry(ai, prompt, {
    type: Type.OBJECT,
    required: ['directorBrief', 'creativeMeta', 'scenes'],
    properties: {
      directorBrief: {
        type: Type.OBJECT,
        required: ['projectTitle', 'targetAudience', 'recommendedVoice'],
        properties: {
          projectTitle: { type: Type.STRING },
          targetAudience: { type: Type.STRING },
          videoGoal: { type: Type.STRING },
          creativeConcept: { type: Type.STRING },
          recommendedVoice: { type: Type.STRING },
          recommendedSpeed: { type: Type.NUMBER },
          colorGrade: { type: Type.STRING },
        },
      },
      creativeMeta: {
        type: Type.OBJECT,
        required: ['styleGuide', 'storyArc', 'researchFacts'],
        properties: {
          styleGuide: { type: Type.STRING },
          pacingNote: { type: Type.STRING },
          storyArc: {
            type: Type.OBJECT,
            properties: {
              hook: { type: Type.STRING },
              turningPoint: { type: Type.STRING },
              climax: { type: Type.STRING },
              conclusion: { type: Type.STRING },
            },
          },
          characters: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                role: { type: Type.STRING },
                primaryColor: { type: Type.STRING },
                secondaryColor: { type: Type.STRING },
                traits: { type: Type.STRING },
              },
            },
          },
          researchFacts: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                claim: { type: Type.STRING },
                source: { type: Type.STRING },
                confidence: { type: Type.STRING },
              },
            },
          },
        },
      },
      scenes: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          required: ['title', 'duration', 'backgroundType', 'headline', 'visualType', 'voiceText', 'subtitleText'],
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
  });

  const parsed = JSON.parse(rawText);
  if (!Array.isArray(parsed.scenes) || parsed.scenes.length === 0) {
    throw new Error('AI Director returned an empty scene list. Please retry.');
  }
  const payload = { ...parsed, cacheHit: false };
  setCached(cacheKey, parsed);
  return payload;
}

/**
 * Natural Language Editing Interpreter (Part 4: AI EDITOR COMMAND)
 * Analyzes a user command + project summary and emits targeted surgical operations.
 */
export async function planNaturalLanguageEdit(params: {
  command: string;
  projectSummary: {
    title: string;
    aspectRatio: string;
    totalDurationSec: number;
    scenes: Array<{
      index: number;
      title: string;
      duration: number;
      visualTypes: string[];
      backgroundType: string;
      colorGrade: string;
      voiceName: string;
      voiceSpeed: number;
      voiceText: string;
      subtitleText: string;
    }>;
  };
}) {
  if (!hasGeminiKey()) {
    const command = params.command.toLowerCase();
    const operations: Array<Record<string, unknown>> = [];
    if (/cinematic|ภาพยนตร์|cinema/.test(command)) {
      operations.push({ type: 'set_color_grade', summary: 'ปรับโทนภาพเป็น Cinematic Teal', targetSceneIndex: -1, colorGrade: 'cinematic_teal' });
    }
    if (/subtitle|คำบรรยาย/.test(command)) {
      operations.push({ type: 'simplify_subtitles', summary: 'ลดความยาวคำบรรยายให้อ่านง่าย', targetSceneIndex: -1 });
    }
    if (/voice|เสียง|พากย์/.test(command)) {
      operations.push({ type: 'update_voice', summary: 'ปรับเสียงเป็นโหมดเสียงสารคดีที่เป็นธรรมชาติ', targetSceneIndex: -1, voiceName: 'Charon', voiceSpeed: 0.96, voiceStyle: 'Clear natural Thai documentary narrator' });
    }
    if (/2d|2ดี|motion graphics/.test(command)) {
      operations.push({ type: 'update_style_2d', summary: 'ปรับทุกฉากเป็นสไตล์ Motion Graphics 2D', targetSceneIndex: -1 });
    }
    if (operations.length === 0) {
      operations.push({
        type: 'set_vignette_grain',
        summary: 'ปรับความลึกภาพและฟิล์มเกรนให้เนียนตา',
        targetSceneIndex: -1,
        vignette: 0.16,
        filmGrain: 0.08,
      });
    }
    return {
      explanation: 'โหมด NOVA Local วิเคราะห์คำสั่งและแปลงเป็นการแก้ไขที่ระบบรองรับโดยไม่ต้องเชื่อม Gemini',
      affectedParts: Array.from(new Set(operations.map((operation) => String(operation.type)).filter(Boolean))),
      affectedSceneIndexes: [-1],
      needsVoiceRegen: operations.some((operation) => operation.type === 'update_voice'),
      needsPartialRender: true,
      operations,
      provider: 'nova-local',
    };
  }

  const ai = getAiClient();

  const prompt = `คุณคือ AI Editor Command Interpreter ของ NOVA AI Studio
วิเคราะห์คำสั่งภาษาธรรมชาติของผู้ใช้ และสร้างแผนแก้ไขเฉพาะส่วนที่ได้รับผลกระทบ (ห้ามแก้ฉากที่ไม่เกี่ยวข้อง)

คำสั่งผู้ใช้: "${params.command}"

ข้อมูลโปรเจกต์ปัจจุบัน:
${JSON.stringify(params.projectSummary, null, 2)}

Action types ที่ระบบรองรับ:
- "set_color_grade": value = "cinematic_teal" | "warm_doc" | "high_contrast" | "natural" (กำหนด targetSceneIndex = -1 หมายถึงทุกฉาก)
- "set_vignette_grain": vignette (0..0.8), filmGrain (0..0.3)
- "update_voice": voiceName ("Kore"|"Puck"|"Charon"|"Fenrir"|"Zephyr"), voiceSpeed (0.8..1.25), voiceStyle, targetSceneIndex (-1 หรือระบุฉาก)
- "rewrite_scene": targetSceneIndex (0-based), newTitle, newHeadline, newVoiceText, newSubtitleText
- "add_animation_scene": afterSceneIndex, title, headline, visualType, backgroundType, voiceText, subtitleText, duration
- "scale_duration": targetTotalSec (ปรับความยาวแต่ละฉากตามสัดส่วน)
- "update_background": targetSceneIndex, backgroundType ("ocean_caustics"|"prism_light"|"deep_gradient"|"starfield"|"grid_tech"|"sunset_cinema"), primaryColor, secondaryColor
- "update_style_2d": ปรับทุกฉากเป็นสไตล์ 2D animation + character_presenter / kinetic_pop
- "simplify_subtitles": ปรับคำบรรยายให้อ่านง่ายขึ้น (กระชับ <= 60 ตัวอักษร/ฉาก)
- "translate_project": targetLanguage ("English" | "Thai" | "Japanese"), translatedScenes: [{ index, title, headline, voiceText, subtitleText }]

ตอบเป็น JSON ที่มีโครงสร้างชัดเจน`;

  const rawText = await generateJsonWithRetry(ai, prompt, {
    type: Type.OBJECT,
    properties: {
      explanation: { type: Type.STRING },
      affectedParts: { type: Type.ARRAY, items: { type: Type.STRING } },
      affectedSceneIndexes: { type: Type.ARRAY, items: { type: Type.INTEGER } },
      needsVoiceRegen: { type: Type.BOOLEAN },
      needsPartialRender: { type: Type.BOOLEAN },
      operations: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            type: { type: Type.STRING },
            summary: { type: Type.STRING },
            targetSceneIndex: { type: Type.INTEGER },
            colorGrade: { type: Type.STRING },
            vignette: { type: Type.NUMBER },
            filmGrain: { type: Type.NUMBER },
            voiceName: { type: Type.STRING },
            voiceSpeed: { type: Type.NUMBER },
            voiceStyle: { type: Type.STRING },
            newTitle: { type: Type.STRING },
            newHeadline: { type: Type.STRING },
            newVoiceText: { type: Type.STRING },
            newSubtitleText: { type: Type.STRING },
            visualType: { type: Type.STRING },
            backgroundType: { type: Type.STRING },
            primaryColor: { type: Type.STRING },
            secondaryColor: { type: Type.STRING },
            targetTotalSec: { type: Type.NUMBER },
            duration: { type: Type.NUMBER },
            targetLanguage: { type: Type.STRING },
            translatedScenes: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  index: { type: Type.INTEGER },
                  title: { type: Type.STRING },
                  headline: { type: Type.STRING },
                  voiceText: { type: Type.STRING },
                  subtitleText: { type: Type.STRING },
                },
              },
            },
          },
        },
      },
    },
  });

  return JSON.parse(rawText);
}

/**
 * Autonomous AI Animation Code Engine (Part 5)
 * Generates or debugs pure Canvas 2D JavaScript animation code validated in Sandbox.
 */
export async function generateOrFixAnimationCode(params: {
  prompt: string;
  existingCode?: string;
  errorFeedback?: string;
  sceneTitle?: string;
}) {
  const cacheKey = hashKey('code_engine', params);
  if (!params.errorFeedback) {
    const cached = getCached<Record<string, unknown>>(cacheKey);
    if (cached) return { ...cached, cacheHit: true };
  }

  if (!hasGeminiKey()) {
    const code = `const cx = state.width * 0.5;
const cy = state.height * 0.5;
const pulse = 0.88 + Math.sin(state.progress * Math.PI * 4) * 0.12;
ctx.save();
ctx.translate(cx, cy);
ctx.scale(pulse, pulse);
ctx.globalAlpha = 0.18 + state.progress * 0.82;
ctx.fillStyle = state.primaryColor;
ctx.beginPath();
ctx.arc(0, 0, Math.min(state.width, state.height) * 0.16, 0, Math.PI * 2);
ctx.fill();
ctx.rotate(state.progress * Math.PI * 2);
ctx.strokeStyle = state.secondaryColor;
ctx.lineWidth = Math.max(2, state.width * 0.004);
ctx.beginPath();
for (let i = 0; i < 6; i++) {
  const angle = i * Math.PI / 3;
  const r = Math.min(state.width, state.height) * (0.24 + i * 0.012);
  ctx.moveTo(Math.cos(angle) * r * 0.5, Math.sin(angle) * r * 0.5);
  ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
}
ctx.stroke();
ctx.restore();`;
    const validation = validateAnimationCode(code);
    const result = {
      description: 'NOVA Local: ring-and-pulse Canvas 2D animation',
      code: validation.sanitizedCode,
      safetyNotes: 'Generated locally with a static safe pattern.',
      validated: validation.valid,
      validationErrors: validation.errors,
      cacheHit: false,
      provider: 'nova-local',
    };
    if (validation.valid) setCached(cacheKey, result);
    return result;
  }

  const ai = getAiClient();
  const instruction = `คุณคือ Animation Engineer ของ NOVA AI Code Engine
จงเขียนหรือแก้ไข JavaScript Canvas 2D body สำหรับฟังก์ชัน:
function renderCustomAnimation(ctx, state) { ... }

ตัวแปรที่ใช้งานได้ใน scope:
- ctx: CanvasRenderingContext2D (ขนาดกระดาษ state.width x state.height)
- state.width: number (ความกว้างพิกเซล)
- state.height: number (ความสูงพิกเซล)
- state.localTime: number (วินาทีภายในฉาก)
- state.sceneDuration: number (ความยาวฉาก)
- state.progress: number (0.0 ถึง 1.0)
- state.primaryColor: string
- state.secondaryColor: string
- state.accentColor: string
- Math, Number, Array

กฎความปลอดภัย Sandbox (เคร่งครัด):
1. ส่งเฉพาะ body ด้านในของฟังก์ชันเท่านั้น (ไม่ต้องใส่ function renderCustomAnimation(...) { ... })
2. ห้ามใช้ window, document, fetch, eval, setTimeout, setInterval, requestAnimationFrame, import, require, localStorage, while(true)
3. วาดภาพเคลื่อนไหวที่ตอบสนองต่อ state.progress และ state.localTime อย่างสวยงาม คมชัด รองรับทุกอัตราส่วน`;

  const userPrompt = params.existingCode
    ? `ฉาก: ${params.sceneTitle || 'Custom Scene'}
โค้ดเดิม:
\`\`\`js
${params.existingCode}
\`\`\`
${params.errorFeedback ? `ข้อผิดพลาดที่พบ: ${params.errorFeedback}\n` : ''}
คำสั่งปรับปรุง: ${params.prompt}`
    : `ฉาก: ${params.sceneTitle || 'Custom Scene'}
สร้าง Animation Code ใหม่ตามคำอธิบาย: ${params.prompt}`;

  const rawText = await generateJsonWithRetry(ai, `${instruction}\n\n${userPrompt}`, {
    type: Type.OBJECT,
    properties: {
      description: { type: Type.STRING },
      code: { type: Type.STRING },
      safetyNotes: { type: Type.STRING },
    },
  });

  const parsed = JSON.parse(rawText);
  const validation = validateAnimationCode(String(parsed.code || ''));

  const result = {
    description: String(parsed.description || 'Custom Canvas Animation'),
    code: validation.sanitizedCode,
    safetyNotes: String(parsed.safetyNotes || ''),
    validated: validation.valid,
    validationErrors: validation.errors,
    cacheHit: false,
  };

  if (validation.valid) {
    setCached(cacheKey, result);
  }
  return result;
}

/**
 * Intelligent Voice Selector (Part 6)
 */
export function recommendVoiceForContent(topic: string, style: string, preferredVoice?: string) {
  const lower = `${topic} ${style}`.toLowerCase();
  if (preferredVoice && ['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'].includes(preferredVoice)) {
    return {
      voiceName: preferredVoice as 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr',
      speed: 1.0,
      reason: 'ใช้เสียงตาม Voice Preference ของผู้ใช้',
    };
  }
  if (/สารคดี|ประวัติศาสตร์|จักรวาล|วิทยาศาสตร์|documentary|calm|cinema/.test(lower)) {
    return {
      voiceName: 'Charon' as const,
      speed: 0.96,
      reason: 'เสียงสุขุม ลุ่มลึก เหมาะกับสารคดีและเรื่องเล่าความรู้',
    };
  }
  if (/สั้น|ไวรัล|tiktok|shorts|reels|สนุก|กระชับ|fast/.test(lower)) {
    return {
      voiceName: 'Puck' as const,
      speed: 1.08,
      reason: 'เสียงกระฉับกระเฉง มีพลัง เหมาะกับวิดีโอสั้นและ Social Clips',
    };
  }
  if (/ธุรกิจ|การตลาด|วิเคราะห์|tech|ai|product|startup/.test(lower)) {
    return {
      voiceName: 'Zephyr' as const,
      speed: 1.02,
      reason: 'เสียงคมชัด ทันสมัย เหมาะกับการนำเสนอเทคโนโลยีและธุรกิจ',
    };
  }
  return {
    voiceName: 'Kore' as const,
    speed: 1.0,
    reason: 'เสียงธรรมชาติ สมดุล ฟังง่าย รองรับภาษาไทยชัดเจน',
  };
}
