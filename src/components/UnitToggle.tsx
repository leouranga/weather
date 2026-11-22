"use client";

import type { TemperatureUnit } from "@/domain/types";
import { usePreferences } from "@/hooks/usePreferences";

const OPTIONS: Array<{ value: TemperatureUnit; label: string }> = [
  { value: "celsius", label: "°C" },
  { value: "fahrenheit", label: "°F" },
];

export function UnitToggle() {
  const { unit, setUnit } = usePreferences();
  return (
    <div
      role="group"
      aria-label="Temperature unit"
      className="inline-flex rounded-full bg-white p-0.5 shadow-sm ring-1 ring-slate-200"
    >
      {OPTIONS.map((option) => {
        const active = unit === option.value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => setUnit(option.value)}
            className={`rounded-full px-3 py-1 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 ${
              active ? "bg-sky-600 text-white" : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
