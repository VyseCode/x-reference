import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Chirp — It's happening",
  description: "Chirp is a fictional microblogging reference clone inspired by X. All people and posts are fictional.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
