import { useCallback, useEffect, useRef, useState } from 'react'

export const captchaReloadMessage = 'Human verification failed. Please reload the page and try again.'
const scriptUrl = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

type Turnstile = {
  render: (container: HTMLElement, options: {
    sitekey: string
    size: 'flexible'
    callback: (token: string) => void
    'expired-callback': () => void
    'timeout-callback': () => void
    'error-callback': () => boolean
  }) => string
  reset: (id: string) => void
  remove: (id: string) => void
}

declare global {
  interface Window { turnstile?: Turnstile }
}

let scriptReady: Promise<Turnstile> | undefined
function loadTurnstile(): Promise<Turnstile> {
  if (window.turnstile) return Promise.resolve(window.turnstile)
  if (scriptReady) return scriptReady
  scriptReady = new Promise<Turnstile>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = scriptUrl
    script.async = true
    const timer = window.setTimeout(fail, 15000)
    function fail() {
      window.clearTimeout(timer)
      script.remove()
      scriptReady = undefined
      reject(new Error(captchaReloadMessage))
    }
    script.onerror = fail
    script.onload = () => {
      window.clearTimeout(timer)
      if (window.turnstile) resolve(window.turnstile)
      else fail()
    }
    document.head.appendChild(script)
  })
  return scriptReady
}

// No key preserves the pre-enforcement client. With a key, fail closed on the form.
export function useTurnstile(siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined) {
  const containerRef = useRef<HTMLDivElement>(null)
  const widget = useRef<{ api: Turnstile, id: string } | null>(null)
  const token = useRef<{ value: string, time: number } | null>(null)
  const idleTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const [ready, setReady] = useState(!siteKey)
  const [error, setError] = useState<string | null>(null)

  const reset = useCallback(() => {
    clearTimeout(idleTimer.current)
    token.current = null
    setReady(!siteKey)
    if (widget.current) {
      try { widget.current.api.reset(widget.current.id) }
      catch { setError(captchaReloadMessage) }
    }
  }, [siteKey])

  useEffect(() => {
    if (!siteKey) return
    let active = true
    loadTurnstile().then((api) => {
      if (!active || !containerRef.current) return
      const id = api.render(containerRef.current, {
        sitekey: siteKey,
        size: 'flexible',
        callback: (value) => {
          if (!active) return
          clearTimeout(idleTimer.current)
          token.current = { value, time: Date.now() }
          setReady(true)
          setError(null)
          // Refresh before the provider's five-minute lifetime, even on an idle form.
          idleTimer.current = setTimeout(reset, 240000)
        },
        'expired-callback': reset,
        'timeout-callback': reset,
        'error-callback': () => {
          if (active) {
            clearTimeout(idleTimer.current)
            token.current = null
            setReady(false)
            setError(captchaReloadMessage)
          }
          return true
        },
      })
      widget.current = { api, id }
    }).catch(() => { if (active) setError(captchaReloadMessage) })
    return () => {
      active = false
      clearTimeout(idleTimer.current)
      token.current = null
      if (widget.current) {
        widget.current.api.remove(widget.current.id)
        widget.current = null
      }
    }
  }, [reset, siteKey])

  const takeToken = useCallback(() => {
    if (!siteKey) return undefined
    const current = token.current
    token.current = null
    setReady(false)
    if (!current || Date.now() - current.time >= 240000) {
      reset()
      throw new Error(captchaReloadMessage)
    }
    return current.value
  }, [reset, siteKey])

  return { containerRef, ready, error, reset, takeToken }
}

export function isCaptchaError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  const { code = '', message = '' } = error as { code?: string, message?: string }
  return /captcha|human verification/i.test(`${code} ${message}`)
}
