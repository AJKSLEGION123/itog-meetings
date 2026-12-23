import { beforeEach, describe, expect, it, vi } from "vitest";
import { resetRateLimit } from "@/lib/rate-limit";
import { summarizeMeeting } from "@/lib/summarize";
import { MAX_TRANSCRIPT_CHARS } from "@/lib/transcript";
import { POST } from "./route";

vi.mock("@/lib/summarize", () => ({ summarizeMeeting: vi.fn() }));
const summarize = vi.mocked(summarizeMeeting);

function post(body: string) {
  return POST(new Request("http://localhost/api/summarize", { method: "POST", body }));
}

const digest = { isMeeting: true, summary: "Решили выпустить версию в пятницу.", tasks: [] };

beforeEach(() => {
  resetRateLimit();
  summarize.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("POST /api/summarize", () => {
  it("возвращает резюме", async () => {
    summarize.mockResolvedValue(digest);
    const response = await post(JSON.stringify({ transcript: "  Выпускаем в пятницу.  " }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ digest });
    expect(summarize).toHaveBeenCalledWith("Выпускаем в пятницу.", expect.anything());
  });

  it.each([
    ["пробелы", JSON.stringify({ transcript: "   " }), 400],
    ["не JSON", "привет", 400],
    ["длинный текст", JSON.stringify({ transcript: "а".repeat(MAX_TRANSCRIPT_CHARS + 1) }), 413],
  ])("не вызывает модель: %s", async (_label, body, status) => {
    const response = await post(body);
    expect(response.status).toBe(status);
    expect(summarize).not.toHaveBeenCalled();
  });

  it("ошибку модели отдаёт понятным сообщением и разрешает повтор", async () => {
    summarize.mockRejectedValue(new Error("secret upstream details"));
    const response = await post(JSON.stringify({ transcript: "Текст" }));
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({
      error: "Не удалось получить ответ от модели. Попробуйте ещё раз.",
      retryable: true,
    });
  });

  it("ограничивает частые запросы", async () => {
    summarize.mockResolvedValue(digest);
    const body = JSON.stringify({ transcript: "Текст" });
    for (let i = 0; i < 8; i++) expect((await post(body)).status).toBe(200);
    const limited = await post(body);
    expect(limited.status).toBe(429);
    expect(limited.headers.get("Retry-After")).toMatch(/^\d+$/);
  });
});
