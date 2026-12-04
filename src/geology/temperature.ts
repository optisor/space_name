import type { GeologyParams } from './params';

/** Rock temperature in °C: the surface temperature, the heat gradient (°C per 100 m), and up to 40 °C more within 60 m of an intrusion. */
export function temperatureAt(p: GeologyParams, depth: number, intrusionDist: number): number {
  const near = Math.max(0, 1 - intrusionDist / 60);
  return p.surfaceTemp + (Math.max(0, depth) * p.heatGradient) / 100 + 40 * near;
}
