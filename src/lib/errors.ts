import { NoObjectGeneratedError, NoOutputGeneratedError } from "ai";

/** `retryable: false` means the same text will fail again. */
export type DescribedError = { status: number; message: string; retryable: boolean };

/**
 * Turns a model or gateway failure into an HTTP status and a message the user
 * can act on. Raw provider text never reaches the page: it can be long, in
 * English and expose internals.
 */
export function describeModelError(error: unknown): DescribedError {
  if (NoObjectGeneratedError.isInstance(error) || NoOutputGeneratedError.isInstance(error)) {
    return {
      status: 502,
      message: "Модель вернула ответ в неверном формате. Попробуйте ещё раз.",
      retryable: true,
    };
  }

  const name = error instanceof Error ? error.name : "";
  const statusCode = readStatusCode(error);

  if (name === "TimeoutError" || name === "GatewayTimeoutError" || statusCode === 408 || statusCode === 504) {
    return {
      status: 504,
      message: "Модель отвечала слишком долго. Попробуйте ещё раз или сократите текст.",
      retryable: true,
    };
  }
  if (statusCode === 413) {
    return {
      status: 413,
      message: "Текст слишком длинный для этой модели. Сократите его или разбейте встречу на части.",
      retryable: false,
    };
  }
  if (statusCode === 401 || statusCode === 403) {
    return {
      status: 502,
      message: "Сервис не смог подключиться к языковой модели: нет доступа. Попробуйте позже.",
      retryable: true,
    };
  }
  if (statusCode === 402) {
    return {
      status: 502,
      message: "У сервиса закончился лимит запросов к модели. Попробуйте позже.",
      retryable: true,
    };
  }
  if (statusCode === 429) {
    return {
      status: 503,
      message: "Модель сейчас перегружена. Подождите немного и повторите.",
      retryable: true,
    };
  }
  return {
    status: 502,
    message: "Не удалось получить ответ от модели. Попробуйте ещё раз.",
    retryable: true,
  };
}

/** What to write to the server log: enough to diagnose, never the meeting text. */
export function errorForLog(error: unknown): Record<string, unknown> {
  if (!(error instanceof Error)) return { name: typeof error };
  return { name: error.name, statusCode: readStatusCode(error), message: error.message.slice(0, 300) };
}

function readStatusCode(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null) return undefined;
  const direct = (error as { statusCode?: unknown }).statusCode;
  if (typeof direct === "number") return direct;
  // RetryError wraps the last attempt's error.
  const last = (error as { lastError?: unknown }).lastError;
  return last && last !== error ? readStatusCode(last) : undefined;
}
