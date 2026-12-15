import Link from "next/link";
import { profile } from "@/data/profile";

export function Footer() {
  return (
    <footer className="carbon print:hidden">
      <div className="stripe h-2 w-full opacity-90" />
      <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-14 md:flex-row md:items-end md:justify-between md:px-8">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-on-carbon-muted">Chequered flag</p>
          <p className="mt-2 text-5xl font-black uppercase tracking-tight text-paper md:text-7xl">
            Eahiya<span className="text-rosso">.</span>
            <span className="ml-3 font-mono text-3xl text-on-carbon-muted md:text-4xl">#{profile.number}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-2 font-mono text-sm">
          <a href={profile.github} target="_blank" rel="noreferrer" className="text-on-carbon-muted hover:text-paper">GitHub ↗</a>
          <a href={profile.linkedin} target="_blank" rel="noreferrer" className="text-on-carbon-muted hover:text-paper">LinkedIn ↗</a>
          <a href={`mailto:${profile.email}`} className="text-on-carbon-muted hover:text-paper">Email</a>
          <Link href="/#top" className="text-rosso hover:underline">Back to grid ↑</Link>
        </div>
      </div>
      <p className="mx-auto max-w-7xl px-4 pb-8 font-mono text-[11px] text-on-carbon-muted md:px-8">
        Independent personal portfolio. Formula 1-inspired design; not affiliated with Formula 1 or any team.
      </p>
    </footer>
  );
}
