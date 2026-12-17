// tests/render/terrainMaterial.test.ts
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { REGOLITH, SAND } from '../../src/geology/materials';
import { TUNING as T } from '../../src/data/tuning';
import { WORLD_LOOKS } from '../../src/render/presets';
import { createCurveDepthMaterial, createTerrainMaterial, createWorldUniforms, curveVertex, injectTerrain } from '../../src/render/terrainMaterial';
import { FRAGMENT_COLOUR, FRAGMENT_HEAD, FRAGMENT_NORMAL } from '../../src/render/terrainShader';
import { createHoleDepthMaterial, createHoleUniforms, holeMaterial } from '../../src/render/terrainMaterial';
import { LIGHT_KEY, LightTexture } from '../../src/render/lightShader';

const shaderOf = () => ({
  vertexShader: THREE.ShaderLib.standard.vertexShader,
  fragmentShader: THREE.ShaderLib.standard.fragmentShader,
  uniforms: {} as Record<string, THREE.IUniform>,
});

describe('terrain material', () => {
  it('injects into the standard shader at every point', () => {
    const sh = shaderOf();
    injectTerrain(sh, { uSlotCol: { value: [] } });
    expect(sh.vertexShader).toContain('attribute vec4 aW0');
    expect(sh.vertexShader).toContain('uCurve');
    expect(sh.fragmentShader).toContain('uSlotCol[8]');
    expect(sh.fragmentShader).toContain('diffuseColor.rgb = col');
    expect(sh.fragmentShader).toContain('normal = normalize(abs(det) * normal');
    expect(sh.uniforms.uSlotCol).toBeDefined();
    expect(sh.vertexShader.split('uniform vec3 uEye').length - 1).toBe(1);
  });
  it('reads the light grid at the uncurved position, before the horizon drop', () => {
    const sh = shaderOf();
    const light = new LightTexture({ sx: 1, sy: 1, sz: 1, ox: 0, oy: 0, oz: 0, data: new Uint8Array(2), version: 0 }).uniforms;
    const world = createWorldUniforms(WORLD_LOOKS.asteroid, light);
    injectTerrain(sh, { ...world });
    expect(sh.uniforms.uLight).toBe(light.uLight);
    expect(sh.fragmentShader).toContain('litDay');
    const lit = sh.vertexShader.indexOf('vLitPos =');
    expect(lit).toBeGreaterThan(0);
    expect(lit).toBeLessThan(sh.vertexShader.indexOf('transformed.y -= dot(d, d)'));
    expect(createTerrainMaterial(world, [REGOLITH], 'asteroid').userData.lit).toBe(true);
  });
  it('gives worlds made without a grid full daylight', () => {
    const w = createWorldUniforms(WORLD_LOOKS.storm);
    expect(w.uLightOn.value).toBe(0);
  });
  it('throws when Three changes a chunk it relies on', () => {
    expect(() => injectTerrain({ vertexShader: 'void main(){}', fragmentShader: 'void main(){}', uniforms: {} }, {})).toThrow(/injection point/);
  });
  it('builds per-chunk materials that share one program and the world uniforms', () => {
    const world = createWorldUniforms(WORLD_LOOKS.storm);
    const a = createTerrainMaterial(world, [REGOLITH, SAND], 'storm');
    const b = createTerrainMaterial(world, [SAND], 'storm');
    expect(a.customProgramCacheKey()).toBe(b.customProgramCacheKey());
    const sa = shaderOf(), sb = shaderOf();
    a.onBeforeCompile(sa as never, undefined as never);
    b.onBeforeCompile(sb as never, undefined as never);
    expect(sa.uniforms.uTiny).toBe(sb.uniforms.uTiny);
    expect(sa.uniforms.uEye).toBe(world.uEye);
    expect(sa.uniforms.uSlotCol).not.toBe(sb.uniforms.uSlotCol);
    expect((sa.uniforms.uSlotPat.value as number[]).length).toBe(8);
  });
  it('sets the world uniforms from the planet look', () => {
    const w = createWorldUniforms(WORLD_LOOKS.asteroid);
    expect(w.uTiny.value).toBe(1.2);
    expect(w.uCurve.value).toBe(900);
  });
  it('curveVertex moves projection into the instance-aware drop and declares uEye once', () => {
    const out = curveVertex(THREE.ShaderLib.standard.vertexShader);
    expect(out).not.toContain('#include <project_vertex>');
    expect(out).toContain('instanceMatrix * mvPosition');
    expect(out.split('uniform vec3 uEye').length - 1).toBe(1);
    expect(out.split('uniform float uCurve').length - 1).toBe(1);
    // The drop is in world space.
    expect(out).toContain('viewMatrix * wp');
  });
  it('curveVertex also works on the depth shader used for shadows', () => {
    const out = curveVertex(THREE.ShaderLib.depth.vertexShader);
    expect(out).toContain('instanceMatrix * mvPosition');
  });
  it('curved depth material assigns the world uniforms and its own cache key', () => {
    const world = createWorldUniforms(WORLD_LOOKS.asteroid);
    const mat = createCurveDepthMaterial(world);
    const sh = { vertexShader: THREE.ShaderLib.depth.vertexShader, fragmentShader: '', uniforms: {} as Record<string, THREE.IUniform> };
    mat.onBeforeCompile(sh as never, undefined as never);
    expect(sh.uniforms.uEye).toBe(world.uEye);
    expect(sh.uniforms.uCurve).toBe(world.uCurve);
    expect(mat.customProgramCacheKey()).toBe('curve-depth-1');
  });
});

