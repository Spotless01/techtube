# MyTechVid — search and layout update

Apply this patch to the installed MyTechVid redesign from the previous ZIP.
Extract it into a temporary directory, then copy the seven updated root files
into your existing techtube project, replacing the same filenames. You may
also merge the tests folder if you want to run the regression tests. No
backend, environment variables, database, admin files or media are changed.
Keep your .env, .git, uploads and all other original files.

## Changes
- Multi-keyword search: case, punctuation, accents and word order do not need
  to match exactly. Common words can be omitted. Results must contain all
  meaningful keywords in the title, category or description. Title matches
  are ranked first in Most relevant. Other sort choices still work.
- Search suggestions are ranked on both homepage and watch page.
- Recommendations use a sticky, independently scrollable list on wide desktop
  screens. Narrow/short viewports keep a normal page scroll.
- Compact featured slideshow and discovery spacing, including mobile.
- Mobile drawer locks background scrolling and resets when resized to desktop.
- "1 view" instead of "1 views" in cards and the watch page.

## Quick checks
1. Open index.html using Live Server and search for how to train a robot.
   "How to Train a Humanoid Robot" should appear (assuming still in catalog).
2. Search from a watch page: suggestions should populate as you type; submit
   to explore the full set of results. Clear search to restore the catalog.
3. At desktop width greater than 1200 px, open a video and scroll over the
   Watch next list. The player/details must not move solely because the list
   scrolls. Scroll over the main content to access the discussion.
4. Use the browser's responsive mode at 320, 390, 768 and desktop widths,
   verify homepage controls, sidebar, player and admin dashboard.
5. Refresh with Ctrl+F5 if the browser serves stale files.

Optional tests from the project root (Node.js 18+):
    node --test tests/smoke.test.cjs

All eight regression tests and JS syntax checks passed in preparation,
including a simulated search URL from the watch page. HTML/JS references
were also checked. The workspace did not have a working browser executable,
so rendered layout and live API behavior still require local verification.
Do not deploy until the quick checks pass.
