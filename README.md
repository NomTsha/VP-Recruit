# Valterra hiring platform (dashboard)

Static **recruitment experience dashboard** and **survey management** UI: HTML, CSS, and client-side JavaScript (including Chart.js via existing scripts). Demo data lives in `js/data.js`; surveys and responses use `localStorage` in the browser.

## Run locally

From this folder, serve the site over HTTP (needed for some browser behaviors):

```bash
npx --yes serve .
```

Then open the URL shown (often `http://localhost:3000`).  
Alternatively: **Python** `python -m http.server 8080` and open `http://localhost:8080`.

## GitHub

1. Create a new empty repository on GitHub (no README/license if you already have files here).
2. In this directory:

```bash
git init
git add .
git commit -m "Initial commit: Valterra hiring dashboard"
git branch -M main
git remote add origin https://github.com/YOUR_USER/YOUR_REPO.git
git push -u origin main
```

Replace `YOUR_USER` / `YOUR_REPO` with your details.

## Deploy on Vercel

1. Sign in at [vercel.com](https://vercel.com) and **Add New… → Project**.
2. **Import** your GitHub repository.
3. Vercel should detect a **static** site (no framework). Use:
   - **Framework Preset:** Other  
   - **Root Directory:** `.` (repository root)  
   - **Build Command:** leave empty  
   - **Output Directory:** leave empty  
4. Deploy. The production URL will serve `index.html` at `/` and other pages (e.g. `hiring.html`, `survey-respond.html`) at their paths.

Project config in `vercel.json` adds basic security headers only; there is no build step.

## Pages

| File | Purpose |
|------|---------|
| `index.html` | Overview |
| `recruitment.html` / `onboarding.html` | Milestone views |
| `candidates.html` | Candidates |
| `hiring.html` | Survey management |
| `survey-respond.html` | Respondent form (token/query params) |

## Notes

- **Data:** Replace illustrative content in `js/data.js` or wire an API when ready.
- **Surveys:** Invite links should use your deployed origin (e.g. `https://your-app.vercel.app/survey-respond.html?...`) so recipients open the live form.
