# Mock Interview Coach

Local prototype for Bengaluru Hacks 2027: **Mock Interview Coach**. A student picks a track, answers seeded interview questions, and gets local rubric feedback on length, keywords, and answer order. Demo data is stored in this repo. No paid API key is required.

This folder is the project root inside `08-bengaluru-hacks-mock-interview-coach.zip`.

Scoring runs on this machine with a simple rubric. It is practice feedback, not a hiring decision.

## What you can try

1. Open the coach and start the **Software intern** track.
2. Use **Fill sample answer** on the first question, then save it.
3. Answer the remaining questions, or finish after at least one answer.
4. Review the session score and notes.
5. Use **Reset demo data** to restore the seeded tracks and history.

## Run locally

Requirements: Node.js 18 or newer, npm.

```bash
cd bengaluru-hacks-mock-interview-coach
npm install
npm start
```

Then open [http://localhost:3008](http://localhost:3008).

The server listens on port **3008**. To use another port:

```bash
PORT=3456 npm start
```

No build step is required. The first start writes `data/store.json` from `data/seed.json`.

## Seeded demo data

`data/seed.json` includes three tracks (software intern, data analyst intern, product intern), sample answers, and one past session.

## Project layout

```text
bengaluru-hacks-mock-interview-coach/
  README.md
  package.json
  server.js
  data/seed.json
  public/index.html
  public/styles.css
  public/app.js
```

## GitHub Pages demo

The docs/ folder is a static copy of this app for GitHub Pages. It runs entirely in the browser. There is no Node or Python server on Pages.

The original server behavior is included in docs/static-api.js, with the seeded demo data. Requests the app would send to /api are handled in the page. Changes that the original app saved on the server are stored in this browser's localStorage, so they stay after a reload on the same browser and are not shared with anyone else. Asset paths are relative, so the demo works from https://mondaylin999-oss.github.io/mock-interview-coach/docs/.

To publish it, set GitHub Pages to deploy from the main branch and the /docs folder. To try it locally, serve this repository folder with any static file server and open /docs/. Opening docs/index.html directly from disk may not load the scripts.

The source app at the repository root is unchanged and still runs with its own local server, as described above.
