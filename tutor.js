// AxomMock practice tutor: the page object of assistant.html.
// The page's own buttons and the assistant's actions call the same methods (site-actions.js).
// All facts come from the published mock files (mock1.js ... mock5.js). Nothing is sent to a server.
const TESTS = 5, PER_TEST = 100, MAX_LIMIT = 10;
const SECTIONS = { arith: "Arithmetic", english: "English", reason: "Reasoning", assam: "Assam", gk: "General Knowledge" };
const BASE = new URL("./", import.meta.url);

class TutorPage {
  constructor() {
    this.cache = new Map();
    this.attempts = new Map(); // "test:number" -> {section, correct}; the first answer counts
    this.listeners = [];
  }

  sections() { return Object.keys(SECTIONS); }

  async loadTest(n) {
    if (!this.cache.has(n)) {
      const load = (async () => {
        const response = await fetch(new URL(`mock${n}.js`, BASE));
        if (!response.ok) throw new Error(`Mock test ${n} did not load (HTTP ${response.status}).`);
        const text = await response.text();
        const start = text.indexOf("{"), end = text.lastIndexOf("}");
        if (!text.startsWith("window.MOCK=") || end < start) throw new Error(`Mock test ${n} has an unknown format.`);
        const questions = JSON.parse(text.slice(start, end + 1)).questions;
        if (!Array.isArray(questions) || questions.length !== PER_TEST) throw new Error(`Mock test ${n} is not complete.`);
        return questions;
      })();
      this.cache.set(n, load);
      load.catch(() => this.cache.delete(n));
    }
    return this.cache.get(n);
  }

  // A question WITHOUT its answer.
  publicQuestion(q, test, index, language) {
    return { test, number: index + 1, section: q.s, sectionName: SECTIONS[q.s], question: q.q[language],
      options: q.o.map((o, i) => `${"ABCD"[i]}. ${o[language]}`) };
  }

  getFacts() {
    return {
      ok: true, site: "AxomMock", official: false,
      notice: "This is not an official site. It has no connection with a government body. The questions are written for practice; they are not official papers.",
      freeMockTests: TESTS, questionsPerTest: PER_TEST, marksPerTest: 50, negativeMarking: false, practiceTimerMinutes: 90,
      sections: SECTIONS, languages: { en: "English", as: "Assamese" },
      pages: {
        "Full timed mock tests 1 to 5": new URL("index.html", BASE).href,
        "Exam pattern": new URL("exam-pattern.html", BASE).href,
        "Syllabus": new URL("syllabus.html", BASE).href,
        "Privacy and legal": new URL("legal.html", BASE).href,
      },
      cannotDo: [
        "It does not give official results, cut-off marks, admit cards or exam dates.",
        "It does not save a score after the page is closed.",
        "It makes no promise of marks, rank, selection or a job.",
        "It has no account, no login and no payment.",
      ],
    };
  }

  async listQuestions({ test, section, language = "en", offset = 0, limit = 5 }) {
    const questions = await this.loadTest(test);
    const all = [];
    questions.forEach((q, i) => { if (!section || q.s === section) all.push(this.publicQuestion(q, test, i, language)); });
    return { ok: true, total: all.length, offset, questions: all.slice(offset, offset + limit) };
  }

  async searchQuestions({ text, section }) {
    const needle = text.toLowerCase();
    const sets = await Promise.all([1, 2, 3, 4, 5].map((n) => this.loadTest(n)));
    const hits = []; let total = 0;
    sets.forEach((questions, t) => questions.forEach((q, i) => {
      if (section && q.s !== section) return;
      if (!q.q.en.toLowerCase().includes(needle)) return;
      total += 1;
      if (hits.length < MAX_LIMIT) hits.push(this.publicQuestion(q, t + 1, i, "en"));
    }));
    return { ok: true, total, questions: hits };
  }

  // Checks one answer and counts it in the practice score (the first answer for a question counts).
  async checkAnswer({ test, number, choice, language = "en" }) {
    const q = (await this.loadTest(test))[number - 1];
    const correct = "ABCD".indexOf(choice) === q.a;
    const key = `${test}:${number}`;
    const counted = !this.attempts.has(key);
    if (counted) { this.attempts.set(key, { section: q.s, correct }); this.changed(); }
    return { ok: true, test, number, section: q.s, correct, correctOption: `${"ABCD"[q.a]}. ${q.o[q.a][language]}`,
      explanation: q.e ? q.e : null, countedInScore: counted, score: this.getScore() };
  }

  getScore() {
    const bySection = {};
    let answered = 0, correct = 0;
    for (const a of this.attempts.values()) {
      const row = bySection[a.section] || (bySection[a.section] = { name: SECTIONS[a.section], answered: 0, correct: 0 });
      row.answered += 1; answered += 1;
      if (a.correct) { row.correct += 1; correct += 1; }
    }
    return { ok: true, answered, correct, bySection, note: "The score is in this page only. It is lost when the page is closed." };
  }

  resetScore() {
    this.attempts.clear(); this.changed();
    return this.getScore();
  }

  onChange(listener) { this.listeners.push(listener); }
  changed() { for (const listener of this.listeners) listener(this.getScore()); }
}

export class Tutor {
  static page = new TutorPage();
  static SECTIONS = SECTIONS;

  // The visible score panel. The Reset button calls the same method as the assistant's action.
  static mountScore(root) {
    if (!root) return;
    const render = (score) => {
      const rows = Object.values(score.bySection).map((r) => `<tr><td>${r.name}</td><td>${r.correct} / ${r.answered}</td></tr>`).join("");
      root.querySelector("[data-score]").textContent = `${score.correct} correct of ${score.answered} answered`;
      root.querySelector("[data-rows]").innerHTML = rows;
      root.querySelector("table").hidden = score.answered === 0;
    };
    root.querySelector("[data-reset]").addEventListener("click", () => Tutor.page.resetScore());
    Tutor.page.onChange(render);
    render(Tutor.page.getScore());
  }
}

if (typeof document !== "undefined") {
  Tutor.mountScore(document.querySelector("#practice-score"));
}
