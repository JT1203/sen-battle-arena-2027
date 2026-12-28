"use client";

import React, { useState } from "react";
import { MotionConfig } from "framer-motion";
import { type GameId } from "@/config/event";
import { ScrollProgress } from "@/components/ScrollProgress";
import { Navbar } from "@/components/Navbar";
import { AnnouncementBanner } from "@/components/AnnouncementBanner";
import { Hero } from "@/components/Hero";
import { Battlegrounds } from "@/components/Battlegrounds";
import { Registration } from "@/components/Registration";
import { Schedule } from "@/components/Schedule";
import { Rulebooks } from "@/components/Rulebooks";
import { Leaderboard } from "@/components/Leaderboard";
import { GraphicsStudio } from "@/components/GraphicsStudio";
import { Venue } from "@/components/Venue";
import { Faq } from "@/components/Faq";
import { Footer } from "@/components/Footer";
import { MobileActionBar } from "@/components/MobileActionBar";

export function TournamentExperience() {
  const [selectedGame, setSelectedGame] = useState<GameId>("bgmi");
  const [scheduleFilter, setScheduleFilter] = useState<"all" | GameId>("all");

  const handleSelectGame = (gameId: GameId) => {
    setSelectedGame(gameId);
    setScheduleFilter(gameId);
  };

  return (
    <MotionConfig reducedMotion="user">
      <ScrollProgress />
      <Navbar />
      <AnnouncementBanner />
      <main id="main-content" className="relative">
        <Hero />
        <Battlegrounds onSelectGame={handleSelectGame} />
        <Registration />
        <Schedule
          activeFilter={scheduleFilter}
          onFilterChange={setScheduleFilter}
        />
        <Rulebooks
          activeGame={selectedGame}
          onGameChange={setSelectedGame}
        />
        <Leaderboard
          activeGame={selectedGame}
          onGameChange={setSelectedGame}
        />
        <GraphicsStudio />
        <Venue />
        <Faq />
      </main>
      <Footer />
      <MobileActionBar />
    </MotionConfig>
  );
}
