"use client";
import { RouteError } from "@/components/suite/route-error";

export default function Error({ reset }: { reset: () => void }) {
  return <RouteError reset={reset} crm />;
}
