# Day and night, weather, and the sky

Today the sun stands still on every world. It is never night, and solar arrays give the same power for ever
(`session.sun` is read once from the world look's `sunDir`). This design makes time pass. The sun or suns cross the
sky, and the moons and the parent planet show in the sky with their phases. Nights are as dark as the sky makes them,
eclipses happen when bodies line up, and every world gets weather that matters.

Storyboard: [docs/storyboards/day-night-weather-mockup.html](../storyboards/day-night-weather-mockup.html), answers in
[docs/storyboards/answers/day-night-weather.json](../storyboards/answers/day-night-weather.json):

- day length: long and real-feeling, 2 h and more (C);
- night: as dark as the sky makes it (C);
- the sky: made for each world from its own star system (A);
- weather: changes the looks, solar output and how far you see, and the wind pushes (C);
- airless worlds: space weather, plus ice geysers (C);
- warnings: a clock and a forecast on the HUD (A). Note: "forecast but just like in real life it can be wrong and
  sometimes very wrong (very rarely)";
- eclipses: yes, when bodies line up (A).

The user also asked: "I want the sun (maybe suns) and moon (moons) or planets (if I am on a moon)".

It is built in three parts, each one playable on its own:

1. **The sky and the clock** (sections 1–5): star system, moving suns, bodies, phases, eclipses, night light, solar
   output, HUD clock.
2. **Weather on worlds with air** (sections 6–8): weather states, the forecast, the looks, seeing distance, solar
   loss, wind pushing you and the mule, dust on panels.
3. **Space weather and geysers** (section 9): solar storms and radiation, meteor showers, ice geysers, dust burying
   small things.

## 1. The star system

Made from the world's seed, like the ground. It is a new module, `src/sky/system.ts`: a pure function from `(seed,
typeId)` to a `StarSystem` record. It needs no scene and is tested on its own.

- **Suns: 1 to 3.** One sun 60%, two 30%, three 10%: about the real share of multiple stars. Each has a spectral
  class that gives its colour and brightness. G and K are the most common, then F and M. A dim M companion is a small
  orange dot. Two or three suns of near-equal brightness make two or three real shadows. A far companion is a bright
  star by day and its own small "sun" by night.
- **What the world is.**
  - **Calm moon and ice moon** are moons of a parent planet. The planet's kind (banded gas giant, ringed ice giant,
    rocky) comes from the seed, and the ice moon's parent is more often a ringed ice giant. The moon is tidally
    locked, so the planet hangs **fixed in the sky** at a point set by where on the moon you landed. Sister moons
    (0–3) cross the sky.
  - **Storm world and heavy giant** are planets with 0 to 4 moons of their own.
  - **Asteroid**: no moons and no parent. Other belt rocks show as slow-moving faint points.
- **Orbits** are circles with a small tilt each. This is enough for real-looking phases and for eclipses that happen
  only some days, not every day.
- **Angular sizes** come from body size over distance. A parent planet can fill 10–30° of the sky, a moon 0.5–4°.

## 2. The clock and the day

- **Day length per world: 2 to 5 real hours**, from the seed (answer C). On a tidally locked moon the day is its
  orbit round the planet. The lander's world info shows "Day: 3 h 20 min".
- **The clock shows local time**, 00:00 to 24:00, stretched over the world's day. "14:20" means the same thing on
  every world: early afternoon.
- **You land at mid-morning** (07:30–09:30 local, from the seed), so a first visit starts in daylight.
- **Time runs only while you play**, like the decor clock. It is saved per planet as `sky.clock` (seconds). It is a new
  optional field, so old saves load at the landing time.
- **Battery balance.** Machines run 48× real time (`B.timeScale`), so a 1 h night stands for 48 machine-hours.
  Batteries and the starter kit get retuned so a starter base gets through a **short** night on batteries. Long
  nights need more batteries or a reactor. The numbers go in the plan once they're measured in play.

## 3. Moving suns, light and shadows

- Each sun's direction is worked out each frame from the clock, the system and the landing latitude. The sun rises,
  crosses and sets on an arc tilted by latitude, so it is not always straight overhead at noon.
- **The brightest sun** is the main light and casts the shadow map, as today. **Other suns** are extra directional
  lights. On High quality a second sun also gets a shadow map. On lower settings it only lights, so there are two
  shadows on High and one otherwise. The quality menu says so.
- The shadow box keeps following the camera, with its basis worked out again when the sun moves. It is snapped as
  today, so shadows don't shimmer as the sun moves.
- **Sky colour:**
  - airless worlds stay black;
  - air worlds blend day, dusk and night colours by the main sun's height, with a reddened horizon near sunset;
  - fog colour follows the sky.

  The sky is a gradient dome shader, kept small, with no loops over noise, so it doesn't add compile stalls (real-GPU
  check).
- **Stars** fade in on air worlds as the sky darkens. On airless worlds they are always out.

## 4. Bodies in the sky

- Each sun, moon and parent planet is a camera-facing disc on the sky dome, at its real angular size.
- **Phases are real.** The lit side faces the sun, and the shape comes from the sun–body–you angle. The parent planet
  is thin at noon and full at midnight, as on the storyboard.
- **The parent planet's look** (bands, colours, rings) comes from its kind and seed. Rings tilt by the orbit and cast
  no light.
- Suns get a glow. On air worlds they redden and dim near the horizon.

## 5. Night light and eclipses

- **Night is as dark as the sky makes it** (answer C):
  - Ambient light at night is starlight (very dim), plus planetshine and moonlight. Each is the body's lit fraction ×
    its angular area × its albedo, from the system.
  - Changed 2026-12-26: nights are dark for real. Planetshine is twice the true amount, no more; under a full planet you
    make out shapes, under a bare sky nothing. Work at night takes a lamp helmet or base lamps.
  - The helmet lamp and base lamps already exist and matter now.
  - On air worlds the sky keeps a little glow for a while after sunset (twilight).
- **Eclipses happen when bodies line up**: when a sun's disc overlaps a moon's or the planet's.
  - The covered share of the sun's disc dims that sun's light and its solar output by the same share. A full eclipse
    brings out the stars, and the sun shows as a black disc with a bright ring.
  - On a moon the parent planet causes eclipses near local noon, on the days the tilt lines up.
  - The HUD forecast lists eclipses (they are known exactly).
- **Solar output** follows the light: `MODULES.solar.kw ×` the sum over suns of (height factor × that sun's
  brightness × not-eclipsed share) × the weather factor (section 7). This replaces the fixed `sunHeight` value in
  `session.sun`, which already feeds the base.

## 6. Weather states (worlds with air)

Weather is a chain of states per world, each with a length. It is worked out ahead of time from the seed and the
clock, so it is the same whenever you look and can be forecast.

| World | States |
| --- | --- |
| Storm world | clear, breezy, dust devils, dust storm (rare, long: 20–60 min) |
| Heavy giant | hazy, fog banks, rain, rainstorm |

Between states the weather blends over a few minutes, so it never snaps. The world type's `wind` stays the strongest
gust, and the state sets how much of it blows.

## 7. What weather does

- **Looks**: dust storm, dust devils, rain, fog banks, sky colour. Particles are drawn only near the camera, in one
  instanced draw per kind.
- **Seeing distance**: fog density follows the state. Dust storm: about 40 m. Rainstorm: about 60 m.
- **Solar loss**: a dust storm takes 70% off, rain 50%, haze 20%.
- **Dust on panels** (storm world): dust settles on solar arrays over time, more in storms, and takes up to 60% off.
  Wipe a row clean with **E** at it. A dust devil passing over a row blows it clean, as on Mars. The amount is shown
  on the solar screen and saved per row.
- **Wind pushes**:
  - The player's existing push (`env.wind`, `O.windShare`) now follows the weather state and real gusts. Walking
    into the wind is slower. Standing still, your feet still hold, as today.
  - The mule is pushed too. Strong side gusts on a slope can tip it, using the slope check the mule already has.
  - In the strongest gusts the mule stops and waits ("Mule waiting out the gust").
  - Rock overhead still stops the wind (`env.roofed`).

## 8. Clock and forecast on the HUD

- **One HUD chip**: a ☀ or ☾ icon, local time, and the next change: "☀ 14:20 · sunset in 38 min".
- **One forecast chip** when something is coming within 10 minutes: "Dust storm in 4 min".
- **Lander and base screens** have a full forecast page: sunset and sunrise, eclipses, and the weather for the next
  few hours.
- **The forecast can be wrong** (user's note). It is the true future seen through noise:
  - the timing is usually off by a little, more the further ahead it looks;
  - about 1 in 8 forecasts calls the wrong strength (rain for a rainstorm);
  - about 1 in 50 is **very** wrong: a storm that never comes, or one that comes unforecast.

  These come from the seed, so loading a save does not change them. Sunsets, sunrises and eclipses are always right.

## 9. Space weather, geysers and burying (part 3)

- **Solar storms** (every world; the only weather on the moon and the asteroid besides meteors):
  - A warning comes 5–10 minutes ahead (the forecast can be wrong here too).
  - During the storm, radiation builds a dose on each crew member out in the open. Rock overhead or being inside the
    lander or a sealed room stops it.
  - The suit shows a dose meter. Past a limit you get warnings, then the same slow, final death as running out of
    oxygen (on-foot design: realistic, one difficulty).
  - Machines are not hurt. Solar output goes **up** a little.
- **Meteor showers**: streaks in the sky, and rare small impacts that carve a crater with the existing blast. Never
  within 60 m of you, the lander or any base piece.
- **Ice geysers** (ice moon): the world's vents become ice geysers. They erupt now and then, with a plume and frost
  falling nearby. Frost whitens the ground for a while and drops loose water-ice pieces you can pick up near the
  vent.
- **Dust burying** (storm world): tools and items lying in the open through a dust storm sink half into the ground
  and get a dust coat. They are harder to spot but keep their pickup marker, and they are never lost.

## 10. Saving

New optional fields, so old saves load:

- per planet: `sky.clock`;
- per solar row: `dust`;
- per crew member: `dose`.

The weather and the system are worked out from the seed and the clock, so they are not saved.

## 11. Testing

- `src/sky/system.ts`:
  - the same seed gives the same system;
  - sun count shares across many seeds;
  - moons have a parent and planets have none;
  - angular sizes are in range.
- Clock, sun path and phases:
  - noon is highest, midnight is below the horizon;
  - the parent planet is full at midnight and new at noon;
  - the lit side faces the sun.
- Eclipses: the covered share is exact for test geometries.
- Weather: the same seed and clock give the same state, the blends are smooth, the forecast error shares hold across
  many seeds, and sunsets in the forecast are exact.
- Solar output: night gives 0, an eclipse dims by the covered share, and dust and weather multiply in.
- Real-GPU check (ANGLE D3D11): time an open-and-fly run against today. The sky shader and particles must add no
  compile stall and fit the frame budget.
