// Registers this website's operations with the agent runtime.
// agent-manifest.json loads this module through "actions.module". Only the names in
// "actions.agentTools" become model tools, called website_<name>.
// Each action wraps a method of the page object in tutor.js, which the page itself uses.
import { Tutor } from "./tutor.js";

const TEST = { type: "integer", minimum: 1, maximum: 5, description: "Mock test number, 1 to 5." };
const NUMBER = { type: "integer", minimum: 1, maximum: 100, description: "Question number in the test, 1 to 100, from website_list_questions or website_search_questions." };
const SECTION = { type: "string", enum: Tutor.page.sections(), description: "Section code: arith = Arithmetic, english = English, reason = Reasoning, assam = Assam, gk = General Knowledge." };
const LANGUAGE = { type: "string", enum: ["en", "as"], description: "en = English (default), as = Assamese." };

class SiteActions {
  static registerActions(actions) {
    for (const definition of SiteActions.definitions()) actions.register(definition);
  }

  static definitions() {
    return [
      {
        name: "get_site_facts",
        description: "Read the facts about this site: number of free mock tests, sections, marks, timer, languages, page links, the notice that the site is not official, and what the site cannot do. Call it before you answer a question about the site, the tests or the exam.",
        effect: "read",
        inputSchema: { type: "object", properties: {}, additionalProperties: false },
        execute: () => Tutor.page.getFacts(),
      },
      {
        name: "list_questions",
        description: "Read practice questions of one mock test, WITHOUT the answers. Maximum 10 for each call. Use section for one subject. Call it when the visitor wants practice questions. Do not solve the questions yourself: use website_check_answer.",
        effect: "read",
        inputSchema: { type: "object", additionalProperties: false, required: ["test"],
          properties: { test: TEST, section: SECTION, language: LANGUAGE,
            offset: { type: "integer", minimum: 0, maximum: 99, description: "How many matching questions to skip. Default 0." },
            limit: { type: "integer", minimum: 1, maximum: 10, description: "How many questions. Default 5." } } },
        execute: (args) => Tutor.page.listQuestions(args),
      },
      {
        name: "search_questions",
        description: "Find practice questions that contain a word or phrase (English text) in all 5 mock tests. Returns a maximum of 10 questions WITHOUT the answers, and the total number found.",
        effect: "read",
        inputSchema: { type: "object", additionalProperties: false, required: ["text"],
          properties: { text: { type: "string", minLength: 2, maxLength: 60, description: "Word or phrase to find." }, section: SECTION } },
        execute: (args) => Tutor.page.searchQuestions(args),
      },
      {
        name: "check_answer",
        description: "Check the visitor's answer to one question. Call it only with the choice that the visitor gave. Returns if it is correct, the correct option, the site's explanation when there is one, and the practice score. The first answer for a question is counted in the visible practice score on the page; the visitor can reset the score.",
        effect: "write",
        inputSchema: { type: "object", additionalProperties: false, required: ["test", "number", "choice"],
          properties: { test: TEST, number: NUMBER, language: LANGUAGE,
            choice: { type: "string", enum: ["A", "B", "C", "D"], description: "The option letter that the visitor selected." } } },
        execute: (args) => Tutor.page.checkAnswer(args),
      },
      {
        name: "get_practice_score",
        description: "Read the practice score of this page visit: answered, correct, and the numbers for each section. Call it when the visitor asks about the score or the weak sections.",
        effect: "read",
        inputSchema: { type: "object", properties: {}, additionalProperties: false },
        execute: () => Tutor.page.getScore(),
      },
      {
        name: "reset_practice_score",
        description: "Set the practice score of this page visit to zero. Call it only when the visitor asks to start again. The visitor can also press Reset on the page.",
        effect: "write",
        inputSchema: { type: "object", properties: {}, additionalProperties: false },
        execute: () => Tutor.page.resetScore(),
      },
    ];
  }
}

export const registerActions = SiteActions.registerActions;
export { SiteActions };
