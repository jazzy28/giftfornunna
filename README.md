# The Kiss, in Code

Gustav Klimt's *The Kiss* (Der Kuss, 1907-1908) recreated entirely from text characters using the Canvas 2D API and plain JavaScript.

**Live:** [jazzy28.github.io/giftfornunna](https://jazzy28.github.io/giftfornunna/)

## How it works

Every visual element - the golden mandorla, his robe of rectangles, her dress of colorful circles, the faces, hair, and flower meadow - is drawn as Unicode glyphs via `fillText` on a `<canvas>`. No images, no libraries, no frameworks.

The painting builds up in seven progressive steps, and a live code panel types out the actual JavaScript source of each step function as it runs. Music plays via the YouTube IFrame API.

## Features

- Self-contained single HTML file, zero dependencies
- 7-step progressive animation with real-time code display
- Light and dark mode (toggle saved in localStorage)
- Responsive layout for phones, tablets, and desktops
- YouTube music integration with play/pause and restart controls

## Credits

- After *The Kiss (Der Kuss)* by Gustav Klimt, 1907-1908. Oil and gold leaf on canvas, Belvedere, Vienna.
- Music: Please, Please, Please, Let Me Get What I Want by The Dream Academy.
- Recreated in code by Jasmine Awatramani and Grok.
