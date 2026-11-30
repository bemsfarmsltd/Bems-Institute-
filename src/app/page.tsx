import { Suspense } from "react";
import { Navbar } from "@/components/Navbar";
import { Hero } from "@/components/Hero";
import { HomeFeaturesSection } from "@/components/home/HomeFeaturesSection";
import { HomeTutorsSection } from "@/components/home/HomeTutorsSection";
import { HomeGalleryCoursesSection } from "@/components/home/HomeGalleryCoursesSection";
import { HomeStatsSection } from "@/components/home/HomeStatsSection";
import { HowItWorksSection } from "@/components/HowItWorksSection";
import { HomePricingTableSection } from "@/components/home/HomePricingTableSection";
import { HomeUpcomingLiveSection } from "@/components/home/HomeUpcomingLiveSection";
import { HomeContactSection } from "@/components/home/HomeContactSection";
import { Footer } from "@/components/Footer";
import { AttributionCapture } from "@/components/AttributionCapture";
import { PageViewTracker } from "@/components/PageViewTracker";
import { HomeTour } from "@/components/tours/HomeTour";
import { VisitorOnly } from "@/components/VisitorOnly";

export default function Home() {
  return (
    <div className="min-h-screen bg-white text-[#24292D]">
      <Suspense fallback={null}>
        <AttributionCapture />
        <PageViewTracker page="home" />
      </Suspense>
      <VisitorOnly>
        <HomeTour />
      </VisitorOnly>
      <Navbar />
      <main>
        {/* Signed-in students get their personal panel here (Hero) and nothing else. */}
        <Hero />
        <VisitorOnly>
          <HomeFeaturesSection />
          <HomeTutorsSection />
          <HomeGalleryCoursesSection />
          <HomeStatsSection />
          <HowItWorksSection />
          <HomeUpcomingLiveSection />
          <HomePricingTableSection />
          <HomeContactSection />
        </VisitorOnly>
      </main>
      <Footer />
    </div>
  );
}
