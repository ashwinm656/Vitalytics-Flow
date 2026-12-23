# Vitalytics Flow on GitHub Pages

This update is for ashwinm656/Vitalytics-Flow, based on commit de2d4b8. Render still serves the API and the original web app. The docs folder contains a separate prebuilt frontend. Its public example is generated exclusively from the bundled data.

## Install

1. In VS Code open the Git repository folder containing run.py, Dockerfile and web. Run `git status`. Save any other work in a separate commit first. Run `git pull --ff-only origin main`.
2. Extract this ZIP into that folder. Merge directories and replace run.py and web/app.js. If you've edited those files since de2d4b8, review the diff before committing. The ZIP contains no .env or credentials.
3. In the VS Code terminal run the following commands.

```powershell
git add -- docs run.py web/app.js scripts/build_pages.py tests/test_pages.py PAGES-SETUP.md
git diff --cached --stat
git commit -m "Serve Vitalytics Flow from GitHub Pages with isolated Render sessions"
git push origin main
```

4. Keep PUBLIC_DEMO=true on Render. Check Deploys for this commit. If needed, select Manual Deploy and Deploy latest commit. Keep the Render subdomain enabled. API credentials stay on Render.
5. Open https://github.com/ashwinm656/Vitalytics-Flow/settings/pages and select Deploy from a branch, main, /docs, then Save. Publish only the docs directory. Wait for the Pages workflow to finish.
6. Open https://ashwinm656.github.io/Vitalytics-Flow/ and wait for the connection notice to disappear. Try Data & reports with the fictional visits template. In a private window, check that the original data still appears. Click Restore public data in the first tab. Once verified, use the new URL on LinkedIn and GitHub.

## What happens on a visit

The homepage, charts and 3D example can load from Pages while a single health request starts the Render service. This does not keep Render running between visits. After connection the site uses the live API. If it cannot connect, use Retry connection or Open on Render. Keep this demo limited to public or fictional data. Shared API quotas still apply.

Pages uses browser session storage for a temporary workspace identifier. Independent browser sessions are separate. Opening the Render URL directly uses a separate cookie-based workspace. A restart, idle session expiration or service sleep can remove imported data. Download reports before leaving.

## Maintenance

The compiled Pages frontend is included. No build command is needed for this deployment. To rebuild after changing frontend code, run npm ci and then python scripts/build_pages.py from the repository root in the project's Python environment with requirements installed. Commit docs again. For the original Render UI, npm run build still updates public/app.js. Changing the GitHub account or Render hostname requires updating the allowed Pages origin in run.py and the URLs in the frontend and build script.
