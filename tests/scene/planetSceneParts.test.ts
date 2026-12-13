import { describe, expect, it } from 'vitest';
import { generatePlanet } from '../../src/planetgen/generate';
import { material } from '../../src/geology/materials';
import { SurfaceSampler } from '../../src/render/surfaceSampler';
import * as THREE from 'three';
import { rockSite, solidStandIns, viewMode } from '../../src/scene/planetScene';

describe('rockSite', async () => {
  const p = generatePlanet(9, 'giant', { grid: { size: 512, spacing: 8 }, depth: 40, generatedAt: '2026-12-04T12:00:00.000Z' });
  await p.volume.loadAll();
  const site = rockSite(p, new SurfaceSampler(p.volume));
  it('reports ground height, slope in degrees and a solid material', () => {
    for (let x = 20; x < 500; x += 61) {
      const s = site(x, 250);
      expect(s.height).toBeCloseTo(p.heights.height(x, 250), 5);
      expect(s.slope).toBeGreaterThanOrEqual(0);
      expect(s.slope).toBeLessThan(90);
      expect(material(s.material).solid).toBe(true);
    }
  });
});

describe('viewMode', () => {
  it('keeps the surface sky in open pits and the cave look under rock', () => {
    expect(viewMode(false, false, NaN, false)).toBe('surface');
    expect(viewMode(true, false, -1, false)).toBe('pit');
    expect(viewMode(true, false, -0.2, true)).toBe('cave');
  });

  it('sees through rock and with Ghost ground on', () => {
    expect(viewMode(true, false, 0.4, true)).toBe('xray');
    expect(viewMode(true, false, 0, false)).toBe('pit');
    expect(viewMode(true, true, -1, true)).toBe('xray');
    expect(viewMode(false, true, NaN, false)).toBe('xray');
  });

  it('treats unknown solidity (underground not unpacked) as rock', () => {
    expect(viewMode(true, false, NaN, true)).toBe('xray');
  });
});

describe('solidStandIns', () => {
  it('stands in for each solid material, instanced ones with the per-instance colour their program needs', () => {
    const geo = new THREE.BufferGeometry();
    const terrain = new THREE.MeshStandardMaterial(), rock = new THREE.MeshStandardMaterial(), drop = new THREE.MeshLambertMaterial();
    const out = solidStandIns(geo, [terrain], [rock, undefined, drop]);
    expect(out.map((m) => m.material)).toEqual([terrain, rock, drop]);
    expect(out[0]).not.toBeInstanceOf(THREE.InstancedMesh);
    for (const m of out.slice(1)) {
      expect(m).toBeInstanceOf(THREE.InstancedMesh);
      expect((m as THREE.InstancedMesh).instanceColor).not.toBeNull();
    }
  });
});
