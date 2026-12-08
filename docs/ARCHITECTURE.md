# Architecture

## Runtime layers

1. **Document shell (`index.html`)** — workspace picker, persistent navigation, top action bar, page regions, dialogs and drawers. Stable element IDs remain the contract used by the controller.
2. **Presentation (`assets/css/`)** — `legacy.css` supplies existing component geometry and feature-specific styles; `design-system.css` supplies the new token layer and responsive visual shell. Keeping the layers separate makes the new identity reversible and easier to iterate.
3. **Application controller (`assets/js/app.js`)** — classic-script controller for compatibility with inline HTML handlers. Owns workspace state, routing, Firebase Auth, Firestore listeners/writes, rendering and feature actions.
4. **Backend services** — Firebase Authentication and Cloud Firestore remain the remote identity and data services.

## Data flow

Firebase Auth state → user/profile bootstrap → Firestore real-time listeners → in-memory feature state → page renderers → user actions → Firestore writes → listener updates.

## Feature boundaries

- Workspace modes and categories
- Authentication and role access
- Dashboard and activity
- Inventory and categories
- Checklists
- Event supply packs
- Team chat and directory
- Rosters and schedules

## Next safe refactor

The controller is intentionally kept as a classic script in this delivery because HTML uses inline handlers. A later code-level modularization should move one feature at a time into modules, replacing inline handlers with delegated event listeners and exposing a small application bootstrap. Firebase reads/writes should then be isolated behind repositories, with role enforcement duplicated in Firestore Security Rules (client-side checks alone are not security).
