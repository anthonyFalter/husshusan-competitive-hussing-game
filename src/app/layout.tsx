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
      <body className="p5-bg-stage min-h-screen text-[#f8f8fc] antialiased selection:bg-[#880015] selection:text-white">
        {children}
      </body>
    </html>
  );
}
