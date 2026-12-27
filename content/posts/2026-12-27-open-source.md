---
title: "Roomkit is open source"
date: 2026-12-27
kind: changelog
summary: "The whole thing is on GitHub under the MIT license, and everyone builds on their own LLM Gateway key."
---

Roomkit is on [GitHub](https://github.com/smakosh/roomkit) now, under the MIT license: the furniture engine, the layout rules, the 3D rooms, the build guides and the scripts that make them.

## Bring your own key

After signing up you add your own [LLM Gateway](https://llmgateway.io) key. It picks furniture, listens to your requests and develops the photos, and you pay LLM Gateway for what you use. The key is stored encrypted, never goes back to a browser, and can be removed under Account at any time.

## Better on a phone

- Walk with one thumb and look around with the other.
- Drag a piece with one finger, pinch with two.
- Pages scroll past the 3D rooms instead of getting stuck in them.
- The shopping list has the country picker, on every screen.

## Better rooms

- What you use the room for decides what goes in. Work from home always gets a desk, breakfast always gets a place to sit.
- Everything picked fits. What is too big is swapped for a smaller piece before you see it.
- Beds and sofas leave space for the curtains behind them.
- A new home keeps the country you pick and your last change.

## Better editing

- Swap a piece and the new one stands in the same spot, as many times as the old one did. A new fridge or cooker fits into the kitchen run, and the cabinets around it adjust. A cabinet on legs stands on the floor, one without hangs on the wall.
- Take out a table and its lamp moves to another one. When there is none, the lamp leaves with it and Roomkit tells you.
- Roomkit names every piece that finds no place after a change, with one tap to undo it.
- A chair you added or took away stays that way when you change the size of the room.
- Drop a piece anywhere. It lands on the nearest free floor and never inside something else.
- Undo takes you back to the floor you were on. Your photos, the name and the country stay.
- What does not fit after you make a room smaller is marked, and not on the bill. Try it again when there is space.
- On a phone you can delete a floor.
- The arrow keys turn the pages of a build guide, or move through a menu, and no longer push the furniture behind it.
- The prices of your own country load again, for homes of any size.

## Want to help?

Start with the pieces that look least like the real ones: `npm run ikea:worst` lists them. The [contributing guide](https://github.com/smakosh/roomkit/blob/main/CONTRIBUTING.md) has the rest.
