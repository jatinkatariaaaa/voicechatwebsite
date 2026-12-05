import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { BlogCover } from '@/components/site/blog-cover'
import { Container, PageHeader } from '@/components/site/ui'
import { POSTS, formatPostDate, readingMinutes, type Post } from '@/lib/blog'

export const metadata: Metadata = {
  title: 'Blog',
  description:
    'Guides to better conversations with strangers, staying safe online, practising spoken English, and how Voxly works behind the scenes.',
  alternates: { canonical: '/blog' },
}

function Meta({ post }: { post: Post }) {
  return (
    <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
      <span className="font-semibold text-primary">{post.category}</span>
      <span aria-hidden="true">·</span>
      <time dateTime={post.date}>{formatPostDate(post.date)}</time>
      <span aria-hidden="true">·</span>
      <span>{readingMinutes(post)} min read</span>
    </p>
  )
}

export default function BlogPage() {
  const [featured, ...rest] = POSTS
  return (
    <>
      <PageHeader
        eyebrow="The Voxly blog"
        title="Notes on talking to strangers."
        intro="Guides to better conversations, staying safe online, and a peek at how Voxly works under the hood."
      />

      <section className="py-16 sm:py-20">
        <Container>
          <Link
            href={`/blog/${featured.slug}`}
            className="group grid overflow-hidden rounded-[2rem] border border-border bg-card shadow-soft transition-shadow hover:shadow-lift lg:grid-cols-2"
          >
            <div className="overflow-hidden lg:min-h-80">
              <BlogCover
                motif={featured.motif}
                fill
                className="transition-transform duration-500 group-hover:scale-[1.03]"
              />
            </div>
            <div className="flex flex-col justify-center p-7 sm:p-10">
              <Meta post={featured} />
              <h2 className="mt-4 text-2xl font-bold leading-tight tracking-tight sm:text-[2rem]">{featured.title}</h2>
              <p className="mt-4 leading-relaxed text-muted-foreground">{featured.description}</p>
              <span className="mt-6 inline-flex items-center gap-2 font-semibold text-primary">
                Read the article
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
              </span>
            </div>
          </Link>

          <ul className="mt-8 grid gap-6 sm:grid-cols-2">
            {rest.map((post) => (
              <li key={post.slug}>
                <Link
                  href={`/blog/${post.slug}`}
                  className="group flex h-full flex-col overflow-hidden rounded-[2rem] border border-border bg-card shadow-soft transition-shadow hover:shadow-lift"
                >
                  <div className="overflow-hidden">
                    <BlogCover motif={post.motif} className="transition-transform duration-500 group-hover:scale-[1.03]" />
                  </div>
                  <div className="flex flex-1 flex-col p-6 sm:p-7">
                    <Meta post={post} />
                    <h2 className="mt-3 text-xl font-bold leading-snug tracking-tight">{post.title}</h2>
                    <p className="mt-3 flex-1 leading-relaxed text-muted-foreground">{post.description}</p>
                    <span className="mt-5 inline-flex items-center gap-2 font-semibold text-primary">
                      Read
                      <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </Container>
      </section>
    </>
  )
}
