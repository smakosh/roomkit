export const THEME_COOKIE = "theme"

// Runs before the first paint, so a page built ahead of time opens in the right colours.
export const PAINT_THEME = `if(/(?:^|; )${THEME_COOKIE}=dark/.test(document.cookie)){var d=document.documentElement;d.classList.add("dark");d.style.colorScheme="dark"}`
