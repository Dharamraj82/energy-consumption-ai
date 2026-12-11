"use client";

import React, { useState } from "react";
import { ChevronDown } from "lucide-react";

const FAQS = [
  {
    question: "What does this website predict?",
    answer:
      "It estimates how much electricity (in kilowatts, kW) a household is likely to use during the very next hour.",
  },
  {
    question: "What information do I need to give it?",
    answer:
      "Just click 'Random Hour' to try real recorded data, move a couple of sliders, or paste 24 hourly numbers with the date and time.",
  },
  {
    question: "How accurate are the predictions?",
    answer:
      "On 5,185 real hours it had never seen before, guesses were within ±0.32 kW on average — about 13% closer than assuming next hour matches right now.",
  },
  {
    question: "Do I need an account or setup to try it?",
    answer:
      "No. Everything works right here in your browser without creating an account, logging in, or setting up anything extra.",
  },
  {
    question: "What are the model's limits?",
    answer:
      "It learned from one home in France, predicts 1 hour ahead at a time, and does not yet use outdoor weather data like temperature.",
  },
];

export default function FAQSection() {
  const [openIndex, setOpenIndex] = useState<number>(0);

  return (
    <section
      id="faq"
      className="w-full py-20 sm:py-28 px-6 sm:px-12 border-t theme-border select-none"
    >
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-12 sm:mb-14">
          <h2 className="theme-text-primary font-semibold text-3xl sm:text-4xl tracking-tight">
            Common Questions
          </h2>
        </div>

        <div className="flex flex-col gap-2.5">
          {FAQS.map((faq, i) => {
            const isOpen = openIndex === i;
            return (
              <div
                key={faq.question}
                className={`rounded-lg transition-all duration-300 ${
                  isOpen
                    ? "card-obsidian px-5 py-5 sm:px-6 sm:py-5"
                    : "card-inset px-5 py-4 hover:border-[var(--border-strong)]"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setOpenIndex(isOpen ? -1 : i)}
                  className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
                  aria-expanded={isOpen}
                >
                  <span className="text-[15px] sm:text-[16px] font-medium theme-text-primary">
                    {faq.question}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 theme-text-muted shrink-0 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      isOpen ? "rotate-180" : "rotate-0"
                    }`}
                  />
                </button>

                <div className="faq-grid" data-open={isOpen}>
                  <div className="faq-inner">
                    <p className="mt-3 pt-3 border-t theme-border theme-text-secondary text-[14px] leading-[1.65]">
                      {faq.answer}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
