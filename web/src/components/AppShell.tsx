import type { ReactNode } from "react";
import AppNav from "./AppNav";

/** Shared frame for signed-in pages: sidebar + content column. */
export default function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="app-frame">
      <AppNav />
      <main className="app-content">{children}</main>
    </div>
  );
}
