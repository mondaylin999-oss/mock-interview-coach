const banner = document.getElementById("banner");
let home = null;
let session = null;
let timerId = null;
let remainingSeconds = 0;

function stopTimer() {
  if (timerId) {
    clearInterval(timerId);
    timerId = null;
  }
}

function renderTimer() {
  const minutes = Math.floor(Math.max(remainingSeconds, 0) / 60);
  const seconds = String(Math.max(remainingSeconds, 0) % 60).padStart(2, "0");
  document.getElementById("timer").textContent =
    remainingSeconds > 0
      ? `Time left: ${minutes}:${seconds}`
      : "Time is up. You can still finish and review your answers.";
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
  document.getElementById("home-view").hidden = view !== "home";
  document.getElementById("session-view").hidden = view !== "session";
  document.getElementById("result-view").hidden = view !== "result";
}

function renderHome() {
  document.getElementById("track-list").innerHTML = home.tracks
    .map(
      (track) => `
        <article class="track">
          <h3>${track.name}</h3>
          <p class="meta">${track.blurb}</p>
          <p class="meta">${track.questionCount} questions · ${track.minutes} min</p>
          <button type="button" data-track="${track.id}">Start mock interview</button>
        </article>
      `
    )
    .join("");
  document.getElementById("history-list").innerHTML = home.history
    .map(
      (item) => `
        <article class="history-item">
          <strong>${item.trackName}</strong> · score ${item.score}
          <div class="meta">${item.summary}</div>
        </article>
      `
    )
    .join("");
}

function renderSession() {
  const question = session.questions[session.currentIndex];
  document.getElementById("session-title").textContent = session.trackName;
  document.getElementById("progress").textContent =
    `Question ${Math.min(session.currentIndex + 1, session.questions.length)} of ${session.questions.length}`;
  document.getElementById("feedback").hidden = true;
  document.getElementById("answer-text").value = "";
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
          <strong>${item.prompt}</strong>
          <p>${item.text}</p>
          <p class="meta">Score ${item.feedback.score}. ${item.feedback.notes.join(" ")}</p>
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
  const trackId = event.target.getAttribute("data-track");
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
    feedback.innerHTML = `<strong>Score ${result.feedback.score}</strong><p>${result.feedback.notes.join(" ")}</p>`;
    renderSession();
    feedback.hidden = false;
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
  } catch (error) {
    showBanner(error.message);
  }
});

document.getElementById("back-home").addEventListener("click", async () => {
  stopTimer();
  await loadHome();
});

document.getElementById("reset-btn").addEventListener("click", async () => {
  home = await post("/api/reset");
  renderHome();
  showBanner("Demo data restored from the seed file.");
});

loadHome().catch((error) => showBanner(error.message));
