// src/core/answers.ts
var MAX_NOTE_LENGTH = 2e3;
var isRecord = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
function validateAnswers(body, items) {
  if (!isRecord(body) || !Array.isArray(body.answers)) {
    return { ok: false, error: "body must be { answers: [...] }" };
  }
  const byId = new Map(items.map((item) => [item.id, item]));
  const answers = [];
  for (const entry of body.answers) {
    const choice = isRecord(entry) ? entry.choice ?? null : null;
    if (!isRecord(entry) || typeof entry.id !== "string" || choice !== null && typeof choice !== "string") {
      return { ok: false, error: "each answer needs a string id and a string or null choice" };
    }
    const item = byId.get(entry.id);
    if (!item) return { ok: false, error: `unknown id ${entry.id}` };
    if (choice !== null && item.kind === "question") {
      return { ok: false, error: `${entry.id} is a question without options` };
    }
    if (choice !== null && !item.options.some((option) => option.letter === choice)) {
      return { ok: false, error: `${entry.id} has no option ${choice}` };
    }
    const note = entry.note === void 0 ? "" : entry.note;
    if (typeof note !== "string" || note.length > MAX_NOTE_LENGTH) {
      return {
        ok: false,
        error: `note of ${entry.id} is not a string of at most ${MAX_NOTE_LENGTH} characters`
      };
    }
    if (choice === null && note.trim() === "") {
      return { ok: false, error: `${entry.id} has neither a choice nor a note` };
    }
    answers.push({ id: entry.id, choice, note });
  }
  return { ok: true, answers };
}

// src/server/answers.ts
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
var ANSWERS_DIR = "answers";
var pad = (value) => String(value).padStart(2, "0");
var localDate = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
function appendAnswers(planDir, answers, now = /* @__PURE__ */ new Date()) {
  if (answers.length === 0) return 0;
  const dir = join(planDir, ANSWERS_DIR);
  mkdirSync(dir, { recursive: true });
  const at = now.toISOString();
  const lines = answers.map((answer) => JSON.stringify({ at, ...answer }) + "\n").join("");
  appendFileSync(join(dir, `${localDate(now)}.jsonl`), lines, "utf8");
  return answers.length;
}
function parseLine(line) {
  try {
    const answer = JSON.parse(line);
    return typeof answer.id === "string" && typeof answer.at === "string" ? answer : null;
  } catch {
    return null;
  }
}
function readAnswers(planDir) {
  const dir = join(planDir, ANSWERS_DIR);
  if (!existsSync(dir)) return [];
  const latest = /* @__PURE__ */ new Map();
  for (const file of readdirSync(dir).filter((name) => name.endsWith(".jsonl")).sort()) {
    for (const line of readFileSync(join(dir, file), "utf8").split(/\r?\n/)) {
      const answer = line.trim() ? parseLine(line) : null;
      const previous = answer ? latest.get(answer.id) : void 0;
      if (answer && (!previous || previous.at <= answer.at)) latest.set(answer.id, answer);
    }
  }
  return [...latest.values()];
}

// src/server/decide-file.ts
import { existsSync as existsSync2, readFileSync as readFileSync2, statSync } from "node:fs";
import { join as join2 } from "node:path";

