import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "The Proof Architect",
  description: "A strict, rigorous real-analysis proof examiner powered by Claude.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#0b0c0f] text-slate-100 antialiased">
        {children}
      </body>
    </html>
  );
}
