// Same rule as ThemeService.loadTheme(); kept separate so it runs before the bundle.
(function () {
  var saved = null;
  try {
    saved = localStorage.getItem('portfolio_admin_theme');
  } catch (e) {
    /* storage blocked: fall back to the system theme */
  }
  var theme =
    saved === 'light' || saved === 'dark'
      ? saved
      : matchMedia('(prefers-color-scheme: light)').matches
        ? 'light'
        : 'dark';
  document.documentElement.classList.remove('light', 'dark');
  document.documentElement.classList.add(theme);
})();
