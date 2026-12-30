# ClearPath

A post-vasectomy tracker that keeps records on the device. No build step, no server, no dependencies.

- `/` – personal edition (optional partner cards)
- `/clinic/` – clinic edition for providers to share with patients: no cards, jokes or badges

## Develop
    python3 -m http.server      # then open http://localhost:8000
    npm test                    # logic, data and offline-list tests

## Release
Bump the number in `js/version.js` and `sw.js` (and the cache name in `clinic/sw.js`), then merge to `main`. GitHub Pages publishes it.

## Layout
`js/logic.js` pure logic (tested) · `js/store.js` persistence · `js/*.js` one file per screen · `js/cards-data.js` card copy

ClearPath is a record keeper, not medical advice.
