---
title: "Voice studio: go full screen and tell the room what to change"
date: 2026-11-14
kind: changelog
summary: "Open a room full screen, tap the mic and say it: move or add furniture, recolour any piece, repaint the walls, change the floor and wall finish, switch the light. Everything saves."
---

Every room now opens in a **voice studio**. Press the full screen button on the room, or **Talk to the room**, then tap the mic (or hold Space) and say what you want.

## What you can say

- **Place furniture anywhere.** "Move the sofa against the left wall", "put the lamp next to the armchair", "turn the desk around", "remove the rug".
- **Add and swap pieces.** "Add a tall plant in the corner", "add a yellow armchair next to the coffee table", "swap the coffee table for a round one". New pieces come from the same IKEA catalog, with price and link.
- **Recolour furniture.** "Turn the sofa terracotta". Say "restore the sofa's colour" to go back.
- **Walls and floor.** "Paint the walls sage green", "make the floor herringbone", "brick walls", "panelling". Floors: planks, herringbone, tiles, checker, concrete, carpet. Walls: stripes, brick, panelling, tiles.
- **Light.** "Switch to night lighting".
- **Several at once.** "Paint the walls navy and move the TV to the right wall" runs both.

Say "undo that" or press **Undo** to step back. You can still drag and rotate pieces by hand, and there is a text box if you would rather type.

## How it works

Your recording is turned into 16 kHz audio in the browser and sent with a description of the room: every piece, its position and size. One Gemini call through LLM Gateway hears the request and returns a list of edits, and the studio applies them. Pieces never land on top of each other: a move that would overlap slides to the nearest clear floor.

Colours, finishes and added pieces are saved with the room and show on shared homes too.
