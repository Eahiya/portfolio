import { Suspense } from "react";
import { Contact } from "@/components/Contact";
import { Dashboard } from "@/components/Dashboard";
import { DataLab } from "@/components/DataLab";
import { DriveGame } from "@/components/DriveGame";
import { EngineerChat } from "@/components/EngineerChat";
import { Cursor, EasterEggs, Toasts } from "@/components/Extras";
import { Footer } from "@/components/Footer";
import { Marquee } from "@/components/fx";
import { Garage } from "@/components/Garage";
import { GithubStats } from "@/components/GithubStats";
import { Hero } from "@/components/Hero";
import { Intro } from "@/components/Intro";
import { Nav } from "@/components/Nav";
import { PitWall } from "@/components/PitWall";
import { Profile } from "@/components/Profile";
import { RaceLine } from "@/components/RaceLine";
import { Sculpture } from "@/components/Sculpture";
import { Season } from "@/components/Season";
import { StrategyLab } from "@/components/StrategyLab";
import { sponsors } from "@/data/profile";

export default function Home() {
  return (
    <>
      <Intro />
      <Nav />
      <RaceLine />
      <main className="flex-1">
        <Hero />
        <Marquee items={sponsors} />
        <Profile />
        <DataLab />
        <Sculpture />
        <PitWall />
        <Garage />
        <DriveGame />
        <StrategyLab />
        <Season />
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
