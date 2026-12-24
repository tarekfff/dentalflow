import type { Metadata } from "next";
import { Changa, Geist, Geist_Mono, Manrope } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
});

/** The brand's letters: square and round like teeth, and drawn for Arabic too. */
const changa = Changa({
  variable: "--font-changa",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: "DentalFlow", template: "%s · DentalFlow" },
  description: "Rendez-vous, patients et suivis pour cabinets dentaires.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${geistSans.variable} ${geistMono.variable} ${manrope.variable} ${changa.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
