import { describeModelError, errorForLog } from "@/lib/errors";
import { takeToken } from "@/lib/rate-limit";
import type { SummarizeError, SummarizeResponse } from "@/lib/schema";
import { summarizeMeeting } from "@/lib/summarize";
import { checkTranscript } from "@/lib/transcript";

export const maxDuration = 60;

function reply(body: SummarizeResponse | SummarizeError, status = 200, headers?: HeadersInit) {
  return Response.json(body, { status, headers });
}

export async function POST(request: Request) {
  const visitor = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const limit = takeToken(visitor);
  if (!limit.ok) {
    return reply(
      { error: `Слишком много запросов подряд. Повторите через ${limit.retryAfterS} с.`, retryable: true },
      429,
      { "Retry-After": String(limit.retryAfterS) },
    );
  }

  const body: unknown = await request.json().catch(() => null);
  const transcript = typeof body === "object" && body !== null ? (body as { transcript?: unknown }).transcript : undefined;
  const check = checkTranscript(transcript);
  if (!check.ok) {
    return reply({ error: check.message, retryable: false }, check.reason === "empty" ? 400 : 413);
  }

  try {
    const digest = await summarizeMeeting(check.text, { abortSignal: request.signal });
    return reply({ digest });
  } catch (error) {
    const { status, message, retryable } = describeModelError(error);
    console.error("summarize failed", { status, ...errorForLog(error) });
    return reply({ error: message, retryable }, status);
  }
}
