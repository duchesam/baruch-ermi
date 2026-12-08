import { useState } from "react";

export default function WorkspaceNav() {
  const [menuOpen, setMenuOpen] = useState(false);

  async function logout() {
    await fetch("/api/auth/sign-out", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
    window.location.assign("/sign-in");
  }

  function closeMenu() {
    setMenuOpen(false);
  }

  return (
    <div className="workspace-shell">
      <nav className="wrap workspace-nav" aria-label="Company workspace">
        <strong>Baruch-Ermi Workspace</strong>
        <button
          className="workspace-menu-toggle"
          type="button"
          aria-expanded={menuOpen}
          aria-controls="workspace-links"
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? "Close menu" : "Menu"}
        </button>
        <div
          className={`workspace-links${menuOpen ? " is-open" : ""}`}
          id="workspace-links"
        >
          <a href="/portal" onClick={closeMenu}>Overview</a>
          <a href="/operations" onClick={closeMenu}>Operations</a>
          <a href="/lead-automation" onClick={closeMenu}>Probate Automation</a>
          <a href="/lead-desk" onClick={closeMenu}>Lead Desk</a>
          <a href="/creative-financing" onClick={closeMenu}>Creative Financing</a>
          <a href="/" onClick={closeMenu}>Company website</a>
          <button onClick={logout}>Sign out</button>
        </div>
      </nav>
    </div>
  );
}
