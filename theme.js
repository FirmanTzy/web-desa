(() => {
  const storageKey = "kunjorowesi-theme";
  const root = document.documentElement;
  const themeColor = document.querySelector('meta[name="theme-color"]');
  const systemTheme = window.matchMedia("(prefers-color-scheme: dark)");
  let savedTheme = null;

  try {
    const storedTheme = window.localStorage.getItem(storageKey);
    if (storedTheme === "light" || storedTheme === "dark") savedTheme = storedTheme;
  } catch {
    savedTheme = null;
  }

  const applyTheme = (theme) => {
    root.dataset.theme = theme;
    if (themeColor) themeColor.setAttribute("content", theme === "dark" ? "#151d18" : "#183d2d");

    document.querySelectorAll("[data-theme-toggle]").forEach((button) => {
      button.setAttribute("aria-pressed", String(theme === "dark"));
      button.setAttribute("aria-label", theme === "dark" ? "Aktifkan mode terang" : "Aktifkan mode gelap");
      button.setAttribute("title", theme === "dark" ? "Aktifkan mode terang" : "Aktifkan mode gelap");
    });
  };

  applyTheme(savedTheme || (systemTheme.matches ? "dark" : "light"));

  const bindThemeToggles = () => {
    applyTheme(root.dataset.theme);
    document.querySelectorAll("[data-theme-toggle]").forEach((button) => {
      button.addEventListener("click", () => {
        const theme = root.dataset.theme === "dark" ? "light" : "dark";
        savedTheme = theme;
        try {
          window.localStorage.setItem(storageKey, theme);
        } catch {
          savedTheme = theme;
        }
        applyTheme(theme);
      });
    });
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindThemeToggles, { once: true });
  } else {
    bindThemeToggles();
  }

  systemTheme.addEventListener("change", (event) => {
    if (!savedTheme) applyTheme(event.matches ? "dark" : "light");
  });
})();
