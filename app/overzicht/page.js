"use client";

import PinGate from "@/components/PinGate";
import OverviewDashboard from "@/components/OverviewDashboard";
import { COACH_PIN } from "@/lib/constants";

export default function OverzichtPage() {
  return (
    <PinGate role="coach" pin={COACH_PIN}>
      <OverviewDashboard />
    </PinGate>
  );
}
