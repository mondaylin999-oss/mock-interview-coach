const banner = document.getElementById("banner");
let home = null;
let session = null;
let timerId = null;
let remainingSeconds = 0;

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function stopTimer() {
  if (timerId) {
    clearInterval(timerId);
    timerId = null;
  }
}

function renderTimer() {
  const timer = document.getElementById("timer");
  const minutes = Math.floor(Math.max(remainingSeconds, 0) / 60);
  const seconds = String(Math.max(remainingSeconds, 0) % 60).padStart(2, "0");
  timer.textContent =
    remainingSeconds > 0
      ? `Time left: ${minutes}:${seconds}`
      : "Time is up. You can still finish and review your answers.";
  timer.classList.toggle("is-up", remainingSeconds <= 0);
}

function startTimer(minutes) {
  stopTimer();
  remainingSeconds = minutes * 60;
  renderTimer();
  timerId = setInterval(() => {
    remainingSeconds -= 1;
    renderTimer();
    if (remainingSeconds <= 0) stopTimer();
  }, 1000);
}

function showBanner(message) {
  banner.hidden = !message;
  banner.textContent = message || "";
}

function show(view) {
  document.body.dataset.view = view;
  document.getElementById("home-view").hidden = view !== "home";
  document.getElementById("session-view").hidden = view !== "session";
  document.getElementById("result-view").hidden = view !== "result";
}

function renderProgressBar() {
  const bar = document.getElementById("progress-bar");
  if (!bar || !session) return;
  const total = session.questions.length || 1;
  const answered = session.answers.length;
  bar.style.width = `${Math.min(100, Math.round((answered / total) * 100))}%`;
}

function renderHome() {
  document.getElementById("track-list").innerHTML = home.tracks
    .map(
      (track, index) => `
        <article class="track" data-track-card="${escapeHtml(track.id)}">
          <div class="track-top">
            <span class="track-index">Track ${String(index + 1).padStart(2, "0")}</span>
            <span class="pill">${escapeHtml(track.minutes)} min</span>
          </div>
          <h3>${escapeHtml(track.name)}</h3>
          <p class="meta">${escapeHtml(track.blurb)}</p>
          <div class="track-meta">
            <span class="pill">${escapeHtml(track.questionCount)} questions</span>
            <span class="pill">${escapeHtml(track.minutes)} min session</span>
          </div>
          <button type="button" data-track="${escapeHtml(track.id)}">Start mock interview</button>
        </article>
      `
    )
    .join("");
  const history = home.history || [];
  document.getElementById("history-list").innerHTML = history.length
    ? history
        .map(
          (item) => `
        <article class="history-item">
          <div>
            <strong>${escapeHtml(item.trackName)}</strong>
            <div class="meta">${escapeHtml(item.summary)}</div>
          </div>
          <span class="score-badge">${escapeHtml(item.score)}</span>
        </article>
      `
        )
        .join("")
    : `<p class="empty-history">No finished sessions yet. Start a track to create the first practice round.</p>`;
}

function renderSession() {
  const question = session.questions[session.currentIndex];
  document.getElementById("session-title").textContent = session.trackName;
  document.getElementById("progress").textContent =
    `Question ${Math.min(session.currentIndex + 1, session.questions.length)} of ${session.questions.length}`;
  document.getElementById("feedback").hidden = true;
  document.getElementById("answer-text").value = "";
  renderProgressBar();
  if (!question) {
    document.getElementById("question-prompt").textContent = "All questions answered.";
    document.getElementById("question-tip").textContent = "Finish the session to see your score.";
    document.getElementById("answer-block").hidden = true;
    document.getElementById("finish-btn").hidden = false;
    return;
  }
  document.getElementById("answer-block").hidden = false;
  document.getElementById("question-prompt").textContent = question.prompt;
  document.getElementById("question-tip").textContent = question.tip;
  document.getElementById("finish-btn").hidden = session.answers.length === 0;
}

function renderResult() {
  document.getElementById("result-score").textContent = `Score ${session.score} / 100`;
  document.getElementById("result-summary").textContent = session.summary;
  document.getElementById("result-answers").innerHTML = session.answers
    .map(
      (item) => `
        <article class="answer-card">
          <strong>${escapeHtml(item.prompt)}</strong>
          <p>${escapeHtml(item.text)}</p>
          <p class="meta">Score ${escapeHtml(item.feedback.score)}. ${escapeHtml(item.feedback.notes.join(" "))}</p>
        </article>
      `
    )
    .join("");
}

async function loadHome() {
  const response = await fetch("/api/home");
  home = await response.json();
  renderHome();
  show("home");
}

async function post(url, body) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : "{}",
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Request failed");
  return data;
}

document.getElementById("track-list").addEventListener("click", async (event) => {
  const button = event.target.closest("[data-track]");
  const trackId = button && button.getAttribute("data-track");
  if (!trackId) return;
  try {
    session = await post("/api/sessions", { trackId });
    startTimer(session.minutes);
    renderSession();
    show("session");
    showBanner("");
  } catch (error) {
    showBanner(error.message);
  }
});

document.getElementById("sample-btn").addEventListener("click", () => {
  const question = session.questions[session.currentIndex];
  const sample = home.sampleAnswers[question.id];
  document.getElementById("answer-text").value =
    sample ||
    "First I would restate the problem, then give a concrete example from a project, because the interviewer needs a clear action and result.";
});

document.getElementById("submit-answer").addEventListener("click", async () => {
  try {
    const result = await post(`/api/sessions/${session.id}/answer`, {
      text: document.getElementById("answer-text").value,
    });
    session = result.session;
    const feedback = document.getElementById("feedback");
    feedback.hidden = false;
    feedback.innerHTML = `<strong>Score ${escapeHtml(result.feedback.score)}</strong><p>${escapeHtml(result.feedback.notes.join(" "))}</p>`;
    renderSession();
    feedback.hidden = false;
    showBanner("");
  } catch (error) {
    showBanner(error.message);
  }
});

document.getElementById("finish-btn").addEventListener("click", async () => {
  try {
    session = await post(`/api/sessions/${session.id}/finish`);
    stopTimer();
    renderResult();
    show("result");
    showBanner("");
  } catch (error) {
    showBanner(error.message);
  }
});

document.getElementById("back-home").addEventListener("click", async () => {
  stopTimer();
  await loadHome();
  showBanner("");
});

document.getElementById("reset-btn").addEventListener("click", async () => {
  await post("/api/reset");
  await loadHome();
  showBanner("Demo data restored from the seed file.");
});

loadHome().catch((error) => showBanner(error.message));
