import type { Metadata } from "next";
import { Marcellus, JetBrains_Mono } from "next/font/google";
import { Toaster } from "@/components/Toaster";
import "./globals.css";

const display = Marcellus({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-display",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "Slipway — build ashore, launch anywhere",
  description:
    "Local developer console: track work sessions from any editor and launch one-click deployments to GitHub, FTP hosting, or SSH servers.",
};

const themeScript = `try{var t=localStorage.getItem("slipway-theme");if(t)document.documentElement.dataset.theme=t;else if(window.matchMedia("(prefers-color-scheme: dark)").matches)document.documentElement.dataset.theme="dark"}catch(e){}`;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className={`${display.variable} ${mono.variable}`}>
        {children}
        <Toaster />
      </body>
    </html>
  );
}
