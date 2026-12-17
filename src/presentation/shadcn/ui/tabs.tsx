// shadcn/ui new-york-v4: tabs.
import type * as React from "react"
import { List, Root, Trigger } from "@radix-ui/react-tabs"
import { cn } from "@/presentation/shadcn/utils"

const Tabs = Root

function TabsList({ className, ...props }: React.ComponentProps<typeof List>) {
  return <List data-slot="tabs-list" className={cn("inline-flex max-w-full gap-1 overflow-x-auto rounded-xl border border-border bg-muted p-1", className)} {...props} />
}

function TabsTrigger({ className, ...props }: React.ComponentProps<typeof Trigger>) {
  return (
    <Trigger
      data-slot="tabs-trigger"
      className={cn(
        "inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-3.5 text-sm font-medium text-muted-foreground outline-none hover:bg-card/70 hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 data-[state=active]:bg-card data-[state=active]:font-semibold data-[state=active]:text-primary data-[state=active]:shadow-sm lg:min-h-9 [&_svg]:size-4 [&_svg]:shrink-0",
        className
      )}
      {...props}
    />
  )
}

export { Tabs, TabsList, TabsTrigger }
