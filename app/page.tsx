import { SiteHeader } from '@/components/landing/site-header'
import { Hero } from '@/components/landing/hero'
import { ModesSection } from '@/components/landing/modes-section'
import { FeaturesSection } from '@/components/landing/features-section'
import { FaqSection } from '@/components/landing/faq-section'
import { FinalCta, SiteFooter } from '@/components/landing/site-footer'

export default function HomePage() {
  return (
    <>
      <SiteHeader />
      <main>
        <Hero />
        <ModesSection />
        <FeaturesSection />
        <FaqSection />
        <FinalCta />
      </main>
      <SiteFooter />
    </>
  )
}
