import type { ReactNode } from "react";
import { DevModeFrame } from "./frame";

export const dynamic = "force-dynamic";

export default function Layout({ children }: { children: ReactNode }) {
  return <DevModeFrame>{children}</DevModeFrame>;
}
