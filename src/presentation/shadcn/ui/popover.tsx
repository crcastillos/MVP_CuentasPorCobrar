// shadcn/ui new-york-v4: popover. `container` permite montarlo dentro de un diálogo propio.
import type * as React from "react"
import { cn } from "@/presentation/shadcn/utils"
import { Anchor, Content, Portal, Root, Trigger } from "@radix-ui/react-popover"

function Popover(props: React.ComponentProps<typeof Root>) {
  return <Root data-slot="popover" {...props} />
}

function PopoverTrigger(props: React.ComponentProps<typeof Trigger>) {
  return <Trigger data-slot="popover-trigger" {...props} />
}

function PopoverAnchor(props: React.ComponentProps<typeof Anchor>) {
  return <Anchor data-slot="popover-anchor" {...props} />
}

function PopoverContent({
  className,
  align = "center",
  sideOffset = 4,
  container,
  ...props
}: React.ComponentProps<typeof Content> & { container?: HTMLElement | null }) {
  return (
    <Portal container={container}>
      <Content
        data-slot="popover-content"
        align={align}
        sideOffset={sideOffset}
        className={cn("z-[80] w-72 rounded-lg border border-border bg-card p-4 text-foreground shadow-lg outline-hidden", className)}
        {...props}
      />
    </Portal>
  )
}

export { Popover, PopoverTrigger, PopoverAnchor, PopoverContent }
