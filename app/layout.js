import "./globals.css";
import NavTabs from "@/components/NavTabs";

export const metadata = {
  title: "MyPace Performance - Athlete Monitor",
  description: "Trainingsmonitoring voor atleten van MyPace Performance",
};

export default function RootLayout({ children }) {
  return (
    <html lang="nl">
      <body className="min-h-screen bg-bg text-fg">
        <NavTabs />
        <main className="mx-auto max-w-3xl px-4 py-6 pb-16">{children}</main>
      </body>
    </html>
  );
}
