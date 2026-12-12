import { Check } from "lucide-react";
import { cn } from "@/lib/cn";

export function CheckList({
  items,
  className,
  inverted = false,
}: {
  items: readonly string[];
  className?: string;
  inverted?: boolean;
}) {
  return (
    <ul className={cn("space-y-3", className)}>
      {items.map((item) => (
        <li key={item} className="flex gap-3">
          <Check
            aria-hidden="true"
            className={cn(
              "mt-1 size-5 shrink-0",
              inverted ? "text-accent-300" : "text-primary-600",
            )}
            strokeWidth={2.25}
          />
          <span className={inverted ? "text-primary-50" : "text-secondary-800"}>
            {item}
          </span>
        </li>
      ))}
    </ul>
  );
}
