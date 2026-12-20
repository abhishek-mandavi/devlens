import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "DevLens-Codebase visualizer for javascript or typescript",
  description: "",
};

// const clerkAppearance = {
//   variables: {
//     colorBackground: "var(--surface)",
//     colorForeground: "var(--fg)",
//     colorMutedForeground: "var(--fg-muted)",
//     colorPrimary: "var(--accent)",
//     colorPrimaryForeground: "var(--accent-fg)",
//     colorInput: "var(--canvas)",
//     colorInputForeground: "var(--fg)",
//     colorNeutral: "var(--fg)",
//     colorBorder: "var(--line)",
//     fontFamily: "var(--font-geist-sans)",
//     fontSize: "0.8125rem",
//     borderRadius: "0.25rem",
//   },
// };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {children}
      </body>
    </html>
  );
}
