/** Ore mass for people: 640 t, 12.3 kt, 4.56 Mt, 3.09 Gt. */
export function formatTonnes(t: number): string {
  if (t >= 1e9) return `${(t / 1e9).toPrecision(3)} Gt`;
  if (t >= 1e6) return `${(t / 1e6).toPrecision(3)} Mt`;
  if (t >= 1e4) return `${(t / 1e3).toPrecision(3)} kt`;
  return `${Math.round(t).toLocaleString('en-US')} t`;
}

/** Cave, gas and water volumes: none, 640 m³, 1,280k m³. */
export function formatVolume(m3: number): string {
  if (m3 <= 0) return 'none';
  if (m3 >= 1e5) return `${Math.round(m3 / 1e3).toLocaleString('en-US')}k m³`;
  return `${Math.round(m3).toLocaleString('en-US')} m³`;
}
