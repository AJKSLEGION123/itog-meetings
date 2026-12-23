/** Limits and checks for the meeting text, shared by the page and the API route. */

/** About 45 minutes of talk. Longer texts cost more and rarely fit one summary. */
export const MAX_TRANSCRIPT_CHARS = 40_000;

export type TranscriptCheck =
  | { ok: true; text: string }
  | { ok: false; reason: "empty" | "too_long"; message: string };

export function checkTranscript(input: unknown): TranscriptCheck {
  if (typeof input !== "string" || input.trim() === "") {
    return {
      ok: false,
      reason: "empty",
      message: "Вставьте текст встречи: поле пустое.",
    };
  }
  const text = input.trim();
  if (text.length > MAX_TRANSCRIPT_CHARS) {
    return {
      ok: false,
      reason: "too_long",
      message: `Текст длиннее ${MAX_TRANSCRIPT_CHARS.toLocaleString("ru-RU")} знаков. Сократите его или разбейте встречу на части.`,
    };
  }
  return { ok: true, text };
}
