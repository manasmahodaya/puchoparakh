import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Smart Shopping India | Useful Finds & Buying Guides",
  description: "Practical product recommendations, buying guides and smart shopping ideas for India.",
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
