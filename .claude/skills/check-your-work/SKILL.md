---
name: check-your-work
description: Look at and test a change to Daily Commute before calling it done. Use after any edit to the world, a vehicle or the driving rules.
---

# Check your work

The game is something people look at and ride through. Code that runs is not enough.

## 1. Rules

```bash
npm run check
```

## 2. Pictures

```bash
npm run look -- /tmp/after "33.4,-22,2.5 31,16,2.2" "26,10,2 40,0,2"
```

Each view is `cameraEast,cameraNorth,cameraHeight targetEast,targetNorth,targetHeight`. `TIME=sunset` and `TIER=low` work too. All views of one command share one start-up, so ask for several at once.

Open the pictures and look for:

- things floating, sunk into the ground or poking through each other
- flickering or patchy ground
- text that is mirrored, cut off or shows empty boxes instead of Khmer
- a tree or pole in front of the thing you made
- `drawCalls` and `triangles` far above what they were before your change

Use rider height, 1.5 to 2.5 m. A view from the sky hides most mistakes.

## 3. A ride

If people can ride there:

```bash
npm run ride -- "26.3,14.2" "30,-0.4" "36,-24.5"
```

All five vehicles must say `ok`. After a `FAIL`, the output says where it stopped: look there for a collider.

## 4. The whole game

```bash
npm test
npm run format
```

## 5. Report honestly

Say what you changed, what you looked at and what you did not test. The tools use software rendering, so they say nothing about the frame rate on a real computer or phone.
