import type { Metadata } from "next";
import "@fontsource-variable/manrope";
import "./globals.css";
export const metadata: Metadata = {
  title: "Formly — Автозаполнение Google Форм",
  description:
    "Сопоставление полей с зашифрованным профилем на вашем устройстве",
  icons: { icon: "/icon192.png" },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
