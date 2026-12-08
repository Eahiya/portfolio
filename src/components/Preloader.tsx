"use client";

import { useSyncExternalStore } from "react";
import { NumberPreloader } from "./NumberPreloader";
import { TracePreloader } from "./TracePreloader";

const noop = () => () => {};
const wantsTrace = () => new URLSearchParams(window.location.search).get("loader") === "trace";

/** The "13" preloader, or the telemetry trace with ?loader=trace (for comparing the two). */
export function Preloader() {
  const trace = useSyncExternalStore(noop, wantsTrace, () => false);
  return trace ? <TracePreloader /> : <NumberPreloader />;
}
