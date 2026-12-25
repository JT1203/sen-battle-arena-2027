import React from "react";
import { Trophy, Award, Info } from "lucide-react";
import { EVENT_CONFIG } from "@/config/event";
import { SectionHeader } from "@/components/SectionHeader";

export function Prizes() {
  const { prizes } = EVENT_CONFIG;

  return (
    <section
      id="prizes"
      className="relative bg-carbon-900 py-20 lg:py-28 border-b border-white/10"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeader
          index="06"
          eyebrow="Trophies & Recognition"
          title="Prizes & Certificates"
          description="Championship honours for both BGMI and Free Fire winners at Sarvodaya College, Rajkot."
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {prizes.items.map((item) => {
            const isChampion = Boolean(item.highlight);
            return (
              <div
                key={item.rank}
                className={`relative border p-6 flex flex-col justify-between gap-5 cut-tr ${
                  isChampion
                    ? "border-[#F5B041]/55 bg-carbon-950"
                    : "border-white/12 bg-carbon-950/75"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <span
                      className={`font-mono text-[11px] font-bold tracking-[0.16em] uppercase px-2.5 py-1 ${
                        isChampion
                          ? "bg-[#F5B041] text-carbon-950"
                          : item.rank === "2ND"
                          ? "bg-[#C0C7D1] text-carbon-950"
                          : item.rank === "3RD"
                          ? "bg-[#CD7F45] text-carbon-950"
                          : "border border-white/15 bg-carbon-900 text-ink-secondary"
                      }`}
                    >
                      {item.rank}
                    </span>
                    {isChampion ? (
                      <Trophy className="h-5 w-5 text-[#F5B041]" strokeWidth={1.75} />
                    ) : (
                      <Award className="h-5 w-5 text-arena-orange" strokeWidth={1.75} />
                    )}
                  </div>

                  <h3 className="mt-5 font-display text-3xl sm:text-4xl font-bold uppercase text-ink-primary">
                    {item.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-ink-secondary">
                    {item.reward}
                  </p>
                </div>

                {isChampion && (
                  <div className="border-t border-white/10 pt-4 flex items-center gap-3">
                    <img
                      src="/images/sen-trophy.png"
                      alt="SEN Battle Arena Championship Trophy"
                      width={44}
                      height={44}
                      className="h-11 w-11 object-contain"
                    />
                    <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#F5B041]">
                      Official SEN Trophy
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-6 flex items-start gap-2.5 border border-white/10 bg-carbon-950/70 px-4 py-3 text-xs text-ink-muted">
          <Info className="h-3.5 w-3.5 shrink-0 mt-0.5 text-arena-orange" strokeWidth={1.75} />
          <span>{prizes.notice}</span>
        </div>
      </div>
    </section>
  );
}
