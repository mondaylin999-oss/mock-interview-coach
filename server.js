const express = require("express");
const fs = require("fs");
const path = require("path");

const PORT = Number(process.env.PORT) || 3008;
const DATA_DIR = path.join(__dirname, "data");
const SEED_PATH = path.join(DATA_DIR, "seed.json");
const STORE_PATH = path.join(DATA_DIR, "store.json");

function loadStore() {
  if (!fs.existsSync(STORE_PATH)) {
    const seed = JSON.parse(fs.readFileSync(SEED_PATH, "utf8"));
    const store = { tracks: seed.tracks, sampleAnswers: seed.sampleAnswers, history: seed.history, sessions: [] };
    fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2));
    return store;
  }
  return JSON.parse(fs.readFileSync(STORE_PATH, "utf8"));
}

function saveStore(store) {
  fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2));
}

function scoreAnswer(question, text) {
  const answer = String(text || "").trim();
  const words = answer.split(/\s+/).filter(Boolean);
  const lower = answer.toLowerCase();
  const hits = question.keywords.filter((keyword) => lower.includes(keyword));
  const lengthScore = Math.min(40, words.length * 2);
  const keywordScore = Math.round((hits.length / question.keywords.length) * 40);
  const structureScore =
    (/\b(first|then|because|after|finally)\b/i.test(answer) ? 10 : 0) +
    (words.length >= 35 ? 10 : words.length >= 20 ? 5 : 0);
  const score = Math.max(0, Math.min(100, lengthScore + keywordScore + structureScore));
  const notes = [];
  if (words.length < 20) notes.push("Add a fuller example. Aim for at least a short paragraph.");
  if (hits.length < 3) notes.push(`Cover more of the expected points: ${question.keywords.join(", ")}.`);
  if (!/\b(first|then|because|after|finally)\b/i.test(answer)) {
    notes.push("Use a clear order: first the situation, then the action, then the result.");
  }
  if (!notes.length) notes.push("Solid answer. Keep the example specific and close with the result.");
  return {
    score,
    wordCount: words.length,
    keywordsHit: hits,
    notes,
    tip: question.tip,
  };
}

function publicSession(session) {
  return {
    id: session.id,
    trackId: session.trackId,
    trackName: session.trackName,
    minutes: session.minutes,
    startedAt: session.startedAt,
    finishedAt: session.finishedAt,
    currentIndex: session.currentIndex,
    questions: session.questions.map((question) => ({
      id: question.id,
      prompt: question.prompt,
      tip: question.tip,
    })),
    answers: session.answers,
    score: session.score,
    summary: session.summary,
  };
}

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, app: "Mock Interview Coach", port: PORT });
});

app.get("/api/home", (_req, res) => {
  const store = loadStore();
  res.json({
    tracks: store.tracks.map((track) => ({
      id: track.id,
      name: track.name,
      blurb: track.blurb,
      minutes: track.minutes,
      questionCount: track.questions.length,
    })),
    history: store.history,
    sampleAnswers: store.sampleAnswers,
  });
});

app.post("/api/sessions", (req, res) => {
  const store = loadStore();
  const track = store.tracks.find((item) => item.id === req.body?.trackId);
  if (!track) {
    return res.status(400).json({ error: "Choose an interview track." });
  }
  const session = {
    id: `sess-${Date.now()}`,
    trackId: track.id,
    trackName: track.name,
    minutes: track.minutes,
    startedAt: new Date().toISOString().slice(0, 19),
    finishedAt: null,
    currentIndex: 0,
    questions: track.questions,
    answers: [],
    score: null,
    summary: null,
  };
  store.sessions.push(session);
  saveStore(store);
  res.status(201).json(publicSession(session));
});

app.get("/api/sessions/:id", (req, res) => {
  const store = loadStore();
  const session = store.sessions.find((item) => item.id === req.params.id);
  if (!session) return res.status(404).json({ error: "Session not found." });
  res.json(publicSession(session));
});

app.post("/api/sessions/:id/answer", (req, res) => {
  const store = loadStore();
  const session = store.sessions.find((item) => item.id === req.params.id);
  if (!session) return res.status(404).json({ error: "Session not found." });
  if (session.finishedAt) return res.status(409).json({ error: "This session is already finished." });
  const question = session.questions[session.currentIndex];
  if (!question) return res.status(409).json({ error: "No question left in this session." });
  const text = String(req.body?.text || "").trim();
  if (!text) return res.status(400).json({ error: "Write an answer before continuing." });
  const feedback = scoreAnswer(question, text);
  session.answers.push({
    questionId: question.id,
    prompt: question.prompt,
    text,
    feedback,
  });
  session.currentIndex += 1;
  saveStore(store);
  res.json({ feedback, session: publicSession(session) });
});

app.post("/api/sessions/:id/finish", (req, res) => {
  const store = loadStore();
  const session = store.sessions.find((item) => item.id === req.params.id);
  if (!session) return res.status(404).json({ error: "Session not found." });
  if (!session.answers.length) {
    return res.status(400).json({ error: "Answer at least one question before finishing." });
  }
  const average = Math.round(
    session.answers.reduce((sum, item) => sum + item.feedback.score, 0) / session.answers.length
  );
  session.score = average;
  session.finishedAt = new Date().toISOString().slice(0, 19);
  session.summary =
    average >= 75
      ? "Strong practice round. Keep the examples specific."
      : average >= 50
        ? "Good start. Add clearer order and more concrete detail."
        : "Needs another pass. Use a short story with a result.";
  store.history.unshift({
    id: session.id,
    trackId: session.trackId,
    trackName: session.trackName,
    startedAt: session.startedAt,
    finishedAt: session.finishedAt,
    score: session.score,
    summary: session.summary,
  });
  saveStore(store);
  res.json(publicSession(session));
});

app.post("/api/reset", (_req, res) => {
  if (fs.existsSync(STORE_PATH)) fs.unlinkSync(STORE_PATH);
  const store = loadStore();
  res.json({
    tracks: store.tracks.map((track) => ({
      id: track.id,
      name: track.name,
      blurb: track.blurb,
      minutes: track.minutes,
      questionCount: track.questions.length,
    })),
    history: store.history,
  });
});

app.listen(PORT, "0.0.0.0", () => {
  loadStore();
  console.log(`Mock Interview Coach running at http://localhost:${PORT}`);
});
