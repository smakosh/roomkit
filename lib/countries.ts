export interface Country {
  code: string
  lang: string
  label: string
  currency: string
  flag: string
}

export const COUNTRIES: Country[] = [
  {
    code: "us",
    lang: "en",
    label: "United States",
    currency: "USD",
    flag: "🇺🇸",
  },
  { code: "ca", lang: "en", label: "Canada", currency: "CAD", flag: "🇨🇦" },
  { code: "mx", lang: "es", label: "Mexico", currency: "MXN", flag: "🇲🇽" },
  {
    code: "gb",
    lang: "en",
    label: "United Kingdom",
    currency: "GBP",
    flag: "🇬🇧",
  },
  { code: "ie", lang: "en", label: "Ireland", currency: "EUR", flag: "🇮🇪" },
  { code: "de", lang: "de", label: "Germany", currency: "EUR", flag: "🇩🇪" },
  { code: "fr", lang: "fr", label: "France", currency: "EUR", flag: "🇫🇷" },
  { code: "es", lang: "es", label: "Spain", currency: "EUR", flag: "🇪🇸" },
  { code: "it", lang: "it", label: "Italy", currency: "EUR", flag: "🇮🇹" },
  { code: "pt", lang: "pt", label: "Portugal", currency: "EUR", flag: "🇵🇹" },
  { code: "nl", lang: "nl", label: "Netherlands", currency: "EUR", flag: "🇳🇱" },
  { code: "be", lang: "fr", label: "Belgium", currency: "EUR", flag: "🇧🇪" },
  { code: "at", lang: "de", label: "Austria", currency: "EUR", flag: "🇦🇹" },
  { code: "ch", lang: "de", label: "Switzerland", currency: "CHF", flag: "🇨🇭" },
  { code: "se", lang: "sv", label: "Sweden", currency: "SEK", flag: "🇸🇪" },
  { code: "no", lang: "no", label: "Norway", currency: "NOK", flag: "🇳🇴" },
  { code: "dk", lang: "da", label: "Denmark", currency: "DKK", flag: "🇩🇰" },
  { code: "fi", lang: "fi", label: "Finland", currency: "EUR", flag: "🇫🇮" },
  { code: "pl", lang: "pl", label: "Poland", currency: "PLN", flag: "🇵🇱" },
  { code: "cz", lang: "cs", label: "Czechia", currency: "CZK", flag: "🇨🇿" },
  { code: "ma", lang: "fr", label: "Morocco", currency: "MAD", flag: "🇲🇦" },
  { code: "eg", lang: "en", label: "Egypt", currency: "EGP", flag: "🇪🇬" },
  {
    code: "ae",
    lang: "en",
    label: "United Arab Emirates",
    currency: "AED",
    flag: "🇦🇪",
  },
  {
    code: "sa",
    lang: "en",
    label: "Saudi Arabia",
    currency: "SAR",
    flag: "🇸🇦",
  },
  { code: "in", lang: "en", label: "India", currency: "INR", flag: "🇮🇳" },
  { code: "jp", lang: "ja", label: "Japan", currency: "JPY", flag: "🇯🇵" },
  { code: "kr", lang: "ko", label: "South Korea", currency: "KRW", flag: "🇰🇷" },
  { code: "au", lang: "en", label: "Australia", currency: "AUD", flag: "🇦🇺" },
]

export const DEFAULT_COUNTRY = "us"
export const COUNTRY_COOKIE = "roomkit_country"
export const COUNTRY_CODES = COUNTRIES.map((c) => c.code)
export const countryOf = (code: string | null | undefined) =>
  COUNTRIES.find((c) => c.code === code) ?? COUNTRIES[0]

export const formatMoney = (amount: number, currency: string) =>
  new Intl.NumberFormat("en", {
    style: "currency",
    currency,
    maximumFractionDigits: ["JPY", "KRW"].includes(currency) ? 0 : 0,
  }).format(amount)
