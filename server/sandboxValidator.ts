/**
 * Static security & resource-bound validator for AI-generated Canvas 2D animation code.
 * Ensures animation scripts run strictly inside an isolated drawing scope with no DOM,
 * network, storage, or infinite-loop access.
 */

const FORBIDDEN_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  { pattern: /\b(window|document|globalThis|self|top|parent|frames)\b/, reason: 'DOM or global window access is prohibited in sandbox' },
  { pattern: /\b(process|require|module|exports|__dirname|__filename|Buffer)\b/, reason: 'Node.js runtime access is prohibited' },
  { pattern: /\b(fetch|XMLHttpRequest|WebSocket|EventSource|navigator|location|history)\b/, reason: 'Network and browser navigation APIs are prohibited' },
  { pattern: /\b(localStorage|sessionStorage|indexedDB|cookie)\b/, reason: 'Browser storage access is prohibited' },
  { pattern: /\b(eval|Function|importScripts|Worker|SharedWorker)\b/, reason: 'Dynamic code evaluation or worker spawning is prohibited' },
  { pattern: /\b(setTimeout|setInterval|setImmediate|requestAnimationFrame)\b/, reason: 'Asynchronous timers are managed deterministically by NOVA Frame Engine' },
  { pattern: /\bimport\s*\(/, reason: 'Dynamic imports are prohibited' },
  { pattern: /\bwhile\s*\(\s*true\s*\)/, reason: 'Unbounded while(true) loops are prohibited' },
  { pattern: /\bfor\s*\(\s*;\s*;\s*\)/, reason: 'Unbounded for(;;) loops are prohibited' },
  { pattern: /\.__proto__|constructor\s*\[|prototype\b/, reason: 'Prototype chain traversal is prohibited' },
];

export interface SandboxValidationResult {
  valid: boolean;
  sanitizedCode: string;
  errors: string[];
}

export function validateAnimationCode(rawCode: string): SandboxValidationResult {
  const code = (rawCode || '').trim();
  const errors: string[] = [];

  if (!code) {
    errors.push('Animation code cannot be empty.');
    return { valid: false, sanitizedCode: '', errors };
  }

  if (code.length > 8000) {
    errors.push('Animation code exceeds 8,000-character sandbox limit.');
  }

  for (const rule of FORBIDDEN_PATTERNS) {
    if (rule.pattern.test(code)) {
      errors.push(rule.reason);
    }
  }

  // Strip markdown code fences if AI included them
  const cleaned = code
    .replace(/^```(?:javascript|js|ts|typescript)?\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  // Check syntax validity by parsing without executing (only if static rules passed)
  if (errors.length === 0) {
    try {
      // Safe syntax validation only; never invoked here
      new Function('ctx', 'state', `"use strict";\n${cleaned}`);
    } catch (err) {
      errors.push(`Syntax error: ${err instanceof Error ? err.message : 'Invalid JavaScript'}`);
    }
  }

  return {
    valid: errors.length === 0,
    sanitizedCode: cleaned,
    errors,
  };
}
