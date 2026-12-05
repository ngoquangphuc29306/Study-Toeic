import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { createR2MediaClient, r2MediaKey } from '../features/toeic-tests/server/r2Media.ts';

const [jsonDir, mediaDir, flag] = process.argv.slice(2);
if (!jsonDir || !mediaDir || (flag && flag !== '--upload')) throw new Error('Usage: npm run toeic:r2 -- <data-ets> <media-ets> [--upload]');
const objects = new Map();
const missing = [];
const mime = { '.mp3': 'audio/mpeg', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };
let bytes = 0;
for (const file of (await readdir(jsonDir)).filter(file => file.endsWith('.json'))) {
  const data = JSON.parse(await readFile(path.join(jsonDir, file), 'utf8'));
  const slug = file.replace(/-id_[a-z0-9]+\.json$/i, '');
  const urls = new Set(data.questions.flatMap(q => [q.audio_url, q.image_url]).filter(Boolean));
  for (const url of urls) {
    const key = r2MediaKey(data.test.media_folder, url);
    const name = path.posix.basename(key).replaceAll(' ', '_');
    const local = path.join(mediaDir, slug, name);
    if (objects.has(key) && objects.get(key).url !== url) throw new Error('Conflicting sources for ' + key);
    if (objects.has(key)) continue;
    const info = await stat(local).catch(error => { if (error.code !== 'ENOENT') throw error; });
    if (!info?.isFile() || !info.size) { missing.push(local); continue; }
    const contentType = mime[path.extname(name).toLowerCase()];
    if (!contentType) throw new Error('Unsupported file ' + local);
    objects.set(key, { local, url, contentType });
    bytes += info.size;
  }
}
if (!objects.size) throw new Error('No media found');
console.log({ available: objects.size, bytes, missing });
if (flag === '--upload') {
  const r2 = createR2MediaClient();
  for (const [key, item] of objects) await r2.upload(key, await readFile(item.local), item.contentType);
}
if (missing.length) process.exitCode = 1;
