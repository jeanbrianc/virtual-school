// Optional local preview assets. Not fetched by the application or CI.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { root } from './esbuild.shared.mjs';

const path = join(root, '.language-assets', 'hand_landmarker.task');
const url = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const expected = 'fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1';
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
if (existsSync(path) && hash(readFileSync(path)) === expected) {
  console.log('Pinned Hand Landmarker task already present.');
} else {
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(120_000) });
  if (!response.ok) throw new Error(`Hand Landmarker download failed: ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (hash(bytes) !== expected) throw new Error('Hand Landmarker download did not match the expected SHA-256.');
  mkdirSync(join(root, '.language-assets'), { recursive: true });
  writeFileSync(path, bytes);
  console.log('Pinned Hand Landmarker task ready for the local preview.');
}
