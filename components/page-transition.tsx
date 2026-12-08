import { ViewTransition, type ReactNode } from "react";

/**
 * Cross-fades page content on client navigation. Updates within a page (search, realtime
 * refreshes) do not animate, so the desk never flickers while data streams in.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter="page-enter" exit="page-exit" update="none" default="none">
      {children}
    </ViewTransition>
  );
}
