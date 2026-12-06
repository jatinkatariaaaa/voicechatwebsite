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
      <label htmlFor={id} className="text-sm font-semibold text-foreground">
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
        className="h-12 w-full rounded-xl border border-input bg-background px-4 text-[0.98rem] outline-none transition-colors hover:border-foreground/25 focus:border-primary focus:ring-4 focus:ring-primary/15 disabled:opacity-60"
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
              className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-secondary px-3 py-1 text-sm font-medium text-secondary-foreground transition-colors hover:border-destructive/50 hover:text-destructive"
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
