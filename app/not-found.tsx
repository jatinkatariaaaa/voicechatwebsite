import type { Metadata } from 'next'
import { ArrowLeft, Mic } from 'lucide-react'
import { Footer } from '@/components/site/footer'
import { Navbar } from '@/components/site/navbar'
import { ButtonLink, Container } from '@/components/site/ui'

export const metadata: Metadata = {
  title: 'Page not found',
  robots: { index: false },
}

export default function NotFound() {
  return (
    <>
      <Navbar />
      <main id="main" className="relative overflow-hidden">
        <div className="dot-grid pointer-events-none absolute inset-0" aria-hidden="true" />
        <Container className="relative flex min-h-[70vh] flex-col items-center justify-center py-20 text-center">
          <div className="flex h-16 items-center gap-1.5" aria-hidden="true">
            {[20, 36, 12, 6, 4, 4, 4, 6, 4].map((h, i) => (
              <span
                key={i}
                className={i < 3 ? 'w-2.5 rounded-full bg-primary' : 'w-2.5 rounded-full bg-border'}
                style={{ height: `${h * 1.6}px` }}
              />
            ))}
          </div>
          <p className="mt-8 font-heading text-sm font-bold uppercase tracking-[0.2em] text-primary">Error 404</p>
          <h1 className="mt-3 max-w-xl text-5xl font-extrabold leading-[1.02] tracking-[-0.035em] sm:text-6xl">
            This line went quiet.
          </h1>
          <p className="mt-5 max-w-md text-lg leading-relaxed text-muted-foreground">
            The page you’re looking for doesn’t exist or has moved. Plenty of people to talk to, though.
          </p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href="/chat" size="lg">
              <Mic aria-hidden="true" />
              Start talking
            </ButtonLink>
            <ButtonLink href="/" size="lg" variant="secondary">
              <ArrowLeft aria-hidden="true" />
              Back to home
            </ButtonLink>
          </div>
        </Container>
      </main>
      <Footer />
    </>
  )
}
