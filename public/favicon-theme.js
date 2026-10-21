(() => {
  if (typeof window.matchMedia !== 'function') return;

  const preference = window.matchMedia('(prefers-color-scheme: dark)');

  function updateFavicon() {
    const current = document.getElementById('app-favicon');
    if (!current) return;

    const filename = preference.matches ? 'favicon-white.png' : 'favicon.png';
    const href = new URL(`${filename}?v=2`, current.href).href;
    if (current.href === href) return;

    // Replacing the link also prompts browsers to refresh the tab icon.
    const replacement = current.cloneNode();
    replacement.href = href;
    current.replaceWith(replacement);
  }

  updateFavicon();
  preference.addEventListener('change', updateFavicon);
})();
