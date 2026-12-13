import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Catraca",
  description: "Venda de ingressos e check-in de eventos.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body>
        <main className="container">{children}</main>
      </body>
    </html>
  );
}
