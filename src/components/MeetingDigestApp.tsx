"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type RefObject, type SubmitEvent } from "react";
import { EXAMPLES } from "@/lib/example";
import { digestToText } from "@/lib/format";
import type { MeetingDigest, SummarizeError, SummarizeResponse } from "@/lib/schema";
import { checkTranscript, MAX_TRANSCRIPT_CHARS } from "@/lib/transcript";
import styles from "./MeetingDigestApp.module.css";

/** A little longer than the server's own model timeout, so the server answers first. */
const CLIENT_TIMEOUT_MS = 65_000;

type Status =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "error"; message: string; retryable: boolean };

type Result = { digest: MeetingDigest; source: string };

type CopyState = "idle" | "copied" | "failed";

const COPY_LABELS: Record<CopyState, string> = {
  idle: "Скопировать итоги",
  copied: "Скопировано",
  failed: "Не удалось скопировать",
};

function messageForStatus(status: number): string {
  if (status === 429) return "Слишком много запросов подряд. Подождите минуту и повторите.";
  if (status >= 500) return "Сервер не смог обработать запрос. Попробуйте ещё раз.";
  return "Запрос не удался. Попробуйте ещё раз.";
}

export function MeetingDigestApp() {
  const [text, setText] = useState("");
  const [inputError, setInputError] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [result, setResult] = useState<Result | null>(null);
  const [copyState, setCopyState] = useState<CopyState>("idle");

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const submitRef = useRef<HTMLButtonElement>(null);
  const resultsRef = useRef<HTMLElement>(null);
  const resultTitleRef = useRef<HTMLHeadingElement>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);
  const exampleIndexRef = useRef(0);
  const announceResultRef = useRef(false);

  const fieldId = useId();
  const errorId = useId();
  const counterId = useId();

  const loading = status.kind === "loading";
  const tooLong = text.trim().length > MAX_TRANSCRIPT_CHARS;
  const stale = result !== null && !loading && text.trim() !== result.source;

  // After a fresh result: move focus to it, and bring it into view when the columns are stacked.
  useEffect(() => {
    if (!announceResultRef.current || result === null) return;
    announceResultRef.current = false;
    resultTitleRef.current?.focus({ preventScroll: true });
    if (window.matchMedia("(max-width: 959px)").matches) {
      const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      resultsRef.current?.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
    }
  }, [result]);

  useEffect(() => () => controllerRef.current?.abort(), []);

  async function summarize() {
    const check = checkTranscript(text);
    if (!check.ok) {
      setInputError(check.message);
      textareaRef.current?.focus();
      return;
    }
    setInputError(null);

    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    const requestId = ++requestIdRef.current;
    let timedOut = false;
    const timer = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, CLIENT_TIMEOUT_MS);

    setStatus({ kind: "loading" });
    setCopyState("idle");
    // «Повторить» disappears while loading, so keep the keyboard on a button that stays.
    submitRef.current?.focus({ preventScroll: true });

    try {
      const response = await fetch("/api/summarize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript: check.text }),
        signal: controller.signal,
      });
      const body = (await response.json().catch(() => null)) as SummarizeResponse | SummarizeError | null;
      if (requestId !== requestIdRef.current) return;

      if (!response.ok || body === null || !("digest" in body)) {
        const message = body && "error" in body ? body.error : messageForStatus(response.status);
        const retryable = body && "retryable" in body ? body.retryable : true;
        setStatus({ kind: "error", message, retryable });
        return;
      }

      announceResultRef.current = true;
      setResult({ digest: body.digest, source: check.text });
      setStatus({ kind: "idle" });
    } catch {
      if (requestId !== requestIdRef.current) return; // cancelled or replaced by a newer request
      setStatus({
        kind: "error",
        message: timedOut
          ? "Сервер не ответил за минуту. Попробуйте ещё раз или сократите текст."
          : "Нет связи с сервером. Проверьте интернет и повторите.",
        retryable: true,
      });
    } finally {
      window.clearTimeout(timer);
      if (controllerRef.current === controller) controllerRef.current = null;
    }
  }

  function cancel() {
    requestIdRef.current += 1;
    controllerRef.current?.abort();
    controllerRef.current = null;
    setStatus({ kind: "idle" });
    submitRef.current?.focus({ preventScroll: true });
  }

  function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!loading) void summarize();
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      if (!loading) void summarize();
    }
  }

  function insertExample() {
    const example = EXAMPLES[exampleIndexRef.current % EXAMPLES.length];
    exampleIndexRef.current += 1;
    setText(example);
    setInputError(null);
    textareaRef.current?.focus();
  }

  function clearText() {
    setText("");
    setInputError(null);
    textareaRef.current?.focus();
  }

  async function copyResult() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(digestToText(result.digest));
      setCopyState("copied");
    } catch {
      setCopyState("failed");
    }
    window.setTimeout(() => setCopyState("idle"), 2500);
  }

  const describedBy = [inputError ? errorId : null, counterId].filter(Boolean).join(" ");

  return (
    <div className={styles.workspace}>
      <form className={styles.inputSheet} onSubmit={onSubmit} noValidate>
        <div className={styles.inputHead}>
          <label htmlFor={fieldId} className={styles.label}>
            Текст встречи
          </label>
          <button type="button" className={styles.textButton} onClick={insertExample} disabled={loading}>
            Вставить пример
          </button>
        </div>

        <textarea
          id={fieldId}
          ref={textareaRef}
          className={styles.field}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            if (inputError) setInputError(null);
          }}
          onKeyDown={onKeyDown}
          placeholder="Например: «Договорились выпустить первую версию в пятницу. Аня подготовит макет, Борис проверит форму.»"
          spellCheck={false}
          aria-invalid={inputError !== null || tooLong}
          aria-describedby={describedBy}
          readOnly={loading}
        />

        {inputError && (
          <p id={errorId} className={styles.inputError} role="alert">
            {inputError}
          </p>
        )}

        <div className={styles.inputFoot}>
          <span id={counterId} className={tooLong ? styles.counterOver : styles.counter}>
            {text.trim().length.toLocaleString("ru-RU")} из {MAX_TRANSCRIPT_CHARS.toLocaleString("ru-RU")} знаков
          </span>
          {text !== "" && !loading && (
            <button type="button" className={styles.textButton} onClick={clearText}>
              Очистить
            </button>
          )}
        </div>

        <div className={styles.actions}>
          <button ref={submitRef} type="submit" className={styles.primary} aria-disabled={loading}>
            {loading && <span className={styles.spinner} aria-hidden="true" />}
            {loading ? "Подводим итоги…" : "Подвести итоги"}
          </button>
          {loading ? (
            <button type="button" className={styles.secondary} onClick={cancel}>
              Отменить
            </button>
          ) : (
            <span className={styles.hint}>или Ctrl + Enter</span>
          )}
        </div>
      </form>

      <section
        ref={resultsRef}
        className={styles.outputSheet}
        aria-label="Итоги встречи"
        aria-busy={loading}
      >
        {loading ? (
          <LoadingState />
        ) : status.kind === "error" ? (
          <ErrorState message={status.message} retryable={status.retryable} onRetry={() => void summarize()} />
        ) : result ? (
          <ResultView
            digest={result.digest}
            stale={stale}
            copyState={copyState}
            onCopy={() => void copyResult()}
            titleRef={resultTitleRef}
          />
        ) : (
          <EmptyState />
        )}
      </section>
    </div>
  );
}

