# Lights for the night

Chosen on the storyboard `docs/storyboards/lights-mockup.html` (2026-12-26): 1B, 2A, 3C.

- **The lander.** Four lamps between its legs flood the ground under it, and one low on its front lights the land ahead,
  which is what you see from the seat. Every lander has them. They reach 160 m in the air, 40 m standing, and stay on
  after landing in the dark.
- **Helmets.** Every helmet has a lamp: Basic 8 m, Lamp 15 m, Survey 30 m.
- **On and off.** By themselves, by the daylight where the helmet or the lander is (sun, weather, eclipse, how deep
  underground): on under 5% of full daylight, off over 8%. L turns them off or on: the lander's when you are aboard, the
  helmet's on foot. What L said holds until day or night brings the light there by itself.
- Lights cast no shadows, so the lander's are off for you while you are in a mine under it: they would shine through the
  rock.
- Code: `src/game/landerLights.ts` (`LanderLights`, `LightSwitch`), `src/game/helmetLamp.ts`, `placeLights` in
  `src/game/session.ts`; numbers in `flight.lights` and `equip.lamp` of `src/data/tuning.ts`. All three spotlights are in
  the scene for the whole visit; off is intensity 0.
