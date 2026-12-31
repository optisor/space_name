import { mulberry32 } from '../core/random';
import { CLOTHES, HAIRS, SKINS, TRIMS, type Looks } from './people';

const STYLES = ['short', 'long', 'bun', 'bald', 'curly', 'short'] as const;
/** Somebody nobody has met yet: a face by a number, always the same. */
export function callerLooks(seed: number): Looks {
  const r = mulberry32(seed ^ 0x2f6b), of = <A>(l: readonly A[]): A => l[Math.floor(r() * l.length)], body = r() < 0.5 ? 'man' : 'woman';
  const style = of(STYLES);
  return { body, cloth: of(CLOTHES), trim: of(TRIMS), skin: of(SKINS), hair: of(HAIRS), style: body === 'woman' && style === 'bald' ? 'bun' : style, tall: 0.94 + r() * 0.12, age: r(), ...(body === 'man' && r() < 0.4 ? { beard: r() < 0.6 ? 1 as const : 2 as const } : {}), glasses: r() < 0.25 };
}