describe('carvable look', () => {
  const count = (s: string, call: string) => s.split(call).length - 1;

  it('keeps the compile discipline: shared noise, one Voronoi, unrolled slots', () => {
    expect(count(FRAGMENT_COLOUR, 'fbm(')).toBe(9);
    expect(count(FRAGMENT_COLOUR, 'vn(')).toBe(9);
    expect(count(FRAGMENT_COLOUR, 'vor(')).toBe(1);
    expect(count(FRAGMENT_COLOUR, 'tiny(')).toBe(1);
    expect(FRAGMENT_COLOUR).not.toMatch(/\bfor\s*\(/);
  });

  it('clamps the material edge gap, so a trace slot crossing its weight threshold draws no dashed line', () => {
    expect(FRAGMENT_COLOUR).toContain('float gap = min(best - best2, 0.5);');
  });

  it('fades the bump on faces seen nearly edge-on, so a crater lip draws no dotted line of capped tilts', () => {
    expect(FRAGMENT_NORMAL).toContain('gr *= smoothstep(0.08, 0.3, abs(dot(normal, normalize(vViewPosition))));');
  });

  it('bends the glint grid and hashes its cells at small numbers, so specks form no rows', () => {
    expect(FRAGMENT_COLOUR).toContain('vec2 gq = P * uGlintScale + 3.0 * vec2(A1, B1)');
    expect(FRAGMENT_COLOUR).toContain('mod(gi, 1024.0)');
    expect(FRAGMENT_COLOUR).not.toMatch(/h2[12]\(gi\b/);
  });

  it('draws glints as tiny specks sized in metres, lit on a share of cells that grows with grade', () => {
    expect(FRAGMENT_HEAD).toContain('uniform float uGlintSize; uniform float uGlintDensity;');
    expect(FRAGMENT_COLOUR).toContain('uGlintDensity * min(vGlint.a, 1.0)');
    expect(FRAGMENT_COLOUR).toContain('/ uGlintScale');
    expect(FRAGMENT_COLOUR).not.toContain('vGlint.a * 2.5');
    const w = createWorldUniforms(WORLD_LOOKS.storm);
    expect(w.uGlintSize.value).toBeGreaterThan(0.002);
    expect(w.uGlintSize.value).toBeLessThanOrEqual(0.015);
    expect(w.uGlintDensity.value).toBeLessThanOrEqual(0.5);
  });

  it('tilts each speck by its own facet in world space, so specks catch the light at different angles', () => {
    expect(FRAGMENT_NORMAL).toContain('viewMatrix * vec4(gFacet, 0.0)');
  });

  it('weighs the projection planes without dividing by zero on diagonal walls', () => {
    expect(FRAGMENT_COLOUR).toContain('float tTop = min(clamp((an.y - 0.6) / 0.2, 0.0, 1.0), clamp((gn.y - 0.3) / 0.25, 0.0, 1.0))');
    expect(FRAGMENT_COLOUR).toContain('(hx - hz) / max(hx + hz, 1e-6)');
    expect(FRAGMENT_COLOUR).not.toMatch(/tw\s*\/=/);
  });

  it('never takes the top projection on a steep facet or through a saturated dither', () => {
    expect(FRAGMENT_COLOUR).toContain('vec3 gn = abs(normalize(cross(dFdx(vWp), dFdy(vWp))));');
    expect(FRAGMENT_COLOUR).toMatch(/float dz = clamp\(.*, 0\.0, 0\.999\);/);
  });

  it('has no fresh-cut tint or tool marks: block faces wear the look of their material', () => {
    expect(FRAGMENT_COLOUR).not.toMatch(/freshE|uFresh|uMark|uSlotTrue|mkS|mkC/);
    expect(FRAGMENT_HEAD).not.toMatch(/uSlotTrue|uFresh|uMark/);
    expect(FRAGMENT_COLOUR).toContain('float bare = max(vCut.x, vCut.y);');
    expect(FRAGMENT_COLOUR).toContain('bumpH = (A1 - 0.5)*0.25');
  });

  it('darkens block edges on cut and placed faces only, and draws cracks inside the block being broken', () => {
    expect(FRAGMENT_HEAD).toContain('uniform vec2 uEdge; uniform vec4 uCrack;');
    expect(FRAGMENT_COLOUR).toContain('vec3 fe = abs(fract(vWp + 0.5) - 0.5);');
    expect(FRAGMENT_COLOUR).toContain('step(0.5, vCut.x)');
    expect(FRAGMENT_COLOUR).toContain('vec3 cq = vWp - uCrack.xyz;');
    // Cracks and edges add no Voronoi call: one per pixel stays the rule.
    expect(FRAGMENT_COLOUR.split('vor(').length - 1).toBe(1);
    const world = createWorldUniforms(WORLD_LOOKS.storm);
    expect(world.uEdge.value.x).toBe(T.carvedLook.edgeWidth);
    expect(world.uEdge.value.y).toBe(T.carvedLook.edgeDark);
    expect(world.uCrack.value.w).toBe(0);
  });

  it('reads the cut and glint attributes', () => {
    const sh = shaderOf();
    injectTerrain(sh, {});
    expect(sh.vertexShader).toContain('attribute vec4 aCut');
    expect(sh.vertexShader).toContain('attribute vec4 aGlint');
    expect(sh.vertexShader).toContain('vWn = normalize(mat3(modelMatrix) * objectNormal)');
    expect(sh.fragmentShader).not.toContain('uSlotTrue');
    expect(sh.fragmentShader).toContain('discard');
    expect(sh.fragmentShader).toContain('roughnessFactor = mix(roughnessFactor');
    expect(sh.fragmentShader).toContain('totalEmissiveRadiance += vGlint.rgb');
  });

  it('gives height-grid materials the hole, carvable surface ones its inverse and others none, on one program', () => {
    const world = createWorldUniforms(WORLD_LOOKS.storm);
    const hole = createHoleUniforms(4);
    const grid = createTerrainMaterial(world, [REGOLITH], 'storm', hole);
    const carved = createTerrainMaterial(world, [REGOLITH], 'storm');
    const surface = createTerrainMaterial(world, [REGOLITH], 'storm', hole, -1);
    expect(grid.customProgramCacheKey()).toBe('terrain-look-6');
    expect(carved.customProgramCacheKey()).toBe('terrain-look-6');
    expect(surface.customProgramCacheKey()).toBe('terrain-look-6');
    const sg = shaderOf(), sc = shaderOf(), ss = shaderOf();
    grid.onBeforeCompile(sg as never, undefined as never);
    carved.onBeforeCompile(sc as never, undefined as never);
    surface.onBeforeCompile(ss as never, undefined as never);
    expect(sg.uniforms.uHoleOn.value).toBe(1);
    expect(sc.uniforms.uHoleOn.value).toBe(0);
    expect(ss.uniforms.uHoleOn.value).toBe(-1);
    expect(ss.uniforms.uHole).toBe(hole.uHole);
    // Tiles sit behind carvable chunks where both draw; carvable chunks are not offset.
    expect(grid.polygonOffset).toBe(true);
    expect(surface.polygonOffset).toBe(false);
    expect(carved.polygonOffset).toBe(false);
    expect(hole.uHoleRect.value.w).toBeGreaterThan(0);
    expect(sg.uniforms.uHole).toBe(hole.uHole);
    expect(sc.uniforms.uHole).toBeDefined();
    expect((sg.uniforms.uSlotCol.value as THREE.Vector3[]).length).toBe(8);
    expect(sg.uniforms.uCrack).toBe(world.uCrack);
    expect(hole.uHole.value.image.width).toBe(4);
  });

  it('cuts the hole into skirts, the plain and shadow depth too', () => {
    const world = createWorldUniforms(WORLD_LOOKS.asteroid);
    const hole = createHoleUniforms(4);
    const lambert = holeMaterial(new THREE.MeshLambertMaterial(), hole, null, 'plain');
    const sh = { vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader, uniforms: {} as Record<string, THREE.IUniform> };
    lambert.onBeforeCompile(sh as never, undefined as never);
    expect(sh.fragmentShader).toContain('discard');
    expect(sh.uniforms.uHoleRect).toBe(hole.uHoleRect);
    expect(lambert.customProgramCacheKey()).toBe('plain-hole');
    const depth = createHoleDepthMaterial(world, hole);
    const ds = { vertexShader: THREE.ShaderLib.depth.vertexShader, fragmentShader: THREE.ShaderLib.depth.fragmentShader, uniforms: {} as Record<string, THREE.IUniform> };
    depth.onBeforeCompile(ds as never, undefined as never);
    expect(ds.vertexShader).toContain('instanceMatrix * mvPosition');
    expect(ds.fragmentShader).toContain('discard');
    expect(depth.customProgramCacheKey()).toBe('hole-curve-depth-1');
  });
  it('lets skirts and the plain read the light grid when given it', () => {
    const light = new LightTexture({ sx: 1, sy: 1, sz: 1, ox: 0, oy: 0, oz: 0, data: new Uint8Array(2), version: 0 }).uniforms;
    const world = createWorldUniforms(WORLD_LOOKS.asteroid, light);
    const skirt = holeMaterial(new THREE.MeshStandardMaterial(), createHoleUniforms(4), world, 'skirt', light);
    expect(skirt.customProgramCacheKey()).toBe(`skirt-hole-curve${LIGHT_KEY}`);
    expect(skirt.userData.lit).toBe(true);
    const sh = shaderOf();
    skirt.onBeforeCompile(sh as never, undefined as never);
    expect(sh.uniforms.uLight).toBe(light.uLight);
    expect(sh.fragmentShader).toContain('discard');
  });
});
