import { anchoredLandforms } from './anchored';
import { impactLandforms } from './impact';
import { registerLandform } from './registry';
import { surfaceLandforms } from './surface';
import { tectonicLandforms } from './tectonic';
import type { LandformModule } from './types';
import { volcanicLandforms } from './volcanic';
import { waterLandforms } from './water';

/** Every landform module. Each later task adds its group here. */
const groups: LandformModule[][] = [impactLandforms, tectonicLandforms, waterLandforms, volcanicLandforms, anchoredLandforms, surfaceLandforms];
for (const group of groups) for (const m of group) registerLandform(m);

export { ORDER, landformModule, orderedModules, registerLandform, unregisterLandform } from './registry';
export { landformsNear } from './lookup';
