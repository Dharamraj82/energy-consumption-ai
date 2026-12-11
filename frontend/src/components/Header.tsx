"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, ChevronRight, Menu, Moon, Sun, X } from "lucide-react";
import { useTheme } from "./ThemeProvider";

const NAV_LINKS = [
  { label: "Predict", href: "/intelligence" },
  { label: "Past Data", href: "/telemetry" },
  { label: "Accuracy", href: "/evaluations" },
  { label: "About", href: "/research" },
];

const DROPDOWN_LINKS = [
  { label: "Prediction Studio", href: "/intelligence", desc: "Forecast next hour's home power" },
  { label: "Past Data Explorer", href: "/telemetry", desc: "Browse 4 years of hourly readings" },
  { label: "Accuracy & Results", href: "/evaluations", desc: "Compare model errors & charts" },
  { label: "How It Works", href: "/research", desc: "Full report, charts & limits" },
];

interface HeaderProps {
  variant?: "hero" | "page";
}

function ThemeToggleButton({ overHero = false }: { overHero?: boolean }) {
  const { theme, toggleTheme } = useTheme();
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
      title={theme === "dark" ? "Light mode" : "Dark mode"}
      className={`inline-flex items-center justify-center w-8 h-8 rounded-md border transition-all duration-200 cursor-pointer ${
        overHero
          ? "border-slate-900/20 dark:border-white/25 text-slate-800 dark:text-white/90 hover:text-slate-950 dark:hover:text-white hover:border-slate-900/40 dark:hover:border-white/50 bg-white/50 dark:bg-transparent"
          : "border-[var(--border-subtle)] text-slate-700 dark:text-white/80 hover:text-slate-950 dark:hover:text-white hover:border-[var(--border-strong)] bg-transparent"
      }`}
    >
      {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
    </button>
  );
}

