import type { Metadata } from "next";
import Link from "next/link";
import { SubPage } from "@/components/SubPage";
import { profile, projects } from "@/data/profile";

export const metadata: Metadata = { title: "Page not found" };

/** 404: unknown addresses and unknown case studies. */
export default function NotFound() {
  return (
    <SubPage back={{ href: "/", label: "Back to the grid" }}>
      <div className="mx-auto max-w-7xl px-4 pb-24 pt-12 md:px-8 md:pt-20">
        <p className="label flex items-center gap-3">
          <span className="h-[7px] w-[7px] rounded-full bg-rosso" />
          Error 404 · Off track
        </p>
        <h1 className="headline mt-4 text-[clamp(6rem,24vw,18rem)] leading-[0.8]">
          D<span className="text-rosso">N</span>F
        </h1>
        <p className="mt-6 max-w-xl text-xl font-semibold md:text-2xl">
          Did not finish. This page went off at the first corner and never made it back to the track.
        </p>
        <p className="mt-3 max-w-xl text-ink-muted">
          The link may be mistyped or out of date. Everything {profile.firstName} has built is one click away:
        </p>

        <div className="mt-8 flex flex-wrap gap-2">
          <Link href="/" className="label rounded-[10px] bg-rosso px-5 py-3 text-paper hover:bg-rosso-deep">
            Back to the grid
          </Link>
          <Link
            href="/quick-look"
            className="label rounded-[10px] border border-ink px-5 py-3 hover:bg-carbon hover:text-paper"
          >
            Quick look
          </Link>
          <Link
            href="/#projects"
            className="label rounded-[10px] border border-ink px-5 py-3 hover:bg-carbon hover:text-paper"
          >
            All projects
          </Link>
        </div>

        <h2 className="label mt-14 text-ink-muted">Case studies</h2>
        <ul className="mt-3 divide-y divide-line border-y border-line">
          {projects.map((p, i) => (
            <li key={p.slug}>
              <Link href={`/projects/${p.slug}`} className="group flex items-baseline gap-4 py-3">
                <span className="font-mono text-xs text-ink-faint">{String(i + 1).padStart(2, "0")}</span>
                <span className="font-semibold transition group-hover:text-rosso">{p.name}</span>
                <span className="ml-auto hidden text-sm text-ink-muted sm:block">{p.category}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </SubPage>
  );
}
