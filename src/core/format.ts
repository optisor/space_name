/** Ore mass for people: 640 t, 12.3 kt, 4.56 Mt, 3.09 Gt. */
export function formatTonnes(t: number): string {
  if (Math.round(t) < 1e4) return `${Math.round(t).toLocaleString('en-US')} t`;
  const units = [['kt', 1e3], ['Mt', 1e6], ['Gt', 1e9]] as const;
  let i = t >= 1e9 ? 2 : t >= 1e6 ? 1 : 0;
  // Pick the unit after rounding, so 999,999 t reads 1.00 Mt and not 1.00e+3 kt.
  while (i < units.length - 1 && Number((t / units[i][1]).toPrecision(3)) >= 1000) i++;
  return `${(t / units[i][1]).toPrecision(3)} ${units[i][0]}`;
}

/** Cave, gas and water volumes: none, 640 m³, 1,280k m³. */
export function formatVolume(m3: number): string {
  if (m3 <= 0) return 'none';
  if (m3 >= 1e5) return `${Math.round(m3 / 1e3).toLocaleString('en-US')}k m³`;
  return `${Math.round(m3).toLocaleString('en-US')} m³`;
}
