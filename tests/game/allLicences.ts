import { Licences } from '../../src/game/licences';

/** One who may fly everything. */
export const allLicences = (): Licences => new Licences(() => ({ get: () => 1 }));
