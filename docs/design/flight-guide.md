# Flying without the maths: the mark, and the autopilot

From the storyboard `docs/storyboards/flight-guide-mockup.html` and its answers (1B, 2A with a note, 3A, 4C, 5C).

The orbits stay real. The game works out the push and shows it; nobody calculates speeds or paths in their head.

## The push she needs

- The game's test pilot already flies every trip with only her keys, so it becomes the game's own guide.
- Many times a second it works out which way she should be going against the target, and how far off she is: "the push she needs".
  - The push has a direction and a size in km/s.
  - The pilot's own rule decides how fast she should be closing on the target: fast while far away, slower near it, so she can be caught there.
- Under 0.05 km/s she is **on course**: nothing to do but wait, or brake when the line says so.

## The mark (every ship has it)

- **The turn arrow.** While her nose is more than 10° from the push's direction, a cyan arrow beside the crosshair points the way to turn. The direction comes from the push's direction seen through the window. It shrinks as she comes round, and goes away within 10°.
- **The mark on the crosshair** (the user's design). Once she points the right way, a cyan cross sits on the crosshair.
  - Its arms reach out as far as the push she needs: a big push, long arms; a small one, short arms. On a log scale, from 16 px for almost nothing to 60 px for 2 km/s or more.
- **Your crosshair grows as you push.** While W is held, the crosshair's own white arms grow from the centre with the push given so far, a share `given / (given + still needed)` of the mark's arms. When they reach the mark's arms you have pushed enough: let go.
  - "Given" counts from the moment W is pressed.
  - It goes back to 0 when W has been let go for 1.5 s, or when she is on course.
- **On course**, the mark goes away and the crosshair is a plain small cross again.
- **No new words** (answer 2A). The lines the cockpit already says, such as "Brake: nose on the orange cross", stay as they are.
- **On the map,** a cyan arrow from her shows the push's direction (answer 3A). Its length grows with the push she needs. It is hidden when she is on course.

## The autopilot (bought)

- **It is sold at the station** for 12,000 cr, as one more part of her ("Her autopilot", one step), beside hold, tank, engine and bay.
- **You choose each trip:**
  - **P flies fast.** She pushes hard, using the test pilot's fast speed.
  - **O saves fuel.** She pushes gently and coasts longer, at about half that speed.
- **What it does.** She turns, pushes, coasts and brakes by herself with her own keys, so the jets and the flame show. Going into orbit or docking still plays by itself, as now.
- **Any flying key takes over:** W S A D, the arrows, Space C, Q E or F. The line says "Autopilot off: you fly".
- **While she coasts,** T still makes time run faster.
- **Without it,** P or O says "The autopilot is sold at the station: 12,000 cr".
- **The key card** gains two rows: P "Autopilot: fast (once bought)" and O "Autopilot: saving fuel (once bought)".
- **While it flies,** the line says "Autopilot: fast" or "Autopilot: saving fuel", unless something more important is said.
