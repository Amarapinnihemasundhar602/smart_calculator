# SmartCalc

A professional web-based calculator built with HTML5, CSS3, and vanilla JavaScript.

## Features

- Responsive design (mobile, tablet, desktop)
- Basic arithmetic: +, −, ×, ÷, power (xʸ)
- Percentage (context-aware), square root, ± sign
- Decimal and negative number support
- Calculation history (persisted in localStorage, click to reuse)
- Dark / light themes with animated gradient background
- Rotating fun facts
- Keyboard support and accessible controls
- Error handling (e.g., division by zero)
- Unit tests via Node's built-in runner (zero dependencies)

## Project structure

```
smartcalc/
├── index.html          # App shell — markup and script/module entry
├── css/
│   └── style.css       # All styling, themes, responsive rules
├── js/
│   ├── app.js          # Entry point — DOM wiring, events, UI updates
│   ├── calculator.js   # Pure calculator logic (unit-testable, no DOM)
│   ├── history.js      # History storage + rendering (localStorage)
│   └── theme.js        # Dark/light theme toggle + persistence
└── tests/
    └── calculator.test.js  # Unit tests (Node built-in test runner)
```

## Setup & usage

No build step or dependencies. Serve the folder with any static server
(e.g. `npx serve .` or `python -m http.server`) and open `index.html`.

## Testing

```bash
node --test tests/
```
