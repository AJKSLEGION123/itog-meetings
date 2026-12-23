import { APICallError } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { describe, expect, it } from "vitest";
import { describeModelError } from "./errors";
import { summarizeMeeting } from "./summarize";

const usage = {
  inputTokens: { total: 10, noCache: 10, cacheRead: undefined, cacheWrite: undefined },
  outputTokens: { total: 20, text: 20, reasoning: undefined },
};

function modelReturning(text: string) {
  return new MockLanguageModelV4({
    doGenerate: async () => ({
      content: [{ type: "text", text }],
      finishReason: { unified: "stop", raw: undefined },
      usage,
      warnings: [],
    }),
  });
}

const EXAMPLE = "Договорились выпустить первую версию в пятницу. Аня подготовит макет, Борис проверит форму.";

describe("summarizeMeeting", () => {
  it("разбирает ответ модели и убирает срок, которого не было в тексте", async () => {
    const model = modelReturning(
      JSON.stringify({
        isMeeting: true,
        summary: "Команда договорилась выпустить первую версию в пятницу.",
        tasks: [
          { title: "Подготовить макет", assignee: "Аня", deadline: null },
          { title: "Проверить форму", assignee: "Борис", deadline: "до четверга" },
        ],
      }),
    );
    const digest = await summarizeMeeting(EXAMPLE, { model });
    expect(digest.tasks).toEqual([
      { title: "Подготовить макет", assignee: "Аня", deadline: null },
      { title: "Проверить форму", assignee: "Борис", deadline: null },
    ]);
  });

  it("передаёт расшифровку модели и просит схему", async () => {
    const model = modelReturning(JSON.stringify({ isMeeting: true, summary: "Ок.", tasks: [] }));
    await summarizeMeeting(EXAMPLE, { model });
    const call = model.doGenerateCalls[0];
    expect(JSON.stringify(call.prompt)).toContain("Аня подготовит макет");
    expect(call.responseFormat?.type).toBe("json");
  });

  it("прерывает зависшую модель по таймауту и сообщает об этом", async () => {
    const model = new MockLanguageModelV4({
      doGenerate: ({ abortSignal }) =>
        new Promise((_, reject) => {
          abortSignal?.addEventListener("abort", () => reject(abortSignal.reason));
        }),
    });
    const error = await summarizeMeeting(EXAMPLE, { model, timeoutMs: 30 }).catch((caught: unknown) => caught);
    expect(describeModelError(error).status).toBe(504);
  });

  it("бросает ошибку на ответ не по схеме, и она превращается в понятное сообщение", async () => {
    const model = modelReturning('{"summary": 5}');
    const error = await summarizeMeeting(EXAMPLE, { model }).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(Error);
    expect(describeModelError(error)).toEqual({
      status: 502,
      message: "Модель вернула ответ в неверном формате. Попробуйте ещё раз.",
      retryable: true,
    });
  });
});

describe("describeModelError", () => {
  function apiError(statusCode: number) {
    return new APICallError({
      message: "provider said no",
      url: "https://example.test",
      requestBodyValues: {},
      statusCode,
      isRetryable: false,
    });
  }

  it.each([
    [401, 502, "нет доступа"],
    [402, 502, "лимит"],
    [413, 413, "слишком длинный"],
    [429, 503, "перегружена"],
    [504, 504, "слишком долго"],
    [500, 502, "Не удалось"],
  ])("код %i → HTTP %i", (statusCode, status, fragment) => {
    const described = describeModelError(apiError(statusCode));
    expect(described.status).toBe(status);
    expect(described.message).toContain(fragment);
  });

  it("распознаёт таймаут", () => {
    const timeout = new Error("aborted");
    timeout.name = "TimeoutError";
    expect(describeModelError(timeout).status).toBe(504);
  });

  it("не пропускает сырой текст провайдера к пользователю", () => {
    expect(describeModelError(new Error("upstream stack trace")).message).not.toContain("upstream");
  });
});
