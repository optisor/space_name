# The helmet from inside

Outside on foot, in first person, you look out of your helmet: its edge is round the view, the readings are light on its
curved glass, and your breath fogs it a little. The storyboard is `docs/storyboards/visor-mockup.html`, the answers are in
`docs/storyboards/answers/visor.json`: only the corners, readings that bend with the glass, more breath at work and in the
cold, breathing heard softly all the time, dust, frost and glare, and a window of its own for each helmet.

It is not shown in the ship, in the station or over the shoulder (V).

## What it does

- **The window.** Basic helmet: an edge all round. Lamp helmet: only the corners. Survey helmet: hardly any edge.
- **The readings.** Air, jet and radiation stand bent at the left, laser and load at the right; what runs low blinks red.
  The tool slots curve along the bottom. They stay with the helmet and lag a little when you turn. The crosshair, the
  prompts and the build bar are as they were.
- **Breath.** Each breath out leaves fog low on the glass and it dries before the next. Work (running, digging, the jet, a
  heavy load, being hurt, thin air) makes it quicker, thicker and louder over about 6 s, and rest settles it over about
  11 s. Cold makes it thicker and slower to clear. It never covers the middle of the view.
- **Sound.** One cue starts both the sound and the breath on the glass, so they are in step. Without air it is the
  suffocation breathing of the on-foot design, in the ship too.
- **Dust** gathers with each block broken within 7 m and in dusty weather. Rain washes it, and it is gone once you are in
  the ship or in a room full of air.
- **Wiping it.** As soon as the glass is dusty your own left arm, the one in view, reaches up outside the helmet, wipes
  there and back with its glove, and goes back to where it hung (2.7 s); not more than once a minute by itself. It does so
  while you dig too: the right hand keeps working. Z wipes whenever you want. What the left hand held is let down
  meanwhile. The middle comes mostly clear, with thin streaks; the sides stay dusty, and what was pushed aside lies along
  the edges until rain, the next wipe or going inside. New dust settles over it. The storyboard is
  `docs/storyboards/visor-wipe-mockup.html`, the answers are in `docs/storyboards/answers/visor-wipe.json`.
- **Frost** creeps in from the edge where it is cold: the world's own temperature, warmer in the sun and colder at night,
  far more so without air. It melts inside.
- **Glare** when the sun is in view or just outside it, and nothing stands before it: not ground, rock or a roof.

## How it is built

- `src/game/helmet.ts`: the model, free of any picture: effort, breath, fog, frost, dust, whether the sun is seen, the lag.
- `src/game/helmetView.ts`: one pass over the finished picture. The blur behind the breath reads a small copy of the
  picture, made only while there is fog.
- `src/game/visorWipe.ts`: when the hand wipes, the way it goes (`FpArms.wipe` poses the arm by it), and the map of what it
  left. `Helmet.dust` is what settled evenly since the last wipe and is not in the map; `Helmet.old` is what lay there
  then, and the map tells which share of it is left at each place and how much is smeared there.
- `src/game/glassGauges.ts` and the HUD styles: the bent gauges, which take the bars' place.
- `PlanetScene.overlay` is what draws after the scene. The numbers are in `TUNING.helmet`.
