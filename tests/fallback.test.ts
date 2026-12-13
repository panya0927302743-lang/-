import assert from 'node:assert/strict';
import test from 'node:test';

delete process.env.GEMINI_API_KEY;

test('director returns a complete local plan', async () => {
  const { generateDirectorPlan } = await import('../server/geminiService.ts');
  const plan = await generateDirectorPlan({
    topic: 'อนาคตของพลังงานสะอาด',
    sceneCount: 4,
    targetDuration: 24,
  });

  assert.equal(plan.provider, 'nova-local');
  assert.equal(plan.scenes.length, 4);
  assert.ok(plan.scenes.every((scene: Record<string, unknown>) => Boolean(scene.headline)));
});

test('idea lab returns local ideas', async () => {
  const { generateIdeas } = await import('../server/geminiService.ts');
  const ideas = await generateIdeas('ปัญญาประดิษฐ์', 'Technology');
  assert.equal(ideas.length, 4);
  assert.ok(ideas.every((idea: Record<string, unknown>) => Boolean(idea.title)));
});

test('autonomous pipeline returns scene architecture locally', async () => {
  const { runAutonomousDirectorPipeline } = await import('../server/agentService.ts');
  const result = await runAutonomousDirectorPipeline({
    idea: 'ทำไมทะเลถึงเป็นสีฟ้า',
    durationSec: 30,
    format: 'Documentary',
    style: 'Cinematic',
    language: 'th',
    aspectRatio: '16:9',
  });

  assert.equal(result.provider, 'nova-local');
  assert.ok(result.scenes.length >= 3);
  assert.ok(result.directorBrief.projectTitle);
});

test('local animation code passes sandbox validation', async () => {
  const { generateOrFixAnimationCode } = await import('../server/agentService.ts');
  const result = await generateOrFixAnimationCode({
    prompt: 'สร้างวงแหวนเรืองแสง',
  }) as {
    validated: boolean;
    provider?: string;
    code: string;
  };

  assert.equal(result.validated, true);
  assert.equal(result.provider, 'nova-local');
  assert.ok(result.code.includes('ctx'));
});
