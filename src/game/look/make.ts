import { ROOMS, type RoomId } from '../../data/station';
import { STRETCHES } from '../streetPlan';
import { buildHall } from './hall';
import { buildRoom, type Made } from './rooms';
import { buildStreet, streetId } from './street';

/** Every place of the station, in the order they are made: where you come in first. */
export const PLACE_IDS: readonly string[] = ['bay', ...Array.from({ length: STRETCHES }, (_, i) => i).sort((a, b) => Math.min(a, STRETCHES - 1 - a) - Math.min(b, STRETCHES - 1 - b)).map(streetId), ...ROOMS.map((r) => r.id)];

export function makePlace(id: string): Made {
  if (id === 'bay') return buildHall();
  if (id.startsWith('street')) return buildStreet(Number(id.slice(6)));
  return buildRoom(id as RoomId);
}
