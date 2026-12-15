import type { Metadata } from "next";
import { Anton, Archivo_Black, Space_Grotesk } from "next/font/google";
import "./globals.css";

const anton = Anton({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-anton",
  display: "swap",
});

const archivoBlack = Archivo_Black({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-archivo-black",
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  weight: ["500", "700"],
  subsets: ["latin"],
  variable: "--font-space-grotesk",
  display: "swap",
});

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
    <html
      lang="en"
      className={`${anton.variable} ${archivoBlack.variable} ${spaceGrotesk.variable}`}
    >
      <body className="min-h-screen bg-[#090a0d] font-[var(--font-space-grotesk)] text-[#f5f5f5] antialiased selection:bg-[#00e08e] selection:text-[#090a0d]">
        {children}
      </body>
    </html>
  );
}
