"use client";

import { Suspense } from "react";
import { EarnView } from "@/components/earn/earn-view";

export const dynamic = "force-dynamic";

export default function EarnPage() {
  return (
    <main className="min-h-screen bg-background py-15">
      <div className="container mx-auto max-w-7xl px-4">
        <div className="mb-8">
          <Suspense
            fallback={
              <div className="h-64 rounded-[25px] bg-custom-dark p-3">
                <div className="h-full rounded-2xl bg-card loading-shimmer" />
              </div>
            }
          >
            <EarnView />
          </Suspense>
        </div>
      </div>
    </main>
  );
}
