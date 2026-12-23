import { generateText, Output, type LanguageModel } from "ai";
import { groundDigest } from "./grounding";
import { chooseModel } from "./model";
import { SYSTEM_PROMPT } from "./prompt";
import { meetingDigestSchema, type MeetingDigest } from "./schema";

/** Less than the route's maxDuration, so the user gets our message, not a platform error. */
const MODEL_TIMEOUT_MS = 50_000;

export type SummarizeOptions = {
  model?: LanguageModel;
  abortSignal?: AbortSignal;
  timeoutMs?: number;
};

export async function summarizeMeeting(
  transcript: string,
  { model = chooseModel().model, abortSignal, timeoutMs = MODEL_TIMEOUT_MS }: SummarizeOptions = {},
): Promise<MeetingDigest> {
  const { output } = await generateText({
    model,
    instructions: SYSTEM_PROMPT,
    prompt: `Расшифровка встречи:\n<transcript>\n${transcript}\n</transcript>`,
    output: Output.object({ schema: meetingDigestSchema }),
    maxRetries: 1,
    timeout: { totalMs: timeoutMs },
    abortSignal,
  });
  return groundDigest(output, transcript);
}
