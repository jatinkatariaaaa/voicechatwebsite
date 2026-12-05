import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'
import { ArrowLeft, ArrowRight, Lightbulb, Mic } from 'lucide-react'
import { BlogCover } from '@/components/site/blog-cover'
import { ButtonLink, Container } from '@/components/site/ui'
import { POSTS, formatPostDate, getPost, readingMinutes, type Block } from '@/lib/blog'
import { SITE } from '@/lib/site'

export const dynamicParams = false

export function generateStaticParams() {
  return POSTS.map((post) => ({ slug: post.slug }))
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const post = getPost(slug)
  if (!post) return {}
  return {
    title: post.title,
    description: post.description,
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: {
      type: 'article',
      title: post.title,
      description: post.description,
      publishedTime: post.date,
      url: `/blog/${post.slug}`,
    },
  }
}

/** Inline formatting: **bold** and [text](href). */
function inline(text: string): ReactNode[] {
  const out: ReactNode[] = []
  const re = /\*\*(.+?)\*\*|\[(.+?)\]\((.+?)\)/g
  let last = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index))
    if (m[1]) {
      out.push(<strong key={m.index}>{m[1]}</strong>)
    } else if (m[3].startsWith('/')) {
      out.push(
        <Link key={m.index} href={m[3]}>
          {m[2]}
        </Link>,
      )
    } else {
      out.push(
        <a key={m.index} href={m[3]} target="_blank" rel="noopener noreferrer">
          {m[2]}
        </a>,
      )
    }
    last = re.lastIndex
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

function BlockView({ block }: { block: Block }) {
  switch (block.type) {
    case 'p':
      return <p>{inline(block.text)}</p>
    case 'h2':
      return <h2>{block.text}</h2>
    case 'ul':
      return (
        <ul>
          {block.items.map((item) => (
            <li key={item}>{inline(item)}</li>
          ))}
        </ul>
      )
    case 'ol':
      return (
        <ol>
          {block.items.map((item) => (
            <li key={item}>{inline(item)}</li>
          ))}
        </ol>
      )
    case 'quote':
      return <blockquote>{inline(block.text)}</blockquote>
    case 'tip':
      return (
        <aside className="mt-8! flex gap-4 rounded-2xl border border-sun/50 bg-sun/15 p-5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-sun text-navy">
            <Lightbulb className="size-4" aria-hidden="true" />
          </span>
          <div>
            <p className="font-heading font-bold text-foreground">{block.title}</p>
            <p className="mt-1! text-foreground/80">{inline(block.text)}</p>
          </div>
        </aside>
      )
  }
}

export default async function PostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const post = getPost(slug)
  if (!post) notFound()

  const others = POSTS.filter((p) => p.slug !== post.slug).slice(0, 2)
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.description,
    datePublished: post.date,
    author: { '@type': 'Organization', name: 'Voxly' },
    publisher: { '@type': 'Organization', name: 'Voxly', url: SITE.url },
    mainEntityOfPage: `${SITE.url}/blog/${post.slug}`,
  }

  return (
    <article className="pb-20 sm:pb-28">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <header className="relative -mt-16 overflow-hidden border-b border-border/70 pt-16">
        <div className="dot-grid pointer-events-none absolute inset-0 opacity-70" aria-hidden="true" />
        <Container className="relative max-w-3xl py-12 sm:py-16">
          <Link
            href="/blog"
            className="inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            All articles
          </Link>
          <p className="mt-8 flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
            <span className="font-semibold text-primary">{post.category}</span>
            <span aria-hidden="true">·</span>
            <time dateTime={post.date}>{formatPostDate(post.date)}</time>
            <span aria-hidden="true">·</span>
            <span>{readingMinutes(post)} min read</span>
          </p>
          <h1 className="mt-4 text-[2.25rem] font-extrabold leading-[1.06] tracking-[-0.03em] sm:text-5xl">{post.title}</h1>
          <p className="mt-5 text-lg leading-relaxed text-muted-foreground sm:text-xl">{post.description}</p>
          <p className="mt-6 text-sm font-medium text-foreground/70">By the Voxly team</p>
        </Container>
      </header>

      <Container className="max-w-3xl">
        <div className="mt-8 overflow-hidden rounded-[2rem] border border-border sm:mt-10">
          <BlogCover motif={post.motif} />
        </div>
        <div className="article mt-10 sm:mt-12">
          {post.body.map((block, i) => (
            <BlockView key={i} block={block} />
          ))}
        </div>

        <div className="mt-14 flex flex-col items-start gap-5 rounded-[2rem] bg-navy p-7 text-navy-foreground sm:flex-row sm:items-center sm:justify-between sm:p-9">
          <div>
            <p className="font-heading text-2xl font-bold text-white">Try it on a real call.</p>
            <p className="mt-1 text-navy-foreground/70">Free, anonymous, and no sign-up.</p>
          </div>
          <ButtonLink href="/chat?mode=voice" size="lg">
            <Mic aria-hidden="true" />
            Start talking
          </ButtonLink>
        </div>
      </Container>

      <Container className="mt-20 max-w-5xl">
        <h2 className="text-2xl font-bold tracking-tight">Keep reading</h2>
        <ul className="mt-6 grid gap-6 sm:grid-cols-2">
          {others.map((p) => (
            <li key={p.slug}>
              <Link
                href={`/blog/${p.slug}`}
                className="group flex h-full flex-col overflow-hidden rounded-[2rem] border border-border bg-card shadow-soft transition-shadow hover:shadow-lift"
              >
                <BlogCover motif={p.motif} />
                <div className="flex flex-1 flex-col p-6">
                  <span className="text-sm font-semibold text-primary">{p.category}</span>
                  <span className="mt-2 font-heading text-lg font-bold leading-snug">{p.title}</span>
                  <span className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-primary">
                    Read
                    <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </article>
  )
}
