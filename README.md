# Inventarium v4 — Bold Utility

A redesigned edition of the supplied Inventarium app. The visual architecture is rebuilt around a light workspace, editorial typography, a warm neutral canvas, charcoal actions and a restrained lime accent.

## Project structure

```text
Inventarium-v4/
├── index.html
├── assets/
│   ├── css/
│   │   ├── legacy.css          # Existing component styles retained for compatibility
│   │   └── design-system.css   # New theme, shell, responsive and component overrides
│   └── js/
│       └── app.js              # Existing Firebase/auth/data and feature controller
└── docs/
    └── ARCHITECTURE.md
```

## Run locally

Serve this folder with a static server (for example `python3 -m http.server 8000`) and open `http://localhost:8000`.

## Important implementation notes

- Firebase project configuration and Firestore collection names are retained from the supplied source.
- Existing inline event handlers are retained, so the application controller remains a classic script rather than an ES module.
- The existing feature logic is preserved in `assets/js/app.js`; this release reorganizes the asset boundary and visual system without attempting a risky wholesale rewrite of Firestore operations.
- Do not publish Firebase configuration changes or alter Firestore security rules as part of a visual deployment.

## v5 — Orange Workspace
Run `python3 -m http.server 8000` in this directory. The horizontal navigation and Bento dashboard replace the old sidebar. `assets/js/workspace-view.js` renders collections and checklist progress; the existing Firebase controller remains in `app.js`. Preview screenshot uses sample data and mocked Firebase, not live account data. Back up your previous folder before switching. Live authentication and writes require local testing.
