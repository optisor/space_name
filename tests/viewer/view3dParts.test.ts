import { describe, expect, it } from 'vitest';
import * as scene from '../../src/scene/planetScene';
import { rockSite, viewMode } from '../../src/viewer/view3d';

// rockSite and viewMode moved to the planet scene (tests/scene/planetSceneParts.test.ts); the viewer re-exports them.
describe('view3d re-exports', () => {
  it('gives the planet scene parts under their old import', () => {
    expect(rockSite).toBe(scene.rockSite);
    expect(viewMode).toBe(scene.viewMode);
  });
});
