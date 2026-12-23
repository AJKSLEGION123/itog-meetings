import { MeetingDigestApp } from "@/components/MeetingDigestApp";
import { chooseModel } from "@/lib/model";
import styles from "./page.module.css";

export default function Home() {
  const isDemo = chooseModel().provider === "demo";

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <p className={styles.wordmark}>
          <span className={styles.wordmarkInk}>Итог</span>
        </p>
        <h1 className={styles.title}>Что решили и кто что делает</h1>
        <p className={styles.lead}>
          Вставьте расшифровку встречи и получите короткое резюме и список задач. Ответственных и сроки сервис
          покажет, только если их назвали на встрече.
        </p>
      </header>

      <main>
        <MeetingDigestApp />
      </main>

      <footer className={styles.footer}>
        <p>
          Итоги составляет языковая модель, поэтому важные детали сверяйте с расшифровкой. Сервис не сохраняет
          текст встречи.
        </p>
        {isDemo && (
          <p>
            Это демо на бесплатной модели NVIDIA: её владелец записывает запросы. Не вставляйте личные данные и
            закрытые встречи.
          </p>
        )}
      </footer>
    </div>
  );
}
