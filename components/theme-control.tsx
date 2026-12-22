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

  function selectTheme(next: ThemeChoice) {
    setTheme(next);
    applyTheme(next);
  }

  return (
    <div
      className="inline-flex h-8 items-center rounded border border-line bg-surface p-0.5"
      role="group"
      aria-label="Theme mode"
    >
      {choices.map((choice) => (
        <button
          key={choice}
          type="button"
          onClick={() => selectTheme(choice)}
          aria-pressed={theme === choice}
          className={`h-full rounded px-2 text-xs capitalize transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent ${
            theme === choice ? "bg-raised text-fg" : "text-fg-muted hover:text-fg"
          }`}
        >
          {choice}
        </button>
      ))}
    </div>
  );
}
