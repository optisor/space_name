import { makePlace, PLACE_IDS } from './make';
import type { Made } from './rooms';
import { drawSurface, SURFS, type Surf } from './surfaces';

/** Off the page's own thread: one of these draws what things are made of, another builds the places (station graphics design). */
export type Ask = 'surfaces' | { places: true; first: readonly string[] };
export type Answer = { surface: Surf; picture: Uint8Array<ArrayBuffer> } | { place: Made };

const to = self as unknown as { onmessage: ((e: MessageEvent<Ask>) => void) | null; postMessage(a: Answer, move: Transferable[]): void };
to.onmessage = (e) => {
  if (e.data === 'surfaces') {
    for (const surface of SURFS) {
      const picture = drawSurface(surface);
      to.postMessage({ surface, picture }, [picture.buffer]);
    }
    return;
  }
  for (const id of new Set([...e.data.first, ...PLACE_IDS])) {
    const place = makePlace(id);
    to.postMessage({ place }, place.parts.flatMap((p) => [p.pos.buffer, p.nor.buffer, p.uv.buffer, p.col.buffer, p.idx.buffer] as ArrayBuffer[]));
  }
};
