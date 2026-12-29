/**
 * The simulator instructor's voice (simulator design): writes the lines that have no sound yet, or with `all` every one,
 * as lists for Kokoro-82M (Apache 2.0, voice bf_emma), and turns the sounds it made into public/sim/<line>.mp3.
 *
 *   npx tsx scripts/simVoice.ts list <folder> [all]    writes <folder>/sim-0.json to sim-2.json: [name, voice, text] each
 *   npx tsx scripts/simVoice.ts take <folder>          makes the mp3 files from <folder>/out/<name>.wav (needs ffmpeg)
 *
 * A line whose words change keeps its old sound until its mp3 is deleted and it is made again.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { LINES, type LineId } from '../src/data/lessons';

const [what, folder, all] = process.argv.slice(2), ids = Object.keys(LINES) as LineId[], file = (id: string) => join('public/sim', `${id}.mp3`);
if (!folder || (what !== 'list' && what !== 'take')) throw new Error('simVoice list|take <folder>');
mkdirSync('public/sim', { recursive: true });
if (what === 'list') {
  const todo = ids.filter((id) => all || !existsSync(file(id)));
  for (let k = 0; k < 3; k++) writeFileSync(join(folder, `sim-${k}.json`), JSON.stringify(todo.filter((_, i) => i % 3 === k).map((id) => [`sim-${id}`, 'bf_emma', LINES[id]])));
  console.log(`${todo.length} lines to say`);
} else for (const id of ids) {
  const wav = join(folder, 'out', `sim-${id}.wav`);
  if (existsSync(wav)) execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-b:a', '56k', file(id)]);
  else if (!existsSync(file(id))) console.warn(`${id} has no sound`);
}
