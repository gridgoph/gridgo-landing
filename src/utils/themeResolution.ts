/**
 * Which theme the site is in, and how it is put on the page. One place for
 * both, used twice: vite.config.ts writes these two functions' source into
 * index.html as an inline script, so the theme is on <html> before anything
 * paints, and useTheme calls them for everything after that.
 *
 * Because their text is inlined, each function must stand alone: no imports,
 * and nothing referenced from outside its own body.
 */

/**
 * True for dark. The visitor's own choice (the `theme` key the toggle saves)
 * wins; with none, the system's light or dark setting decides. Dark is the
 * answer when neither can be read: storage can throw (private windows,
 * webviews), and there is no window at all while the legal pages prerender.
 */
export function resolveTheme(): boolean {
  let saved: string | null = null;
  try {
    saved = window.localStorage.getItem('theme');
  } catch {
    // Storage is blocked; the system setting still applies.
  }
  if (saved === 'dark') return true;
  if (saved === 'light') return false;
  try {
    // Asked as "light?" so a browser that cannot answer keeps GRIDGO's dark default.
    return !window.matchMedia('(prefers-color-scheme: light)').matches;
  } catch {
    return true;
  }
}

/**
 * Puts a theme on the document: the `dark` class every `dark:` style keys on,
 * and the page colour behind everything. <html> takes the colour as well as
 * <body>, because the inline script runs before <body> exists.
 */
export function paintTheme(dark: boolean): void {
  const root = document.documentElement;
  const colour = dark ? '#000' : '#fff';
  root.classList.toggle('dark', dark);
  root.style.backgroundColor = colour;
  if (document.body) document.body.style.backgroundColor = colour;
}
