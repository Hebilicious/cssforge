const root = document.documentElement;
const key = "cssforge-theme";

function apply(theme: string | null) {
  const scheme = theme === "light" ? "light" : "dark";
  root.dataset.theme = scheme;
  root.style.colorScheme = scheme;
}

try {
  apply(localStorage.getItem(key));
} catch {
  apply(null);
}

document.addEventListener("click", (event) => {
  if (!(event.target instanceof Element && event.target.closest("[data-theme-toggle]"))) return;
  const theme = root.dataset.theme === "dark" ? "light" : "dark";
  apply(theme);
  try {
    localStorage.setItem(key, theme);
  } catch {
    // Readers who block storage can still change the theme in this tab.
  }
});

addEventListener("storage", (event) => {
  if (event.key === key || event.key === null) apply(event.newValue);
});
