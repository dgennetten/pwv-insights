import { useEffect, useState } from 'react'
import { Download, X } from 'lucide-react'
import {
  dismissInstallPrompt,
  getDeferredInstallPrompt,
  isStandaloneDisplay,
  promptInstall,
  subscribeInstallPrompt,
  wasInstallPromptDismissed,
} from '../../lib/installPrompt'

export function InstallAppBanner() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const sync = () => {
      setVisible(
        !!getDeferredInstallPrompt() &&
          !wasInstallPromptDismissed() &&
          !isStandaloneDisplay(),
      )
    }
    sync()
    return subscribeInstallPrompt(sync)
  }, [])

  if (!visible) return null

  return (
    <div
      role="dialog"
      aria-labelledby="install-app-title"
      aria-describedby="install-app-desc"
      className="fixed bottom-4 left-1/2 z-[9000] w-[min(24rem,calc(100%-1.5rem))] -translate-x-1/2 rounded-xl border border-stone-200 bg-white p-3 shadow-lg dark:border-stone-700 dark:bg-stone-900"
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
          <Download className="h-4 w-4" strokeWidth={2} />
        </div>
        <div className="min-w-0 flex-1">
          <p id="install-app-title" className="text-sm font-semibold text-stone-900 dark:text-stone-100">
            Install PWV Insights
          </p>
          <p id="install-app-desc" className="mt-0.5 text-xs leading-relaxed text-stone-500 dark:text-stone-400">
            Add it to your home screen for quicker access, including offline maps and the data logger.
          </p>
          <div className="mt-2.5 flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                void promptInstall()
              }}
              className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-emerald-700"
            >
              Install app
            </button>
            <button
              type="button"
              onClick={dismissInstallPrompt}
              className="rounded-lg px-3 py-1.5 text-xs font-medium text-stone-600 transition-colors hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800"
            >
              Not now
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={dismissInstallPrompt}
          aria-label="Dismiss install prompt"
          className="rounded-md p-1 text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-600 dark:hover:bg-stone-800 dark:hover:text-stone-200"
        >
          <X className="h-4 w-4" strokeWidth={1.5} />
        </button>
      </div>
    </div>
  )
}
