import type { MeetingDigest, MeetingTask } from "./schema";

/**
 * A safety net against invented details: a name or a deadline the model
 * returned is kept only if its words occur in the transcript. Words are
 * compared by stem, because Russian names and days change endings
 * («Борис» → «Борису», «пятница» → «в пятницу»).
 *
 * It cannot tell that a real date belongs to another task; the prompt covers that.
 */

const WORD_RE = /[\p{L}\p{N}]+/gu;
const CYRILLIC_RE = /^[а-я]+$/;
const ENDINGS = [
  "ами", "ями", "ого", "его", "ому", "ему", "ыми", "ими",
  "ой", "ей", "ою", "ею", "ом", "ем", "ам", "ям", "ах", "ях", "ов", "ый", "ий", "ая", "яя", "ое", "ее", "ую", "юю", "ым", "им", "ых", "их",
  "а", "я", "ы", "и", "е", "у", "ю", "о", "ь", "й",
];

function words(text: string): string[] {
  return text.toLowerCase().replaceAll("ё", "е").match(WORD_RE) ?? [];
}

/** Numbers and non-Russian words stay whole, so «Ben» does not match «because». */
export function stemOf(word: string): string {
  if (!CYRILLIC_RE.test(word)) return word;
  const ending = ENDINGS.find((e) => word.endsWith(e) && word.length - e.length >= 2);
  const base = ending ? word.slice(0, -ending.length) : word;
  return base
    .replace(/(?<=..)[аеиоуыэюяьй]$/, "") // «Сергея» → «серге» → «серг»
    .replace(/(?<=.)[еоь](?=[бвгджзклмнпрстфхцчшщ]$)/, ""); // «Павел» and «Павла» → «павл»
}

/** Prepositions prove nothing on their own, but «в пн» has only short words. */
function meaningfulWords(phrase: string): string[] {
  const all = words(phrase);
  const meaningful = all.filter((word) => word.length >= 3 || /^\p{N}+$/u.test(word));
  return meaningful.length > 0 ? meaningful : all;
}

/** `every`: all words of the phrase must be there; `some`: one is enough. */
export function occursIn(transcript: string, phrase: string, mode: "every" | "some"): boolean {
  const known = new Set(words(transcript).map(stemOf));
  const wanted = meaningfulWords(phrase);
  return wanted.length > 0 && wanted[mode]((word) => known.has(stemOf(word)));
}

function keepIfSaid(value: string | null, transcript: string, mode: "every" | "some"): string | null {
  const text = value?.trim();
  return text && occursIn(transcript, text, mode) ? text : null;
}

export function groundTask(task: MeetingTask, transcript: string): MeetingTask {
  return {
    title: task.title.trim(),
    // «дизайнер Аня» is fine when the meeting only said «Аня».
    assignee: keepIfSaid(task.assignee, transcript, "some"),
    // «до 15 декабря» must not pass because of «15 января».
    deadline: keepIfSaid(task.deadline, transcript, "every"),
  };
}

export function groundDigest(digest: MeetingDigest, transcript: string): MeetingDigest {
  const tasks = digest.isMeeting
    ? digest.tasks.map((task) => groundTask(task, transcript)).filter((task) => task.title !== "")
    : [];
  return { isMeeting: digest.isMeeting, summary: digest.summary.trim(), tasks };
}
