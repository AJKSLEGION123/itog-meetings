import { z } from "zod";

/**
 * What the model must return. Assignee and deadline are nullable on purpose:
 * the prompt asks for null unless the meeting named them for that task.
 */
export const taskSchema = z.object({
  title: z
    .string()
    .describe("Что нужно сделать: глагол в инфинитиве, коротко, без имени и срока"),
  assignee: z
    .string()
    .nullable()
    .describe("Кто отвечает, как его назвали на встрече; null, если не назвали"),
  deadline: z
    .string()
    .nullable()
    .describe("Срок именно этой задачи словами встречи; null, если не назвали"),
});

export const meetingDigestSchema = z.object({
  isMeeting: z
    .boolean()
    .describe("false, если текст не похож на разговор или заметки со встречи"),
  summary: z
    .string()
    .describe("Краткое резюме: о чём говорили и что решили, 1–4 предложения"),
  tasks: z
    .array(taskSchema)
    .describe("Задачи, о которых договорились; пустой массив, если задач не обсуждали"),
});

export type MeetingTask = z.infer<typeof taskSchema>;
export type MeetingDigest = z.infer<typeof meetingDigestSchema>;

/** Body of a successful POST /api/summarize response. */
export type SummarizeResponse = { digest: MeetingDigest };

/** Body of a failed POST /api/summarize response. */
export type SummarizeError = { error: string; retryable: boolean };
