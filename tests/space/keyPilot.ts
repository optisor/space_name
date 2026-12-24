import { Autopilot } from '../../src/space/guide';

/** The game's own autopilot, told how fast to let her get. */
export class KeyPilot extends Autopilot {
  constructor(private readonly km = 1.6) {
    super('fast');
  }

  protected override cruise(): number {
    return this.km;
  }
}
