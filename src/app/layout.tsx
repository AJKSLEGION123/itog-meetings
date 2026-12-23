import type { Metadata, Viewport } from "next";
import { Literata, Onest } from "next/font/google";
import "./globals.css";

const onest = Onest({
  variable: "--font-onest",
  subsets: ["latin", "cyrillic"],
  display: "swap",
});

const literata = Literata({
  variable: "--font-literata",
  subsets: ["latin", "cyrillic"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Итог — резюме и задачи по расшифровке встречи",
  description:
    "Вставьте текст встречи и получите короткое резюме и список задач с ответственными и сроками, если их назвали.",
};

export const viewport: Viewport = {
  themeColor: "#e9edf1",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ru" className={`${onest.variable} ${literata.variable}`}>
      <body>{children}</body>
    </html>
  );
}
