# MyTechVid — responsive refresh

This is a replacement source package for your existing MyTechVid (formerly TechTube) project. It uses vanilla HTML, CSS and JavaScript. No build step or new npm dependency is required for the frontend.

## Install on your computer

1. Make a backup of your current project folder (especially your backend .env and any uploaded media).
2. Extract this ZIP into a separate temporary folder.
3. Copy the following files from the extracted folder to the root of your existing project, replacing the older versions:
   - index.html, style.css, app.js
   - watch.html, watch.css, watch.js
   - admin.html, admin.css, admin.js
   - shared.js (new, required on all three pages)
4. Copy backend/server.js over your existing backend/server.js if you want the small upload-directory creation fix. The API endpoints and MongoDB collection are unchanged. Keep your existing .env, uploads folder and environment variables. The package files are provided for reference; they match the uploaded source.
5. The tests folder and this README are optional but useful. Do not copy secrets into Git or delete your original media.
6. Open index.html with VS Code Live Server to preview. Open admin.html to sign in with your existing server-side credentials. Your frontend talks to https://techtube-backend.onrender.com by default. You do not need to start your local backend to use the hosted API.
7. Test before deploying: homepage, mobile menu, each category, search, watch page, likes, comments, admin login, title/thumbnail edits, publish, and delete an intentionally disposable video only.
8. To deploy after successful testing, run the following in the root of your existing Git repository:

    git status
    git add index.html style.css app.js watch.html watch.css watch.js admin.html admin.css admin.js shared.js
    git add backend/server.js
    git commit -m "Redesign MyTechVid responsive experience"
    git push origin main

If you chose not to copy backend/server.js, skip its git add line. If you also want to track the README and smoke tests, add those explicitly. Review git status first. Existing Netlify/Render auto-deployment settings determine whether the push deploys automatically. Verify the deployment dashboard after pushing.

## Design and behavior

- Desktop navigation moves to a sidebar; the mobile menu uses a drawer/overlay rather than pushing the page off screen. Search is visible on mobile and desktop.
- Homepage uses real catalog thumbnails and descriptions, a featured carousel, popular videos ranked by stored views, and a responsive library. It has sort controls and error/empty states.
- Homepage search filters the downloaded catalog and no longer replaces it with the differently formatted /search response. Clearing search restores the catalog.
- Categories: All; AI and Tech; Cybersecurity and Programming; Courses and Programmes; Others.
  Legacy AI, Technology and Startups map into AI and Tech; Programming and Cybersecurity map into Cybersecurity and Programming. Recognized course/training labels map to Courses and Programmes; unknown labels map to Others. This is a display mapping, not a bulk database update. Editing a legacy video in Studio saves the selected new category.
- Watch page supports YouTube watch, short-share, shorts, live and embed URL forms as well as native browser-playable video links. Recommended videos prefer the same category. The player retains its 16:9 aspect ratio with contain instead of cropping the picture.
- Admin Studio includes real API-backed login, dashboard stats, searchable and sortable video library, upload via file/link, thumbnail preview, featured option, edit and delete. Requests check HTTP status before reporting success.
- Admin credentials and tokens still use the existing server/login contract. No credentials or database data are included.
- Creator proposal form still uses your existing FormSubmit destination.

## Configuration and limitations

- API base URL: shared.js. For local backend testing, change it to http://localhost:5000 and run npm install / npm start in backend. Restore the hosted URL before deploying.
- For uploaded files, the backend's BASE_URL must be the publicly reachable HTTPS backend origin in production. Uploaded media still lives on your existing backend's filesystem. This redesign does not introduce durable media storage; if your hosting service does not provide persistent storage, uploads can disappear after restarts/redeployments. Existing URLs and MongoDB records are not migrated.
- YouTube views retain the existing page-open counting behavior. Native videos count on playback. Up Next countdown and hover previews apply to native video files/URLs, not YouTube embeds. Actual playback depends on each source, codec and embedding permissions.
- Existing view/like deduplication remains browser-session based, not a server-enforced unique-user analytics system.
- The redesign does not change admin authentication architecture, server-side moderation or rate limiting.
- User thumbnails and existing media were intentionally excluded from the source ZIP; the pages use the actual API thumbnail URLs and a fallback for missing images. The old profile photo is no longer needed for the creator action.
- This package has not been pushed to GitHub or deployed to Netlify/Render. The environment's browser was unavailable, so no successful rendered browser preview or live API write test was performed.

## Checks

Run from the root:

    node --test tests/smoke.test.cjs

The dependency-free smoke tests check legacy categories, YouTube URL parsing, API failures, and restoring the full catalog after filtering and searching. They passed during preparation. All JavaScript files also passed Node syntax checks, and HTML files were checked for unique IDs, linked assets and matching JS element references. Browser layout and live CRUD still need to be verified locally with your actual videos.
