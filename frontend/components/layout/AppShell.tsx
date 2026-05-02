import React from "react";
import Navbar from "../Navbar";
import PrimaryNav from "../navigation/PrimaryNav";

export default function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="app-shell">
      <Navbar />
      <PrimaryNav />
      <main className="app-main">
        <div className="mx-auto w-full max-w-[1280px] px-4 pb-10 pt-7 sm:px-6 sm:pb-12 sm:pt-9">{children}</div>
      </main>
    </div>
  );
}