// src/core/decide.ts
var ITEM_LINE = /^- \[( |x|X)\] (.*)$/;
var DATE = /^\d{4}-\d{2}-\d{2}$/;
var CODE_AND_TITLE = /^([A-Za-z0-9][A-Za-z0-9-]*):\s*(.+)$/;
var KEY_VALUE = /^([A-Za-z]+):\s*(.*)$/;
var OPTION = /^([A-Z])(\s+\(recommended\))?\s+(\S.*)$/;
var PREVIEW_MARKER = /\s*\[podgląd:([^\]]*)\]\s*$/;
var DEFERRED_MARKER = /^\(później\)\s*/i;
var KNOWN_KEYS = ["options", "blocks", "from", "link"];
var SEGMENT_SEPARATOR = " \xB7 ";
var OPTION_SEPARATOR = " / ";
var CONSEQUENCE_SEPARATOR = " \u2192 ";
var QUESTION_SEPARATOR = " \u2014 ";
function splitOnce(value, separator) {
  const at = value.indexOf(separator);
  return at < 0 ? [value, void 0] : [value.slice(0, at), value.slice(at + separator.length)];
}
function parseOption(source) {
  const previewMatch = PREVIEW_MARKER.exec(source);
  const preview = previewMatch?.[1].trim();
  const match = OPTION.exec((previewMatch ? source.slice(0, previewMatch.index) : source).trim());
  if (!match) return null;
  const [text, consequence] = splitOnce(match[3], CONSEQUENCE_SEPARATOR);
  return {
    letter: match[1],
    recommended: Boolean(match[2]),
    text: text.trim(),
    ...consequence?.trim() ? { consequence: consequence.trim() } : {},
    ...preview ? { preview } : {}
  };
}
function parseOptions(value) {
  const options = value.split(OPTION_SEPARATOR).map(parseOption);
  return options.every((option) => option !== null) ? options : null;
}
function parseItem(body, done, group, line) {
  const [date, head, ...rest] = body.split(SEGMENT_SEPARATOR);
  if (!DATE.test(date)) return "the first segment is not a YYYY-MM-DD date";
  if (head === void 0) return 'no "CODE: title" segment';
  const deferred = DEFERRED_MARKER.test(head);
  const codeAndTitle = CODE_AND_TITLE.exec(head.replace(DEFERRED_MARKER, ""));
  if (!codeAndTitle) return 'the second segment does not start with "CODE:"';
  const [title, question] = splitOnce(codeAndTitle[2], QUESTION_SEPARATOR);
  const fields = {};
  for (const segment of rest) {
    const pair = KEY_VALUE.exec(segment);
    if (!pair) return `segment "${segment.slice(0, 40)}" is not "key: value"`;
    fields[pair[1].toLowerCase()] = pair[2].trim();
  }
  const kind = fields.options === void 0 ? "question" : "choice";
  const options = fields.options === void 0 ? [] : parseOptions(fields.options);
  if (!options || kind === "choice" && options.length === 0) return 'missing or unreadable "options:" (each option is "A text \u2192 consequence")';
  const { blocks, from, link } = fields;
  const extra = { ...fields };
  for (const known of KNOWN_KEYS) delete extra[known];
  return {
    id: codeAndTitle[1],
    date,
    title: title.trim(),
    ...question?.trim() ? { question: question.trim() } : {},
    kind,
    options,
    blocks,
    from,
    link,
    extra,
    group,
    deferred,
    done,
    line
  };
}
function parseDecide(text) {
  const result = { items: [], errors: [] };
  let group = "";
  text.split(/\r?\n/).forEach((raw, index) => {
    const line = index + 1;
    if (raw.startsWith("## ")) {
      group = raw.slice(3).trim();
      return;
    }
    const item = ITEM_LINE.exec(raw);
    if (!item) return;
    const parsed = parseItem(item[2], item[1] !== " ", group, line);
    if (typeof parsed === "string") result.errors.push({ raw, error: parsed, line });
    else result.items.push(parsed);
  });
  return result;
}

// src/server/decide-file.ts
var DECIDE_FILE = "DECIDE.md";
function readDecideFile(planDir) {
  const path = join2(planDir, DECIDE_FILE);
  if (!existsSync2(path)) return { path, missing: true, items: [], errors: [] };
  return {
    path,
    missing: false,
    modifiedAt: statSync(path).mtime.toISOString(),
    ...parseDecide(readFileSync2(path, "utf8"))
  };
}

// src/server/reader.ts
function resolveDecisionReader(source) {
  const resolved = typeof source === "function" ? source() : source;
  return typeof resolved === "string" ? createDecisionReader(resolved) : resolved;
}
function createDecisionReader(planDir) {
  return {
    planDir,
    readDecisions: () => readDecideFile(planDir),
    readAnswers: () => readAnswers(planDir),
    appendAnswers: (answers, now) => appendAnswers(planDir, answers, now)
  };
}

// src/astro/answers-handler.ts
var ANSWERS_ROUTE = "/__admin/answers";
var MAX_BODY_BYTES = 64 * 1024;
var header = (req, name) => {
  const value = req.headers[name];
  return Array.isArray(value) ? value.join(",") : value;
};
function send(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(body));
}
function readBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) chunks.length = 0;
      else chunks.push(chunk);
    });
    req.on(
      "end",
      () => resolve(size > MAX_BODY_BYTES ? null : Buffer.concat(chunks).toString("utf8"))
    );
  });
}
async function handleAnswersRequest(req, res, source) {
  if (req.method !== "POST") return send(res, 405, { ok: false, error: "POST only" });
  if (!header(req, "content-type")?.toLowerCase().startsWith("application/json")) {
    return send(res, 415, { ok: false, error: "Content-Type must be application/json" });
  }
  const text = await readBody(req);
  if (text === null) return send(res, 413, { ok: false, error: "body over 64 KB" });
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    return send(res, 400, { ok: false, error: "invalid JSON" });
  }
  const reader = resolveDecisionReader(source);
  const validation = validateAnswers(body, reader.readDecisions().items);
  if (!validation.ok) return send(res, 400, { ok: false, error: validation.error });
  const saved = reader.appendAnswers(validation.answers);
  if (saved === validation.answers.length) return send(res, 200, { ok: true, saved });
  const submittedIds = new Set(validation.answers.map(({ id }) => id));
  const persisted = reader.readAnswers().filter(({ id }) => submittedIds.has(id)).map(({ id, choice, note }) => ({ id, choice: typeof choice === "string" ? choice : null, note: typeof note === "string" ? note : "" }));
  send(res, 200, { ok: true, saved, persisted });
}

// src/astro/index.ts
function decideBoardIntegration(source) {
  return {
    name: "decide-board-answers",
    hooks: {
      "astro:server:setup": ({ server }) => {
        server.middlewares.use(ANSWERS_ROUTE, (req, res) => {
          void handleAnswersRequest(req, res, source);
        });
      }
    }
  };
}
export {
  decideBoardIntegration
};
