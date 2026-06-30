# Interface Behavior

## Next 7 Days Grid

The vault remains the source of task data; the grid only determines how the seven visible dates are arranged.

- Overdue, when present, occupies a dedicated full-height column.
- Today occupies a dedicated full-height column.
- Upcoming dates stay in chronological order and use at most three day boxes per column.
- The layout places at least two upcoming day boxes in a column whenever their estimated content heights, including the gap between them, fit in the available vertical space.
- A day box may occupy a column alone when its content leaves insufficient vertical space for the next day box.
- The layout avoids an unnecessary one-box remainder when the remaining dates can be arranged as two boxes per column.
- After boxes are assigned, unused vertical space in a column is distributed equally among that column's day boxes.
- Additional columns extend horizontally and are reached through the grid's horizontal scrolling.

## Inline Task Creation

- New tasks default to medium priority. The priority icon cycles through medium, high, and low.
- Typing `#` at the end of the title opens configured tag suggestions. Further text filters the suggestions.
- Selecting a suggestion autocompletes the configured tag. A configured tag may also be typed completely by hand.
- On submission, a recognized trailing tag token is removed from the task title and stored in the task's `tag` field.
- An unrecognized hash token remains part of the title.
