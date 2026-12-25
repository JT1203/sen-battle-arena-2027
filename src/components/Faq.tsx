"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Minus } from "lucide-react";
import { EVENT_CONFIG } from "@/config/event";
import { SectionHeader } from "@/components/SectionHeader";

export function Faq() {
  const [openId, setOpenId] = useState<string>(EVENT_CONFIG.faqs[0]?.id ?? "");

  return (
    <section
      id="faq"
      className="relative bg-carbon-950 py-20 lg:py-28 border-b border-white/10"
    >
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <SectionHeader
          index="07"
          eyebrow="Common Questions"
          title="Tournament FAQ"
          description="Straight answers on individual registration, device rules, event timings, and official standings."
          align="left"
        />

        <div className="divide-y divide-white/10 border-y border-white/10">
          {EVENT_CONFIG.faqs.map((faq, idx) => {
            const isOpen = openId === faq.id;
            const panelId = `faq-panel-${faq.id}`;
            const buttonId = `faq-trigger-${faq.id}`;

            return (
              <div key={faq.id}>
                <h3>
                  <button
                    id={buttonId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenId(isOpen ? "" : faq.id)}
                    className="flex w-full items-center justify-between gap-6 py-5 sm:py-6 text-left transition-colors hover:bg-white/[0.02] px-2 sm:px-4 cursor-pointer"
                  >
                    <div className="flex items-start gap-4 min-w-0">
                      <span className="font-mono text-xs text-arena-orange tabular mt-1 shrink-0">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <div className="min-w-0">
                        <span className="block font-mono text-[10px] tracking-[0.16em] uppercase text-ink-muted mb-1">
                          {faq.category}
                        </span>
                        <span className="block text-base sm:text-lg font-medium text-ink-primary">
                          {faq.question}
                        </span>
                      </div>
                    </div>

                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center border transition-colors ${
                        isOpen
                          ? "border-arena-orange bg-arena-orange text-carbon-950"
                          : "border-white/15 bg-carbon-900 text-ink-secondary"
                      }`}
                      aria-hidden="true"
                    >
                      {isOpen ? (
                        <Minus className="h-4 w-4" strokeWidth={2} />
                      ) : (
                        <Plus className="h-4 w-4" strokeWidth={2} />
                      )}
                    </span>
                  </button>
                </h3>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      id={panelId}
                      role="region"
                      aria-labelledby={buttonId}
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden"
                    >
                      <div className="pb-6 pl-10 sm:pl-14 pr-4 sm:pr-12 text-sm sm:text-[15px] leading-relaxed text-ink-secondary">
                        {faq.answer}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
