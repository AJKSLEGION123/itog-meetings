import { describe, expect, it } from "vitest";
import { digestToText } from "./format";

describe("digestToText", () => {
  it("пишет задачи в формате «кто — что (срок)»", () => {
    const text = digestToText({
      isMeeting: true,
      summary: "Решили выпустить версию в пятницу.",
      tasks: [
        { title: "Подготовить макет", assignee: "Аня", deadline: null },
        { title: "Обновить документацию", assignee: null, deadline: "до среды" },
      ],
    });
    expect(text).toBe(
      [
        "Резюме встречи",
        "Решили выпустить версию в пятницу.",
        "",
        "Задачи",
        "• Аня — подготовить макет",
        "• обновить документацию (срок: до среды)",
      ].join("\n"),
    );
  });

  it("прямо говорит, что задач не было", () => {
    const text = digestToText({ isMeeting: true, summary: "Обсудили итоги квартала.", tasks: [] });
    expect(text).toContain("На встрече задачи не обсуждали.");
  });
});
