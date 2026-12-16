import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getBookBySlug, getReaderGiftStatus, getReaderSession, getSavedProgress, getVisibleBooks } from '@/lib/fiammaApi'
import { getHeteronymProfileByName, matchesHeteronymName } from '@/lib/heteronyms'
import { complimentaryReaderSummary } from '@/lib/readerPolicy'
import { supabase } from '@/lib/supabase'
import type { FiammaBook } from '@/types/fiamma'
import retailData from '@/data/retail.json'

export function BookPage() {
  const { slug = '' } = useParams()
  const [book, setBook] = useState<FiammaBook | null>(null)
  const [allBooks, setAllBooks] = useState<FiammaBook[]>([])
  const [giftCreditsRemaining, setGiftCreditsRemaining] = useState<number | null>(null)
  const [giftCreditsTotal, setGiftCreditsTotal] = useState<number>(2)
  const [isUnlocked, setIsUnlocked] = useState(false)
  const [resumeChapter, setResumeChapter] = useState<number | null>(null)

  useEffect(() => {
    getBookBySlug(slug).then(setBook)
    getVisibleBooks().then(setAllBooks)
  }, [slug])

  useEffect(() => {
    let isActive = true

    const loadResumeState = async () => {
      if (!book) return
      const session = await getReaderSession().catch(() => null)
      if (!isActive || !session?.user) {
        setResumeChapter(null)
        return
      }

      const savedProgress = await getSavedProgress(book.title_id).catch(() => null)
      if (!isActive) return
      setResumeChapter(savedProgress && savedProgress > 1 ? savedProgress : null)
    }

    void loadResumeState()

    const { data: authSubscription } = supabase?.auth.onAuthStateChange(() => {
      void loadResumeState()
    }) ?? { data: { subscription: null } }

    return () => {
      isActive = false
      authSubscription.subscription?.unsubscribe()
    }
  }, [book])

  useEffect(() => {
    if (!book) return
    getReaderGiftStatus(book.title_id)
      .then((status) => {
        if (!status.isAuthenticated) {
          setGiftCreditsRemaining(null)
          setGiftCreditsTotal(2)
          setIsUnlocked(false)
          return
        }

        setGiftCreditsRemaining(status.giftCreditsRemaining)
        setGiftCreditsTotal(status.giftCreditsTotal)
        setIsUnlocked(status.isUnlocked)
      })
      .catch(() => {
        setGiftCreditsRemaining(null)
        setGiftCreditsTotal(2)
        setIsUnlocked(false)
      })
  }, [book])

  const relatedByHeteronym = useMemo(() => {
    if (!book) return []
    return allBooks.filter((candidate) => matchesHeteronymName(candidate.heteronym, book.heteronym) && candidate.slug !== book.slug)
  }, [allBooks, book])
  const authorProfile = useMemo(() => getHeteronymProfileByName(book?.heteronym), [book?.heteronym])
  const retail = book ? (retailData as Record<string, {
    links: Array<{ label: string; url: string }>
    ebook_release_date: string | null
    offer?: { GBP: number; EUR: number; USD: number }
    offer_start?: string
    offer_end?: string
  }>)[book.title_id] : undefined

  if (!book) {
    return (
      <main className="section-padding pt-32 md:pt-40">
        <p className="text-center text-gray-600">Book not found.</p>
      </main>
    )
  }

  return (
    <main className="section-padding pt-32 md:pt-40">
      <div className="mx-auto grid max-w-6xl gap-10 md:grid-cols-[320px,1fr]">
        <div>
          {book.cover_url ? (
            <img src={book.cover_url} alt={book.title} className="w-full rounded-2xl object-cover shadow-lg" />
          ) : (
            <div className="flex aspect-[2/3] items-center justify-center rounded-2xl bg-gradient-to-br from-fiamma-coral/20 to-fiamma-coral/40 text-fiamma-coral">
              Cover coming soon
            </div>
          )}
        </div>

        <div>
          <p className="mb-2 text-sm font-semibold uppercase tracking-wide text-fiamma-coral">{book.fiamma_line ?? 'Fiamma'}</p>
          <h1 className="mb-2 font-display text-5xl font-bold">{book.title}</h1>
          <p className="mb-6 text-lg text-gray-600">by {book.heteronym}</p>
          <p className="mb-8 whitespace-pre-line text-gray-700">{book.blurb_300 ?? book.blurb_short ?? 'Coming soon.'}</p>

          {book.reader_available !== false ? <>
          <p className="mb-4 text-sm text-gray-500">
            {complimentaryReaderSummary()}
          </p>

          <Link
            to={isUnlocked && resumeChapter ? `/read/${book.slug}/${resumeChapter}` : `/read/${book.slug}`}
            className="mb-8 inline-block w-full rounded-full bg-fiamma-coral px-6 py-4 text-center font-semibold text-white transition-colors hover:bg-fiamma-dark"
          >
            {isUnlocked && resumeChapter
              ? `Continue from chapter ${resumeChapter}`
              : isUnlocked
                ? 'Continue reading'
                : 'Start complimentary read'}
          </Link>

          {giftCreditsRemaining !== null ? (
            <p className="mb-8 rounded-lg border border-fiamma-coral/30 bg-fiamma-coral/10 px-4 py-3 text-sm text-fiamma-text">
              Complimentary access remaining: <span className="font-semibold">{giftCreditsRemaining}</span> of {giftCreditsTotal}
            </p>
          ) : (
            <p className="mb-8 rounded-lg border border-fiamma-coral/30 bg-fiamma-coral/10 px-4 py-3 text-sm text-fiamma-text">
              Your first two books are complimentary.
            </p>
          )}

          {giftCreditsRemaining === 0 && !isUnlocked ? (
            <p className="mb-8 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              You have used your complimentary reads. This title will be available through retail editions.
            </p>
          ) : null}

          {resumeChapter && isUnlocked ? (
            <p className="mb-8 rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm text-gray-700">
              Your last saved spot is chapter <span className="font-semibold">{resumeChapter}</span>.
            </p>
          ) : null}

          </> : null}

          {retail?.ebook_release_date ? (
            <p className="mb-6 font-semibold text-fiamma-coral">Ebook release: {new Date(`${retail.ebook_release_date}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}</p>
          ) : null}

          <section className="mb-10">
            <h2 className="mb-4 font-display text-3xl font-bold">Own it</h2>
            <div className="flex flex-wrap gap-3">
              {retail?.links.map((link) => (
                <a key={link.url} href={link.url} target="_blank" rel="noreferrer" className="rounded-full bg-fiamma-coral px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-fiamma-dark">{retail.ebook_release_date && new Date().toISOString().slice(0, 10) >= retail.ebook_release_date ? link.label.replace(" preorder", "") : link.label}</a>
              ))}
              {book.buy_url_amazon ? (
                <a
                  href={book.buy_url_amazon}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-full bg-fiamma-coral px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-fiamma-dark"
                >
                  Amazon PB
                </a>
              ) : null}
              {book.buy_url_ebook && !retail?.links.some((link) => link.url === book.buy_url_ebook) ? (
                <a
                  href={book.buy_url_ebook}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-full bg-fiamma-coral px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-fiamma-dark"
                >
                  Ebook
                </a>
              ) : null}
              {book.buy_url_audio ? (
                <a
                  href={book.buy_url_audio}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-full bg-fiamma-coral px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-fiamma-dark"
                >
                  Audio
                </a>
              ) : null}
            </div>
            {retail?.offer && retail.offer_start && retail.offer_end && new Date().toISOString().slice(0, 10) <= retail.offer_end ? (
              <p className="mt-4 text-sm text-gray-600">
                Scheduled ebook offer: £{retail.offer.GBP.toFixed(2)} / €{retail.offer.EUR.toFixed(2)} / ${retail.offer.USD.toFixed(2)}. {retail.offer_start}–{retail.offer_end}. Check the store for its current local price.
              </p>
            ) : null}
          </section>

          <section>
            <h2 className="mb-3 font-display text-2xl font-bold">About the Author</h2>
            <p className="mb-5 text-gray-700">
              {book.heteronym} writes emotionally charged romance for Fiamma readers who want heat, tension, and unforgettable characters.
            </p>

            <div className="mb-3 flex flex-wrap items-center gap-3">
              <h3 className="font-display text-xl font-bold">Also by {book.heteronym}</h3>
              {authorProfile ? (
                <Link
                  to={`/heteronyms/${authorProfile.slug}`}
                  className="text-sm font-semibold text-fiamma-coral underline-offset-4 hover:underline"
                >
                  View author page
                </Link>
              ) : null}
            </div>
            {relatedByHeteronym.length === 0 ? (
              <p className="text-gray-600">More titles coming soon.</p>
            ) : (
              <div className="flex flex-wrap gap-3">
                {relatedByHeteronym.map((related) => (
                  <Link
                    key={related.title_id}
                    to={`/books/${related.slug}`}
                    className="rounded-full border border-fiamma-coral px-4 py-2 text-sm font-semibold text-fiamma-coral hover:bg-fiamma-coral hover:text-white"
                  >
                    {related.title}
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  )
}
