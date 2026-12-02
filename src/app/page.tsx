import { Suspense } from "react";
import { Contact } from "@/components/Contact";
import { DataLab } from "@/components/DataLab";
import { Footer } from "@/components/Footer";
import { Garage } from "@/components/Garage";
import { GithubStats } from "@/components/GithubStats";
import { Hero } from "@/components/Hero";
import { Nav } from "@/components/Nav";
import { PitWall } from "@/components/PitWall";
import { Profile } from "@/components/Profile";
import { Season } from "@/components/Season";
import { StrategyLab } from "@/components/StrategyLab";

export default function Home() {
  return (
    <>
      <Nav />
      <main className="flex-1">
        <Hero />
        <Profile />
        <DataLab />
        <PitWall />
        <Garage />
        <StrategyLab />
        <Season />
        <Suspense
          fallback={
            <div className="mx-auto max-w-7xl px-4 py-24 font-mono text-sm text-ink-muted md:px-8">
              Connecting to timing feed…
            </div>
          }
        >
          <GithubStats />
        </Suspense>
        <Contact />
      </main>
      <Footer />
    </>
  );
}
