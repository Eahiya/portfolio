import Link from "next/link";
import type { ReactNode } from "react";
import { profile } from "@/data/profile";
import { Footer } from "./Footer";

/** Frame for the standalone pages (Quick look, case studies): slim top bar, content, footer. */
export function SubPage({ back, children }: { back: { href: string; label: string }; children: ReactNode }) {
  return (
    <>
      <header className="sticky top-0 z-40 print:hidden border-b border-line bg-paper/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 md:px-8">
          <Link href="/" aria-label={`EA13: ${profile.name}, home`} className="flex items-end gap-0.5">
            <span className="headline text-4xl italic leading-none">EA</span>
            <span className="headline text-4xl italic leading-none text-rosso">13</span>
          </Link>
          <nav className="flex items-center gap-2 md:gap-3">
            <Link href={back.href} className="label rounded-[10px] px-3 py-2.5 hover:bg-paper-2">
              ← {back.label}
            </Link>
            <a
              href={profile.resume}
              download
              className="label rounded-[10px] bg-rosso px-4 py-2.5 text-paper hover:bg-rosso-deep"
            >
              CV ↓
            </a>
          </nav>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <Footer />
    </>
  );
}
