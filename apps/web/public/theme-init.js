(function () {
  try {
    var theme = localStorage.getItem('kitolune.theme');
    if (theme === 'light' || theme === 'dark') document.documentElement.dataset.theme = theme;
  } catch {
    // Storage can be unavailable in private modes; the system theme applies.
  }
})();
