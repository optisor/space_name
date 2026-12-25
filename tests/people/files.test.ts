/** The built people files in public/people/ (made by `npm run people`), read from disk with no loader. */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const DIR = fileURLToPath(new URL('../../public/people/', import.meta.url));

interface Gltf {
  nodes: { name?: string; mesh?: number; skin?: number }[];
  meshes?: unknown[];
  skins?: { joints: number[] }[];
  animations?: { name: string }[];
  images?: { bufferView: number; mimeType: string }[];
  bufferViews?: { byteOffset?: number; byteLength: number }[];
}

/** A glb's JSON chunk and binary chunk: a 12-byte header, then chunks of length, type, data. */
function glb(file: string): { json: Gltf; bin: Buffer } {
  const b = readFileSync(join(DIR, file));
  expect(b.toString('ascii', 0, 4)).toBe('glTF');
  const n = b.readUInt32LE(12);
  return { json: JSON.parse(b.toString('utf8', 20, 20 + n)), bin: b.subarray(28 + n) };
}

/** Width of a PNG (in its IHDR) or a JPEG (in its start-of-frame marker). */
function width(img: Buffer): number {
  if (img.readUInt32BE(0) === 0x89504e47) return img.readUInt32BE(16);
  expect(img.readUInt16BE(0)).toBe(0xffd8);
  for (let at = 2; at < img.length; at += 2 + img.readUInt16BE(at + 2)) {
    const marker = img[at + 1];
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return img.readUInt16BE(at + 7);
  }
  throw new Error('no frame in JPEG');
}

const widths = (file: string): number[] => {
  const { json, bin } = glb(file);
  return (json.images ?? []).map((i) => {
    const v = json.bufferViews![i.bufferView];
    return width(bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength));
  });
};

const joints = (json: Gltf, skin: number): (string | undefined)[] => json.skins![skin].joints.map((j) => json.nodes[j].name);

const HAIRS = ['SimpleParted', 'Long', 'Buns', 'Buzzed', 'BuzzedFemale', 'Beard'];

describe('people files', () => {
  it('moves.glb holds just the clips the game uses, and no meshes', () => {
    const { json } = glb('moves.glb');
    expect(json.animations!.map((a) => a.name).sort()).toEqual([
      'Idle_Loop', 'Idle_Talking_Loop', 'Walk_Loop', 'Jog_Fwd_Loop', 'Sitting_Idle_Loop',
      'Sitting_Talking_Loop', 'Interact', 'PickUp_Table', 'Death01',
    ].sort());
    expect(json.meshes ?? []).toEqual([]);
    expect(json.nodes.map((n) => n.name)).toEqual(expect.arrayContaining(['pelvis', 'Head', 'thigh_r']));
  });

  it.each(['man.glb', 'woman.glb'])('%s is a body on its skeleton', (file) => {
    const { json } = glb(file);
    for (let s = 0; s < json.skins!.length; s++) {
      expect(joints(json, s)).toEqual(expect.arrayContaining(['pelvis', 'spine_03', 'Head', 'upperarm_l', 'thigh_r']));
    }
    expect(json.nodes.filter((n) => n.mesh !== undefined)).toHaveLength(3);
  });

  it('hair.glb has every style as its own skinned mesh on one Head bone', () => {
    const { json } = glb('hair.glb');
    const meshes = json.nodes.filter((n) => n.mesh !== undefined);
    expect(meshes.map((n) => n.name)).toEqual(HAIRS);
    for (const m of meshes) expect(joints(json, m.skin!)).toContain('Head');
    expect(json.nodes.filter((n) => n.name === 'Head')).toHaveLength(1);
  });

  it('keeps textures small: 1024 px at most, hair 512', () => {
    for (const [file, max] of [['man.glb', 1024], ['woman.glb', 1024], ['hair.glb', 512]] as const) {
      const w = widths(file);
      expect(w.length).toBeGreaterThan(0);
      expect(Math.max(...w)).toBeLessThanOrEqual(max);
    }
  });

  it('is at most 6 MB in all, and the manifest tells the truth', () => {
    const total = readdirSync(DIR).reduce((sum, f) => sum + statSync(join(DIR, f)).size, 0);
    expect(total).toBeLessThanOrEqual(6 * 1024 * 1024);
    const manifest: { file: string; bytes: number; maxImage: number }[] = JSON.parse(readFileSync(join(DIR, 'files.json'), 'utf8'));
    expect(manifest.map((m) => m.file)).toEqual(['man.glb', 'woman.glb', 'hair.glb', 'moves.glb']);
    for (const m of manifest) {
      expect(m.bytes).toBe(statSync(join(DIR, m.file)).size);
      expect(m.maxImage).toBe(Math.max(0, ...widths(m.file)));
    }
    expect(readFileSync(join(DIR, 'LICENSE.txt'), 'utf8')).toContain('CC0 1.0 Universal');
  });
});
