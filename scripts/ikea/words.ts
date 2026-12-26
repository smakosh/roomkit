const WORDS: Record<string, string> = {
  w: "with",
  f: "for",
  mod: "modular",
  cab: "cabinet",
  comb: "combination",
  combo: "combination",
  ext: "extension",
  ut: "unit",
  dr: "door",
  drs: "doors",
  drwrs: "drawers",
  hght: "height",
  pnl: "panel",
  gls: "glass",
  glss: "glass",
  strp: "strip",
  chrcl: "charcoal",
  bbq: "barbecue",
  crn: "corner",
  bd: "bed",
  slat: "slatted",
}

const capital = (s: string) => s[0].toUpperCase() + s.slice(1)

export function plain(type: string) {
  const long = type
    .replace(/\b([wf])\//gi, "$1 ")
    .replace(/(\d)(drs|drawers)\b/g, "$1 $2")
    .replace(/\b(gls|slat)-/g, "$1 ")
    .replace(/\b[a-z]+\b/gi, (t) => {
      const word = WORDS[t.toLowerCase()]
      if (!word) return t
      return /^[A-Z]./.test(t) ? capital(word) : word
    })
    .replace(/\s*[+&]\s*/g, " and ")
  const list = /\bwith\b/.test(long) && !/outdoor|sit\/stand/.test(long)
  return (list ? long.replace(/([a-z])\/([\da-z])/gi, "$1, $2") : long)
    .replace(/\s+/g, " ")
    .trim()
}
