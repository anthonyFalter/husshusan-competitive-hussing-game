import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "HussHussan — Competitive Hussing Arena",
  description:
    "Huss faster, harder, and louder in real-time 1v1 browser matches powered by microphone audio and webcam computer vision.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-zinc-950 text-zinc-100 antialiased selection:bg-orange-500/30">
        {children}
      </body>
    </html>
  );
}
