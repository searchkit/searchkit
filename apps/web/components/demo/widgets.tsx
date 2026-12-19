import { useState, useSyncExternalStore } from 'react'
import {
  ClearRefinements,
  SearchBox,
  SortBy,
  useCurrentRefinements,
  useHits,
  useStats
} from 'react-instantsearch'

// Shared pieces of the live demos, built on the stock react-instantsearch widgets and hooks.
// Their look comes from styles/demo.css.

export function SearchIcon({ className = 'sk-search-icon' }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
    >
      <circle cx="13.5" cy="13.5" r="9.5" />
      <path d="M20.5 20.5 29 29" />
    </svg>
  )
}

export function DemoSearchBox({
  heading,
  placeholder
}: {
  heading: string
  placeholder: string
}) {
  return (
    <section className="sk-search sk-pad">
      <h1 className="sk-eyebrow">{heading}</h1>
      <SearchBox
        className="sk-searchbox"
        placeholder={placeholder}
        inputProps={{ 'aria-label': placeholder }}
        submitIconComponent={() => <SearchIcon />}
      />
    </section>
  )
}

const numberFormat = new Intl.NumberFormat('en-US')
export const formatNumber = (n: number) => numberFormat.format(n)

export function DemoStats({ noun }: { noun: [singular: string, plural: string] }) {
  const { nbHits, processingTimeMS } = useStats()
  return (
    <p role="status" className="sk-stats">
      <strong>
        {formatNumber(nbHits)} {nbHits === 1 ? noun[0] : noun[1]}
      </strong>{' '}
      found in {processingTimeMS}ms
    </p>
  )
}

// SortBy spreads extra props on its wrapper, so a wrapping <label> names the select.
export function SortControl({ items }: { items: { value: string; label: string }[] }) {
  return (
    <label>
      <span className="sk-visually-hidden">Sort by</span>
      <SortBy items={items} />
    </label>
  )
}

const WIDE_FILTERS = '(min-width: 821px)'

function subscribeWide(listener: () => void) {
  const query = window.matchMedia(WIDE_FILTERS)
  query.addEventListener('change', listener)
  return () => query.removeEventListener('change', listener)
}

// The filters column starts open on wide screens and closed on narrow ones (decided in CSS, so
// the server render needs no screen size); once toggled, the visitor's choice wins.
export function useFiltersPanel() {
  const [choice, setChoice] = useState<boolean | null>(null)
  const wide = useSyncExternalStore(
    subscribeWide,
    () => window.matchMedia(WIDE_FILTERS).matches,
    () => true
  )

  const expanded = choice ?? wide
  return {
    expanded,
    state: choice === null ? 'auto' : choice ? 'open' : 'closed',
    toggle: () => setChoice(!expanded)
  }
}

export function FiltersButton({
  expanded,
  onToggle
}: {
  expanded: boolean
  onToggle: () => void
}) {
  return (
    <button
      type="button"
      className="sk-button"
      aria-expanded={expanded}
      aria-controls="sk-filters"
      onClick={onToggle}
    >
      Filters
    </button>
  )
}

export function FilterGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <fieldset className="sk-group">
      <legend>{label}</legend>
      {children}
    </fieldset>
  )
}

// The current refinements as removable chips, then a "Clear all" link.
export function RefinementChips({
  labels = {},
  excludedAttributes = ['query']
}: {
  labels?: Record<string, string>
  excludedAttributes?: string[]
}) {
  const { items } = useCurrentRefinements({ excludedAttributes })
  const chips = items.flatMap((item) =>
    item.refinements.map((refinement) => ({
      key: `${item.attribute}:${refinement.operator ?? ''}:${refinement.value}`,
      label:
        refinement.type === 'numeric'
          ? `${labels[item.attribute] ?? item.label} ${refinement.label}`
          : refinement.label,
      remove: () => item.refine(refinement)
    }))
  )
  if (chips.length === 0) return null

  return (
    <div className="sk-chips">
      {chips.map((chip) => (
        <button
          key={chip.key}
          type="button"
          className="sk-chip"
          aria-label={`Remove ${chip.label}`}
          onClick={chip.remove}
        >
          {chip.label}
          <svg
            aria-hidden="true"
            width="10"
            height="10"
            viewBox="0 0 10 10"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="M1 1l8 8M9 1l-8 8" />
          </svg>
        </button>
      ))}
      <ClearRefinements
        excludedAttributes={excludedAttributes}
        translations={{ resetButtonText: 'Clear all' }}
      />
    </div>
  )
}

export function NoResults({ children }: { children?: React.ReactNode }) {
  const { results } = useHits()
  if (!results || results.nbHits > 0 || results.__isArtificial) return null
  return (
    <div className="sk-empty">
      <h2>Nothing matches that</h2>
      <p>{children ?? 'Try a shorter search, or remove a filter.'}</p>
    </div>
  )
}
