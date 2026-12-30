import type { Metadata, Viewport } from "next";
import { Libre_Franklin, Newsreader } from "next/font/google";
import Link from "next/link";
import { ThemeToggle } from "@/components/ThemeToggle";
import "./globals.css";

const serif = Newsreader({ subsets: ["latin", "latin-ext"], variable: "--font-newsreader", display: "swap" });
const sans = Libre_Franklin({ subsets: ["latin", "latin-ext"], variable: "--font-franklin", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Sabah Baskısı", template: "%s | Sabah Baskısı" },
  description: "Günlük iş ve ekonomi özeti",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  referrer: "no-referrer",
};
export const viewport: Viewport = { themeColor: [{ media: "(prefers-color-scheme: light)", color: "#f3f6f5" }, { media: "(prefers-color-scheme: dark)", color: "#101716" }] };

const themeScript = `try{var t=localStorage.getItem("theme")}catch(e){}document.documentElement.dataset.theme=t||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light")`;

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr" data-theme="light" className={`${serif.variable} ${sans.variable}`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body className="font-sans text-[15px] leading-normal antialiased">
        <div className="mx-auto max-w-[1240px] px-4 sm:px-6">
          <header className="flex items-end justify-between gap-4 border-b-4 border-double border-ink pt-5 pb-3">
            <Link href="/" className="font-serif text-[1.6rem] leading-none font-semibold tracking-tight whitespace-nowrap sm:text-[2.6rem]">Sabah Baskısı</Link>
            <nav className="flex items-center gap-3 text-sm font-medium sm:gap-4">
              <Link href="/" className="hover:text-accent">Bugün</Link>
              <Link href="/arsiv/" className="hover:text-accent">Arşiv</Link>
              <ThemeToggle />
            </nav>
          </header>
          {children}
        </div>
      </body>
    </html>
  );
}
