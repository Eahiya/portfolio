import { Suspense } from "react";
import { Certifications, Manifesto, Paddock, Projects } from "@/components/Chapters";
import { Contact } from "@/components/Contact";
import { Dashboard } from "@/components/Dashboard";
import { DataLab } from "@/components/DataLab";
import { DriveGame } from "@/components/DriveGame";
import { Driver, Stats } from "@/components/Driver";
import { EngineerChat } from "@/components/EngineerChat";
import { Cursor, EasterEggs, Toasts } from "@/components/Extras";
import { Footer } from "@/components/Footer";
import { GithubStats } from "@/components/GithubStats";
import { Hero } from "@/components/Hero";
import { Nav } from "@/components/Nav";
import { Preloader } from "@/components/Preloader";
import { RaceLine } from "@/components/RaceLine";
import { Sculpture } from "@/components/Sculpture";
import { StrategyLab } from "@/components/StrategyLab";
import { ChapterWipe } from "@/components/Wipe";

export default function Home() {
  return (
    <>
      <Preloader />
      <Nav />
      <RaceLine />
      <main className="flex-1">
        {/* The story: film → driver → spec sheet → projects → certifications */}
        <Hero />
        <ChapterWipe tone="paper" />
        <Driver />
        <Stats />
        <ChapterWipe tone="carbon" />
        <Manifesto />
        <ChapterWipe tone="paper" />
        <Projects />
        <Certifications />

        {/* The paddock: the interactive pieces */}
        <Paddock />
        <DriveGame />
        <DataLab />
        <Sculpture />
        <StrategyLab />
        <Suspense
          fallback={
            <div id="github" className="mx-auto max-w-7xl px-4 py-24 font-mono text-sm text-ink-muted md:px-8">
              Connecting to timing feed…
            </div>
          }
        >
          <GithubStats />
        </Suspense>
        <Contact />
      </main>
      <Footer />
      <Dashboard />
      <EngineerChat />
      <Toasts />
      <EasterEggs />
      <Cursor />
    </>
  );
}
