import { describe, expect, it } from "vitest";
import { groundDigest, occursIn } from "./grounding";

const EXAMPLE = "Договорились выпустить первую версию в пятницу. Аня подготовит макет, Борис проверит форму.";

describe("occursIn", () => {
  it.each([
    ["Передай Ане макет", "Аня"],
    ["Поработаем с Аней", "Аня"],
    ["Это поручим Борису", "Борис"],
    ["Отдадим Павлу", "Павел"],
    ["Поручим Льву", "Лев"],
    ["Попросим Сергея", "Сергей"],
    ["Спросим у Марии", "Мария"],
    ["Согласуем со следующего понедельника", "следующий понедельник"],
    ["Выпускаем в пятницу", "пятница"],
    ["Сдать до 15 декабря", "до 15 декабря"],
    ["Готово к среде", "до среды"],
    ["Созвон в пн", "в пн"],
    ["Ben will check the form by Friday", "Ben"],
    ["Ben's part is the form", "Ben"],
  ])("«%s» содержит «%s»", (transcript, phrase) => {
    expect(occursIn(transcript, phrase, "every")).toBe(true);
  });

  it.each([
    [EXAMPLE, "Катя"],
    [EXAMPLE, "до понедельника"],
    ["Обсудили анализ, Андрей доволен, Анна тоже", "Аня"],
    ["Заказали борщ", "Борис"],
    ["We can do it because the form is ready", "Ben"],
    ["Today we ship", "Tom"],
    ["Релиз 15 января", "до 15 декабря"],
    ["Релиз 15 января", "1 января"],
  ])("«%s» не содержит «%s»", (transcript, phrase) => {
    expect(occursIn(transcript, phrase, "every")).toBe(false);
  });

  it("для исполнителя хватает одного слова", () => {
    expect(occursIn(EXAMPLE, "дизайнер Аня", "some")).toBe(true);
    expect(occursIn(EXAMPLE, "дизайнер Катя", "some")).toBe(false);
  });
});

describe("groundDigest", () => {
  it("убирает выдуманного исполнителя и срок, оставляет названные", () => {
    const digest = groundDigest(
      {
        isMeeting: true,
        summary: " Команда договорилась выпустить первую версию в пятницу. ",
        tasks: [
          { title: "Подготовить макет", assignee: "Аня", deadline: null },
          { title: "Проверить форму", assignee: "Борис", deadline: "до понедельника" },
          { title: "Написать тексты", assignee: "Катя", deadline: null },
          { title: "  ", assignee: null, deadline: null },
        ],
      },
      EXAMPLE,
    );
    expect(digest.summary).toBe("Команда договорилась выпустить первую версию в пятницу.");
    expect(digest.tasks).toEqual([
      { title: "Подготовить макет", assignee: "Аня", deadline: null },
      { title: "Проверить форму", assignee: "Борис", deadline: null },
      { title: "Написать тексты", assignee: null, deadline: null },
    ]);
  });

  it("не возвращает задач для текста не про встречу", () => {
    const digest = groundDigest(
      { isMeeting: false, summary: "Это рецепт.", tasks: [{ title: "Сварить суп", assignee: null, deadline: null }] },
      "Сварить суп: вода, картофель.",
    );
    expect(digest.tasks).toEqual([]);
  });
});