function EmptyState() {
  return (
    <div className={styles.empty}>
      <p className={styles.emptyTitle}>Здесь появятся итоги</p>
      <p className={styles.emptyText}>
        Короткое резюме встречи и задачи: кто что делает и к какому сроку, если это прозвучало. Вставьте
        расшифровку в поле или попробуйте пример.
      </p>
      <div className={styles.ghost} aria-hidden="true">
        <span className={styles.ghostHeading}>Резюме встречи</span>
        <span className={styles.ghostLine} />
        <span className={styles.ghostLineShort} />
        <span className={styles.ghostHeading}>Задачи</span>
        <span className={styles.ghostLine} />
        <span className={styles.ghostLineShort} />
      </div>
    </div>
  );
}

function LoadingState() {
  return (
    <div className={styles.loading}>
      <p className={styles.loadingText} role="status">
        Читаю расшифровку и выписываю задачи…
      </p>
      <div className={styles.sweep} aria-hidden="true">
        <span className={styles.sweepHeading} />
        <span className={styles.sweepLine} />
        <span className={styles.sweepLine} />
        <span className={styles.sweepLineShort} />
        <span className={styles.sweepHeading} />
        <span className={styles.sweepLine} />
        <span className={styles.sweepLineShort} />
      </div>
    </div>
  );
}

function ErrorState({ message, retryable, onRetry }: { message: string; retryable: boolean; onRetry: () => void }) {
  return (
    <div className={styles.error} role="alert">
      <p className={styles.errorTitle}>Не получилось подвести итоги</p>
      <p className={styles.errorText}>{message}</p>
      <p className={styles.errorNote}>Текст встречи остался в поле.</p>
      {retryable && (
        <button type="button" className={styles.secondary} onClick={onRetry}>
          Повторить
        </button>
      )}
    </div>
  );
}

function lowerFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

function ResultView({
  digest,
  stale,
  copyState,
  onCopy,
  titleRef,
}: {
  digest: MeetingDigest;
  stale: boolean;
  copyState: CopyState;
  onCopy: () => void;
  titleRef: RefObject<HTMLHeadingElement | null>;
}) {
  if (!digest.isMeeting) {
    return (
      <div className={styles.result}>
        <h2 ref={titleRef} tabIndex={-1} className={styles.sectionTitle}>
          Похоже, это не расшифровка встречи
        </h2>
        <p className={styles.summary}>{digest.summary}</p>
        <p className={styles.emptyText}>Вставьте текст разговора или заметки со встречи, и сервис выпишет итоги.</p>
      </div>
    );
  }

  return (
    <div className={styles.result}>
      {stale && <p className={styles.stale}>Текст изменился. Подведите итоги заново, чтобы обновить результат.</p>}

      <h2 ref={titleRef} tabIndex={-1} className={styles.sectionTitle}>
        Резюме встречи
      </h2>
      <p className={styles.summary}>{digest.summary}</p>

      <div className={styles.tasksHead}>
        <h2 className={styles.sectionTitle}>Задачи</h2>
        {digest.tasks.length > 0 && <span className={styles.count}>{digest.tasks.length}</span>}
      </div>

      {digest.tasks.length === 0 ? (
        <p className={styles.noTasks}>На встрече задачи не обсуждали.</p>
      ) : (
        <ul className={styles.tasks}>
          {digest.tasks.map((task, index) => (
            <li key={index} className={styles.task}>
              <span className={styles.taskText}>
                {task.assignee ? (
                  <>
                    <mark className={styles.assignee}>{task.assignee}</mark>
                    {" — "}
                    {lowerFirst(task.title)}
                  </>
                ) : (
                  task.title
                )}
              </span>
              {task.deadline && (
                <span className={styles.deadline}>
                  Срок: <span className={styles.deadlineValue}>{task.deadline}</span>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}

      <div className={styles.resultActions}>
        <button type="button" className={styles.secondary} onClick={onCopy}>
          {COPY_LABELS[copyState]}
        </button>
      </div>
    </div>
  );
}
