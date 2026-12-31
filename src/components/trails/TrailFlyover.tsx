import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { trailPaths } from '../../data/trailPaths'
import type { Trail } from '../../types/trails'

const VIEWER_ORIGIN = 'https://play.latlas.lol'
const LILY_MOUNTAIN = 165

type FlightTrail = Pick<Trail, 'wksiteId' | 'name' | 'area' | 'lengthMiles'>

export function TrailFlyover({ trail }: { trail: FlightTrail }) {
  const [open, setOpen] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)

  // Only this single-segment route has been checked against the viewer's terrain.
  if (trail.wksiteId !== LILY_MOUNTAIN) return null
  const paths = trailPaths[trail.wksiteId]
  if (paths?.length !== 1 || paths[0].length < 2) return null

  return (
    <>
      {/* Extra padding keeps the overlapping NEW pill inside this wrap item on narrow phones. */}
      <span className="relative inline-flex shrink-0 pt-1.5 pr-2 -mt-1.5">
        <button
          type="button"
          aria-haspopup="dialog"
          aria-label="Balloon ride, new"
          onClick={() => {
            dialog.current?.showModal()
            setOpen(true)
          }}
          className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-md bg-stone-50 dark:bg-stone-800 text-stone-600 dark:text-stone-300 border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-700 transition-colors"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="w-3.5 h-3.5 text-red-600 dark:text-red-400" fill="currentColor">
            <path d="M12 1a8 8 0 0 0-8 8c0 3 3 6.5 5 9h6c2-2.5 5-6 5-9a8 8 0 0 0-8-8ZM9 19.5h6l-.5 3h-5z" />
            <path d="M12 2q-6 6-1 15m1-15q6 6 1 15" fill="none" stroke="white" strokeWidth="1.5" />
          </svg>
          Balloon ride
        </button>
        <span
          aria-hidden="true"
          className="pwv-new-badge pointer-events-none absolute top-0 right-0 z-10 inline-flex items-center rounded-full bg-orange-500 px-1.5 py-px text-[9px] font-bold leading-none tracking-wider text-stone-950 shadow-sm ring-2 ring-white dark:bg-orange-400 dark:text-stone-950 dark:ring-stone-900"
        >
          NEW
        </span>
      </span>
      <dialog
        ref={dialog}
        aria-label={`${trail.name} balloon ride`}
        onClose={() => setOpen(false)}
        className="m-auto w-[96vw] max-w-6xl h-[90dvh] rounded-2xl bg-white dark:bg-stone-900 shadow-xl backdrop:bg-black/50 backdrop:backdrop-blur-sm"
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between px-4 py-3 border-b border-stone-200 dark:border-stone-800">
            <span className="text-sm font-semibold text-stone-900 dark:text-stone-100">{trail.name} · Balloon ride</span>
            <button
              type="button"
              aria-label="Close balloon ride"
              onClick={() => dialog.current?.close()}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
            >
              <X className="w-5 h-5" strokeWidth={1.5} />
            </button>
          </div>
          {open && <FlightViewer trail={trail} coordinates={paths[0]} />}
        </div>
      </dialog>
    </>
  )
}

function FlightViewer({ trail, coordinates }: { trail: FlightTrail; coordinates: [number, number][] }) {
  const frame = useRef<HTMLIFrameElement>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')

  useEffect(() => {
    const timeout = window.setTimeout(() => setStatus('error'), 20000)
    function receive(event: MessageEvent) {
      if (event.origin !== VIEWER_ORIGIN || event.source !== frame.current?.contentWindow) return
      if (event.data === 'pwv:ready' || event.data === 'pwv:error') {
        window.clearTimeout(timeout)
        setStatus(event.data === 'pwv:ready' ? 'ready' : 'error')
      }
    }
    window.addEventListener('message', receive)
    return () => {
      window.clearTimeout(timeout)
      window.removeEventListener('message', receive)
    }
  }, [])

  function sendRoute() {
    // Only map geometry and public labels cross origins. Never send the Trail object.
    const { wksiteId, name, area, lengthMiles } = trail
    frame.current?.contentWindow?.postMessage({
      type: 'pwv:flight', wksiteId, name, area, lengthMiles, coordinates,
    }, VIEWER_ORIGIN)
  }

  return (
    <div className="relative flex-1 min-h-0">
      {status !== 'ready' && (
        <div role="status" className="absolute inset-0 flex items-center justify-center p-4 text-center text-sm text-stone-500 dark:text-stone-400">
          {status === 'loading' ? 'Loading balloon ride…' : 'The balloon ride is unavailable. Close it and try again later.'}
        </div>
      )}
      {status !== 'error' && (
        <iframe
          ref={frame}
          title={`${trail.name} 3D flyover`}
          src={`${VIEWER_ORIGIN}/pwv/ride/`}
          onLoad={sendRoute}
          allowFullScreen
          referrerPolicy="no-referrer"
          sandbox="allow-scripts allow-same-origin"
          className={`h-full w-full border-0 ${status === 'loading' ? 'invisible' : ''}`}
        />
      )}
    </div>
  )
}
