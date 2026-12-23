import { describe, expect, it } from "vitest";
import { checkTranscript, MAX_TRANSCRIPT_CHARS } from "./transcript";

describe("checkTranscript", () => {
  const emptyInputs: Array<[unknown, string]> = [
    ["", "пустая строка"],
    ["   \n\t  ", "только пробелы"],
    [undefined, "нет поля"],
    [42, "не строка"],
  ];

  it.each(emptyInputs)("отклоняет %j (%s)", (input) => {
    const result = checkTranscript(input);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe("empty");
  });

  it("обрезает пробелы по краям", () => {
    expect(checkTranscript("  Аня сделает макет.  ")).toEqual({ ok: true, text: "Аня сделает макет." });
  });

  it("отклоняет слишком длинный текст", () => {
    const result = checkTranscript("а".repeat(MAX_TRANSCRIPT_CHARS + 1));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe("too_long");
  });

  it("пропускает текст ровно на границе", () => {
    expect(checkTranscript("а".repeat(MAX_TRANSCRIPT_CHARS)).ok).toBe(true);
  });
});
