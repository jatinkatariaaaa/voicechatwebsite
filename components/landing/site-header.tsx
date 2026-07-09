import Link from 'next/link'
import { AudioLines } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 border-b border-border/60 bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 md:px-6">
        <Link href="/" className="flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary">
            <AudioLines className="size-5 text-primary-foreground" aria-hidden="true" />
          </span>
          <span className="font-heading text-xl font-bold tracking-tight">Voxly</span>
        </Link>
        <nav className="hidden items-center gap-6 md:flex" aria-label="Main navigation">
          <a href="#modes" className="text-sm text-muted-foreground transition-colors hover:text-foreground">
            Chat Modes
          </a>
          <a href="#features" className="text-sm text-muted-foreground transition-colors hover:text-foreground">
            Features
          </a>
          <a href="#faq" className="text-sm text-muted-foreground transition-colors hover:text-foreground">
            FAQ
          </a>
        </nav>
        <Button asChild size="sm" className="font-semibold">
          <Link href="/chat">Start Chatting</Link>
        </Button>
      </div>
    </header>
  )
}
