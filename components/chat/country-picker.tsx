'use client'

import { useMemo } from 'react'
import { X } from 'lucide-react'
import { LIMITS } from '@/shared/protocol'
import { allCountries, countryFlag, countryName } from '@/lib/countries'

/** Multi-select for countries: a dropdown to add + removable chips. */
export function CountryPicker({
  id,
  label,
  value,
  onChange,
  exclude = [],
  placeholder,
}: {
  id: string
  label: string
  value: string[]
  onChange: (v: string[]) => void
  exclude?: string[]
  placeholder: string
}) {
  const options = useMemo(() => allCountries(), [])
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
        {label}
      </label>
      <select
        id={id}
        value=""
        disabled={value.length >= LIMITS.countriesMax}
        onChange={(e) => {
          const code = e.target.value
          if (code && !value.includes(code)) onChange([...value, code])
        }}
        className="h-11 border border-border bg-card px-3 font-mono text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <option value="">{placeholder}</option>
        {options
          .filter((c) => !value.includes(c.code) && !exclude.includes(c.code))
          .map((c) => (
            <option key={c.code} value={c.code}>
              {c.flag} {c.name}
            </option>
          ))}
      </select>
      {value.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {value.map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => onChange(value.filter((c) => c !== code))}
              className="inline-flex items-center gap-1 border border-border bg-card px-2 py-1 text-xs hover:border-destructive"
              aria-label={`Remove ${countryName(code)}`}
            >
              {countryFlag(code)} {countryName(code)}
              <X className="size-3" aria-hidden="true" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
