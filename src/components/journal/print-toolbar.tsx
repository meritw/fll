"use client";

import Link from "next/link";
import { ArrowLeft, Printer } from "lucide-react";
import { useEffect } from "react";

export function PrintToolbar() {
  useEffect(() => {
    // A client-side navigation never fires `load`, so wait on the images themselves.
    let cancelled = false;
    const loading = [...document.images]
      .filter((image) => !image.complete)
      .map(
        (image) =>
          new Promise((resolve) => {
            image.addEventListener("load", resolve, { once: true });
            image.addEventListener("error", resolve, { once: true });
          }),
      );
    void Promise.all([document.fonts.ready, ...loading]).then(() => {
      if (!cancelled) window.print();
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="mx-auto flex w-full max-w-[8.5in] flex-wrap items-center gap-3 print:hidden">
      <Link
        href="/journal"
        className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-muted px-4 text-base font-medium hover:bg-foreground/10"
      >
        <ArrowLeft className="size-5" aria-hidden />
        Back to journal
      </Link>
      <button
        type="button"
        onClick={() => window.print()}
        className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 text-base font-semibold text-primary-foreground hover:bg-primary/90"
      >
        <Printer className="size-5" aria-hidden />
        Save as PDF
      </button>
      <p className="text-base text-muted-foreground">In the print window, choose Save as PDF.</p>
    </div>
  );
}