export default function Header({ variant = "hero" }: HeaderProps) {
  const pathname = usePathname();
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [pillMenuOpen, setPillMenuOpen] = useState(false);

  useEffect(() => {
    let ticking = false;
    const handleScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        setIsScrolled(window.scrollY > 60);
        ticking = false;
      });
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const isActive = (href: string) => pathname === href;
  const isHero = variant === "hero";

  return (
    <>
      {/* 1. TOP HEADER — Theme-aware on both Hero and Subpages */}
      <header
        className={`w-full z-40 px-6 sm:px-12 transition-opacity duration-300 ${
          isHero
            ? `absolute top-0 left-0 right-0 pt-7 sm:pt-9 bg-transparent ${
                isScrolled ? "opacity-0 pointer-events-none" : "opacity-100"
              }`
            : "sticky top-0 py-3.5 nav-bar-clean"
        }`}
        aria-hidden={isHero && isScrolled}
      >
        <div className="max-w-[1440px] mx-auto flex items-center justify-between">
          {/* Left Navigation with smooth hover menu */}
          <nav
            className={`hidden sm:flex ${
              isHero
                ? "flex-col gap-1 items-start text-slate-700 dark:text-white/85"
                : "flex-row items-center gap-6 text-slate-600 dark:text-white/75"
            } text-[13.5px] font-medium`}
            aria-label="Primary Navigation"
          >
            <div
              className="relative"
              onMouseEnter={() => setMenuOpen(true)}
              onMouseLeave={() => setMenuOpen(false)}
            >
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                className="group flex items-center gap-1.5 hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer py-0.5"
              >
                <span className="relative">
                  Predict &amp; Explore
                  <span className="absolute left-0 -bottom-0.5 h-[1.5px] w-0 group-hover:w-full bg-slate-900 dark:bg-white transition-all duration-200" />
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 opacity-65 transition-transform duration-200 ${
                    menuOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {menuOpen && (
                <div className="absolute left-0 top-full pt-2 z-50 w-64 animate-dropdown-in">
                  <div className="nav-dropdown-panel rounded-md p-1.5 space-y-0.5">
                    {DROPDOWN_LINKS.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMenuOpen(false)}
                        className={`block px-3 py-2 rounded transition-all duration-150 ${
                          isActive(item.href)
                            ? "bg-black/[0.06] dark:bg-white/10 text-slate-950 dark:text-white"
                            : "text-slate-700 dark:text-white/80 hover:text-slate-950 dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06] hover:translate-x-0.5"
                        }`}
                      >
                        <span className="block text-[13px] font-medium">{item.label}</span>
                        <span className="block text-[11.5px] text-slate-500 dark:text-white/45 font-normal">
                          {item.desc}
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {NAV_LINKS.slice(1).map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`group relative py-0.5 hover:text-slate-950 dark:hover:text-white transition-colors ${
                  isActive(item.href)
                    ? "text-slate-950 dark:text-white font-semibold"
                    : ""
                }`}
              >
                {item.label}
                <span
                  className={`absolute left-0 -bottom-0.5 h-[1.5px] transition-all duration-200 ${
                    isActive(item.href) ? "w-full" : "w-0 group-hover:w-full"
                  } bg-slate-900 dark:bg-white`}
                />
              </Link>
            ))}
          </nav>

          {/* Mobile Menu Trigger */}
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="sm:hidden p-1.5 text-slate-800 dark:text-white/90"
            aria-label="Open menu"
          >
            <Menu className="w-6 h-6" />
          </button>

          {/* Center Brand */}
          <div className="text-center">
            <Link
              href="/"
              className="font-semibold text-[21px] sm:text-[23px] tracking-tight hover:opacity-85 transition-opacity text-slate-950 dark:text-white"
            >
              next-hour<span>.</span>
            </Link>
          </div>

          {/* Right: Theme Toggle + Primary Action */}
          <div className="flex items-center gap-2.5">
            <ThemeToggleButton overHero={isHero} />
            <Link
              href="/intelligence"
              className="group btn-primary-pill inline-flex items-center gap-2 text-[13px] font-medium pl-3.5 pr-1.5 py-1.5 rounded-md"
            >
              <span>Try Predictor</span>
              <span className="w-5 h-5 rounded btn-primary-chip flex items-center justify-center group-hover:translate-x-0.5 transition-transform">
                <ChevronRight className="w-3.5 h-3.5 stroke-[2.5]" />
              </span>
            </Link>
          </div>
        </div>
      </header>

      {/* 2. FLOATING SCROLL BAR */}
      {isHero && (
        <div
          className={`fixed top-3.5 left-0 right-0 z-50 flex justify-center px-4 transition-all duration-300 pointer-events-none ${
            isScrolled ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-4"
          }`}
        >
          <nav
            className="pointer-events-auto nav-pill-clean rounded-md px-4 py-2 flex items-center justify-between gap-6 max-w-fit mx-auto"
            aria-label="Floating Navigation"
          >
            <Link
              href="/"
              className="text-slate-950 dark:text-white font-semibold text-[17px] tracking-tight shrink-0 pr-1"
            >
              nh<span>.</span>
            </Link>

            <ul className="hidden md:flex items-center gap-5 text-[13px] font-medium text-slate-600 dark:text-white/75">
              <li
                className="relative"
                onMouseEnter={() => setPillMenuOpen(true)}
                onMouseLeave={() => setPillMenuOpen(false)}
              >
                <button
                  type="button"
                  onClick={() => setPillMenuOpen((o) => !o)}
                  className="inline-flex items-center gap-1 hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
                >
                  <span>Predict</span>
                  <ChevronDown
                    className={`w-3 h-3 opacity-65 transition-transform duration-200 ${
                      pillMenuOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {pillMenuOpen && (
                  <div className="absolute left-0 top-full pt-2.5 z-50 w-60 animate-dropdown-in">
                    <div className="nav-dropdown-panel rounded-md p-1.5 space-y-0.5">
                      {DROPDOWN_LINKS.map((item) => (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setPillMenuOpen(false)}
                          className="block px-3 py-2 rounded text-slate-700 dark:text-white/80 hover:text-slate-950 dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06] hover:translate-x-0.5 transition-all"
                        >
                          <span className="block text-[12.5px] font-medium">{item.label}</span>
                          <span className="block text-[11px] text-slate-500 dark:text-white/45 font-normal">
                            {item.desc}
                          </span>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </li>

              {NAV_LINKS.slice(1).map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={`group relative py-0.5 hover:text-slate-950 dark:hover:text-white transition-colors ${
                      isActive(item.href) ? "text-slate-950 dark:text-white font-semibold" : ""
                    }`}
                  >
                    {item.label}
                    <span className="absolute left-0 -bottom-0.5 h-[1.5px] w-0 group-hover:w-full bg-slate-900 dark:bg-white transition-all duration-200" />
                  </Link>
                </li>
              ))}
            </ul>

            <div className="flex items-center gap-2">
              <ThemeToggleButton />
              <Link
                href="/intelligence"
                className="group btn-primary-pill inline-flex items-center gap-2 text-[12.5px] font-medium pl-3 pr-1.5 py-1 rounded-md shrink-0"
              >
                <span>Try Predictor</span>
                <span className="w-5 h-5 rounded btn-primary-chip flex items-center justify-center group-hover:translate-x-0.5 transition-transform">
                  <ChevronRight className="w-3 h-3 stroke-[2.5]" />
                </span>
              </Link>

              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="md:hidden text-slate-800 dark:text-white/80 p-1"
                aria-label="Open mobile menu"
              >
                <Menu className="w-5 h-5" />
              </button>
            </div>
          </nav>
        </div>
      )}

      {/* 3. MOBILE DRAWER */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-between bg-[var(--bg-canvas)] p-6">
          <div className="flex items-center justify-between pb-5 border-b theme-border">
            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              className="text-slate-950 dark:text-white font-semibold text-[20px]"
            >
              next-hour<span>.</span>
            </Link>
            <div className="flex items-center gap-2">
              <ThemeToggleButton />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="text-slate-800 dark:text-white/80 p-2"
                aria-label="Close menu"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
          </div>

          <nav className="flex flex-col gap-4 text-lg font-medium">
            {DROPDOWN_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`py-1.5 px-2 rounded ${
                  isActive(item.href)
                    ? "text-slate-950 dark:text-white font-semibold bg-black/[0.05] dark:bg-white/[0.07]"
                    : "text-slate-600 dark:text-white/75"
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <Link
            href="/intelligence"
            onClick={() => setMobileOpen(false)}
            className="w-full btn-primary-pill flex items-center justify-center gap-2 font-semibold py-3 rounded-md"
          >
            <span>Open Prediction Studio</span>
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>
      )}
    </>
  );
}
