// shadcn/ui new-york-v4: calendar (react-day-picker).
import type * as React from "react"
import { DayPicker } from "react-day-picker"
import { es } from "react-day-picker/locale"
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react"
import { cn } from "@/presentation/shadcn/utils"

const flecha = "inline-flex size-11 items-center justify-center rounded-md text-foreground outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-disabled:opacity-40"

function Calendar({ className, classNames, ...props }: React.ComponentProps<typeof DayPicker>) {
  return (
    <DayPicker
      locale={es}
      showOutsideDays
      className={cn("p-2", className)}
      classNames={{
        root: "w-fit",
        months: "relative flex flex-col",
        month: "flex flex-col gap-2",
        nav: "pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between [&>button]:pointer-events-auto",
        button_previous: flecha,
        button_next: flecha,
        month_caption: "flex h-11 items-center justify-center px-11",
        dropdowns: "flex items-center gap-1 text-sm font-semibold capitalize",
        dropdown_root: "relative rounded-md border border-input has-focus:ring-[3px] has-focus:ring-ring/50",
        dropdown: "absolute inset-0 cursor-pointer opacity-0",
        caption_label: "flex h-9 items-center gap-1 px-2",
        month_grid: "border-collapse",
        weekdays: "flex",
        weekday: "w-11 text-xs font-medium text-muted-foreground sm:w-9",
        week: "mt-1 flex",
        day: "size-11 p-0 text-center text-sm tabular-nums sm:size-9",
        day_button: "size-11 rounded-md outline-none hover:bg-info-soft focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed sm:size-9",
        today: "[&>button]:border [&>button]:border-primary [&>button]:font-semibold",
        selected: "[&>button]:bg-primary [&>button]:text-primary-foreground [&>button]:hover:bg-primary",
        outside: "text-muted-foreground/70",
        disabled: "text-muted-foreground opacity-40",
        hidden: "invisible",
        ...classNames,
      }}
      components={{
        Chevron: ({ orientation }) => orientation === "left" ? <ChevronLeft aria-hidden="true" className="size-4" />
          : orientation === "right" ? <ChevronRight aria-hidden="true" className="size-4" />
            : <ChevronDown aria-hidden="true" className="size-3.5" />,
      }}
      {...props}
    />
  )
}

export { Calendar }
