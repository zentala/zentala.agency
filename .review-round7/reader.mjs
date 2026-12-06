// .review-round7/pack/package/src/server/answers.ts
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

// .review-round7/pack/package/src/server/decide-file.ts
import { existsSync as existsSync2, readFileSync as readFileSync2, statSync } from "node:fs";
import { join as join2 } from "node:path";

// .review-round7/pack/package/src/core/decide.ts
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

// .review-round7/pack/package/src/server/decide-file.ts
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

// .review-round7/pack/package/src/server/reader.ts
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
export {
  createDecisionReader,
  resolveDecisionReader
};
