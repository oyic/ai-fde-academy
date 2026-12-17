import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { ProgressProvider } from "@/components/ProgressProvider";
import { AppShell } from "@/components/AppShell";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "AI & FDE Academy | Interactive Engineering Workbench",
  description:
    "Local interactive workbench for AI Engineering & Forward Deployed Engineering: architecture diagrams, runnable labs, FDE field scenarios, and mastery quizzes.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable} dark`}>
      <head>
        <meta name="color-scheme" content="dark" />
      </head>
      <body className="font-sans antialiased bg-[#090d16] text-slate-200 selection:bg-cyan-500/30 selection:text-cyan-100">
        <ProgressProvider>
          <AppShell>{children}</AppShell>
        </ProgressProvider>
      </body>
    </html>
  );
}
