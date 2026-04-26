import React from "react";
import Navbar from "../Navbar";
import PrimaryNav from "../navigation/PrimaryNav";

export default function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="app-shell">
      <Navbar />
      <PrimaryNav />
      <main className="app-main">
        <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8">{children}</div>
      </main>
    </div>
  );
}
