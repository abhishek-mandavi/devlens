"use client";

import { useSyncExternalStore } from "react";

type ThemeChoice = "system" | "light" | "dark";
const choices: ThemeChoice[] = ["system", "light", "dark"];
const themeChangeEvent = "devlens-theme-change";

function readStoredTheme(): ThemeChoice {
  try {
    const saved = localStorage.getItem("devlens-theme");
    return saved === "light" || saved === "dark" ? saved : "system";
  } catch {
    return "system";
  }
}

function readTheme(): ThemeChoice {
  const theme = document.documentElement.dataset.theme;
  return theme === "light" || theme === "dark" ? theme : "system";
}

function applyTheme(theme: ThemeChoice) {
  document.documentElement.dataset.theme = theme;
  try {
    if (theme === "system") localStorage.removeItem("devlens-theme");
    else localStorage.setItem("devlens-theme", theme);
  } catch {
    // The selected theme still applies to this page when storage is unavailable.
  }
}

function subscribe(onChange: () => void) {
  const handleStorage = () => {
    applyTheme(readStoredTheme());
    onChange();
  };
  document.addEventListener(themeChangeEvent, onChange);
  window.addEventListener("storage", handleStorage);
  return () => {
    document.removeEventListener(themeChangeEvent, onChange);
    window.removeEventListener("storage", handleStorage);
  };
}

export function ThemeControl() {
  const theme = useSyncExternalStore(subscribe, readTheme, () => "system");

  function selectTheme(next: ThemeChoice) {
    applyTheme(next);
    document.dispatchEvent(new Event(themeChangeEvent));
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
