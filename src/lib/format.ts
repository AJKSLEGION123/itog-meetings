import type { MeetingDigest } from "./schema";

/** Plain-text copy of a digest, for pasting into a chat or a task tracker. */
export function digestToText(digest: MeetingDigest): string {
  const lines = ["Резюме встречи", digest.summary, "", "Задачи"];
  if (digest.tasks.length === 0) {
    lines.push("На встрече задачи не обсуждали.");
  } else {
    for (const task of digest.tasks) {
      const who = task.assignee ? `${task.assignee} — ` : "";
      const when = task.deadline ? ` (срок: ${task.deadline})` : "";
      lines.push(`• ${who}${lowerFirst(task.title)}${when}`);
    }
  }
  return lines.join("\n");
}

function lowerFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}
