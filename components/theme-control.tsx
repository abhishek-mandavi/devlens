"use client";

import { useEffect, useState } from "react";

type ThemeChoice = "system" | "light" | "dark";
const choices: ThemeChoice[] = ["system", "light", "dark"];

function applyTheme(theme: ThemeChoice) {
  document.documentElement.dataset.theme = theme;
  if (theme === "system") {
    localStorage.removeItem("devlens-theme");
  } else {
    localStorage.setItem("devlens-theme", theme);
  }
}

export function ThemeControl() {
  const [theme, setTheme] = useState<ThemeChoice>("system");

  useEffect(() => {
    const saved = localStorage.getItem("devlens-theme");
    const initial: ThemeChoice = saved === "light" || saved === "dark" ? saved : "system";
    setTheme(initial);
    document.documentElement.dataset.theme = initial;
  }, []);

  function cycleTheme() {
    const next = choices[(choices.indexOf(theme) + 1) % choices.length];
    setTheme(next);
    applyTheme(next);
  }

  return (
    <button
      type="button"
      onClick={cycleTheme}
      className="inline-flex h-8 items-center gap-2 rounded border border-line bg-surface px-2.5 text-xs text-fg-muted transition-colors hover:border-accent hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      aria-label={`Theme: ${theme}. Activate to switch theme.`}
      title={`Theme: ${theme}`}
    >
      <span aria-hidden="true" className="font-mono text-sm">◐</span>
      <span className="capitalize">{theme}</span>
    </button>
  );
}
