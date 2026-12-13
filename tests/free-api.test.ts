import assert from 'node:assert/strict';
import test from 'node:test';

test('health API reports local capabilities', async () => {
  const res = await fetch('http://127.0.0.1:3000/api/health');
  assert.equal(res.ok, true);
  const data = await res.json();
  assert.equal(data.mode, 'fully-local');
  assert.equal(data.ffmpeg, true);
  assert.equal(data.ffprobe, true);
  assert.equal(data.offlineTts, true);
});

test('project API creates storyboard scenes', async () => {
  const res = await fetch('http://127.0.0.1:3000/api/project/create', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      idea: 'อนาคตของพลังงานสะอาด',
      duration: 18,
      aspectRatio: '16:9',
    }),
  });
  assert.equal(res.ok, true);
  const data = await res.json();
  assert.equal(data.project.duration, 18);
  assert.ok(data.project.scenes.length >= 3);
});

test('offline TTS API creates a WAV file', async () => {
  const res = await fetch('http://127.0.0.1:3000/api/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: 'ทดสอบเสียงพากย์ภาษาไทย' }),
  });
  assert.equal(res.ok, true);
  const data = await res.json();
  assert.equal(data.ok, true);
  assert.ok(data.bytes > 1000);
});
