# Usable by everyone

The plan's rule: the site is built to the WCAG 2.2 AA standard, with full keyboard use, labelled fields and readable contrast. This file says what is held by a test, what is checked by hand in a browser, and what is still open.

## Held by tests (`src/app/accessible.test.ts`, part of `npm run check`)

- Each of the four steps has its own tab title with its place in the four, in the same words as the heading on the screen.
- What a screen reader hears when files have been read, including each file that needs a look.
- Each page names its language, has a title, lets a phone zoom, and shows where the keyboard is. Nothing takes the keyboard's outline away.
- The front page, the numbers page, the privacy test page and the three calculators have one main part, one main heading and no skipped heading level.
- On the three calculators, what is missing is said aloud and is still a list, and the result is announced when it appears (`src/calc/borrow.test.ts`, `src/calc/global.test.ts`). On the global cash flow calculator every box has a label and a hint, and the boxes are grouped under three named headings.
- Every dark text colour used on the site reads at 4.5 to 1 or better on every light background used, and white reads on the button green and the dark bar.

## Checked in a browser when a screen changes

Last done on 9 December 2026, at desktop size, at phone size and at 320 pixels wide, on the front page, the numbers page and all four steps with the sample files.

1. An automatic checker (axe-core, WCAG 2.0 to 2.2 A and AA rules and its best-practice rules): no finding on any page or step. It is run from outside the repository, so it is not a dependency.
2. The keyboard alone: every button, box and link is reached with Tab in reading order and shows a green outline. After each of these the keyboard's place is somewhere useful, never lost:
   - a step change (to the step's heading, and the tab title changes);
   - picking a number on Review (to the panel that shows where it came from; Tab goes to the amount box; Escape or "Back to the list" returns to the number);
   - opening and closing "Type the numbers yourself";
   - removing a file.
3. At 320 pixels wide nothing scrolls sideways, and every button and link that stands alone is at least 24 pixels high and wide.
4. No request goes to any outside address.

The two calculators were done on 16 December 2026, at desktop size, phone size and 320 pixels: the checker with the boxes empty, with the list of what is missing showing, and with a result; the keyboard walk; and Enter to work it out. The checker found one thing, on both: the list of what is missing was itself marked as the part to say aloud, which took away its meaning as a list. The list now sits inside that part. After the fix the checker finds nothing.

## Open

- Not yet tried with a real screen reader by a person who uses one. The checker and the keyboard walk do not replace that. It belongs with the five first-time users the plan asks for.
- The accessibility statement is a launch page. The lawyer reads it with the other legal pages.
- The package PDF is not tagged for screen readers. The Excel file holds the same figures and is readable.
