import React from "react";
import Header from "@/components/Header";
import HeroSection from "@/components/HeroSection";
import IntelligenceStickySection from "@/components/IntelligenceStickySection";
import KeyFeaturesSection from "@/components/KeyFeaturesSection";
import DeviceSecuritySection from "@/components/DeviceSecuritySection";
import BenefitSection from "@/components/BenefitSection";
import FAQSection from "@/components/FAQSection";
import CTAFooterSection from "@/components/CTAFooterSection";

export default function Home() {
  return (
    <div className="min-h-screen theme-canvas smoky-backdrop selection:bg-sky-500/20">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <Header variant="hero" />

      <main id="main-content">
        <HeroSection />
        <IntelligenceStickySection />
        <KeyFeaturesSection />
        <DeviceSecuritySection />
        <BenefitSection />
        <FAQSection />
        <CTAFooterSection />
      </main>
    </div>
  );
}
