import { useRef, type KeyboardEventHandler } from 'react'
import { X } from 'lucide-react'

/** Text search field with an in-input clear badge (Members / Admin member lookup). */
export function ClearableSearchInput({
  value,
  onChange,
  onClear,
  placeholder,
  onKeyDown,
  className = '',
}: {
  value: string
  onChange: (value: string) => void
  /** Clears query + related results state; focus returns to the input after. */
  onClear: () => void
  placeholder?: string
  onKeyDown?: KeyboardEventHandler<HTMLInputElement>
  className?: string
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const showClear = value.length > 0

  return (
    <div className={`relative ${className}`}>
      <input
        ref={inputRef}
        type="search"
        value={value}
        onChange={e => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        className="w-full text-sm border border-stone-300 dark:border-stone-700 rounded-lg pl-3 pr-10 py-1.5 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-200 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden"
      />
      {showClear && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            onClear()
            requestAnimationFrame(() => inputRef.current?.focus())
          }}
          className="absolute right-0.5 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-md text-stone-400 hover:text-stone-600 dark:text-stone-500 dark:hover:text-stone-300 transition-colors"
        >
          <X className="w-3.5 h-3.5" strokeWidth={2.5} aria-hidden />
        </button>
      )}
    </div>
  )
}
