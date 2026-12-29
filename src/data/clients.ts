/** Who gives out special work (special contracts design): each remembers for themselves how far they trust you. */
export type ClientId = 'rescue' | 'science' | 'company' | 'smugglers';
export interface Client { name: string; colour: string; /** Stars you need before they speak to you at all. */ stars: number; about: string }
export const CLIENTS: Readonly<Record<ClientId, Client>> = {
  rescue: { name: 'Rescue service', colour: '#ff6a5a', stars: 0, about: 'They go out when somebody calls' },
  science: { name: 'Scientists', colour: '#7ff3ff', stars: 0, about: 'They want to know what happened, and why' },
  company: { name: 'The company', colour: '#ffc04d', stars: 0, about: 'They pay well, and on the day' },
  smugglers: { name: 'No name', colour: '#a98be8', stars: 1, about: 'They would rather not say' },
};
export const CLIENT_IDS = Object.keys(CLIENTS) as ClientId[];
export const isClient = (v: unknown): v is ClientId => typeof v === 'string' && Object.hasOwn(CLIENTS, v);
