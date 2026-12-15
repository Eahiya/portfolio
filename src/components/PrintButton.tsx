"use client";

/** Opens the browser's print dialog, where "Save as PDF" gives a one-page summary. */
export function PrintButton({ className }: { className?: string }) {
  return (
    <button type="button" onClick={() => window.print()} className={className}>
      Print / save as PDF
    </button>
  );
}
