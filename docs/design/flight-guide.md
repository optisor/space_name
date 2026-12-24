# Flying without the maths: the mark, and the autopilot

From the storyboard `docs/storyboards/flight-guide-mockup.html` and its answers (1B, 2A with a note, 3A, 4C, 5C), and the mark redrawn in `docs/storyboards/flight-mark-mockup.html` (1A, 2A, 3B).

The orbits stay real. The game works out the push and shows it; nobody calculates speeds or paths in their head.

## The push she needs

- The game's test pilot already flies every trip with only her keys, so it becomes the game's own guide.
- Many times a second it works out which way she should be going against the target, and how far off she is: "the push she needs".
  - The push has a direction and a size in km/s.
  - The pilot's own rule decides how fast she should be closing on the target: fast while far away, slower near it, so she can be caught there.
- Under 0.05 km/s she is **on course**: nothing to do but wait, or brake when the line says so.

## The mark (every ship has it)

- **The turn arrow.** While her nose is more than 10° from the push's direction, a cyan arrow beside the crosshair points the way to turn. The direction comes from the push's direction seen through the window. It shrinks as she comes round, and goes away within 10°.
- **The target in space** (the user's design, redrawn in `docs/storyboards/flight-mark-mockup.html`, answers 1A, 2A, 3B). The mark is not on the crosshair: it floats in space where the push points, seen through the window like the green "going" circle. It is a cyan circle with small crosshair arms.
  - Its arms reach out as far as the push she needs: a big push, long arms; a small one, short arms. On a log scale, up to 60 px for 2 km/s or more, and never under 22 px, so they show outside the circle. While you push they stay the size of the whole push (given + still needed) (2A).
  - It shows whenever it is in the window and she is not on course; the turn arrow at the crosshair points to it while it is more than 10° off (1A).
- **Turn your crosshair onto it, then push: your crosshair grows.** Once her nose is within 10° of it, while W is held the crosshair's own white arms grow from the centre with the push given so far, a share `given / (given + still needed)` of the target's arms. When they are as long as the target's you have pushed enough: let go.
  - "Given" counts from the moment W is pressed with her nose within 10° of the target.
  - It goes back to 0 when W has been let go for 1.5 s, or when she is on course.
- **On course** (3B), the target and your crosshair turn green for 2 s, then the target goes and the crosshair is a plain small white cross again. It turns green again only after the push has been back above 0.1 km/s.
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
