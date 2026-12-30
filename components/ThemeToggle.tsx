"use client";

export function ThemeToggle() {
  const toggle = () => {
    const el = document.documentElement;
    el.dataset.theme = el.dataset.theme === "dark" ? "light" : "dark";
    try { localStorage.setItem("theme", el.dataset.theme); } catch {}
  };
  return (
    <button type="button" onClick={toggle} className="border border-rule px-2.5 py-1 hover:border-accent hover:text-accent">
      <span className="dark:hidden">Koyu</span><span className="hidden dark:inline">Açık</span>
    </button>
  );
}
