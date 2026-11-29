import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn, useReduced } from "@/lib/utils"
import { Slot } from "radix-ui"

type Motion = typeof import("@/lib/motion")
let motion: Motion | null = null
let asked: Promise<Motion> | null = null
const arrived = new EventTarget()
const loadMotion = () =>
  (asked ??= import("@/lib/motion").then((m) => {
    motion = m
    arrived.dispatchEvent(new Event("change"))
    return m
  }))
const watchMotion = (f: () => void) => {
  arrived.addEventListener("change", f)
  return () => arrived.removeEventListener("change", f)
}
const useMotion = () => React.useSyncExternalStore(watchMotion, () => motion)
const DOWN = { duration: 0.12, ease: [0.23, 1, 0.32, 1] } as const
const UP = { type: "spring", duration: 0.3, bounce: 0.4 } as const
const REST = { transform: "none" }

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-sm border border-transparent bg-clip-padding text-sm font-semibold whitespace-nowrap transition-[color,background-color,border-color,text-decoration-color] duration-150 select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/85",
        outline: "border-foreground/35 bg-transparent text-foreground hover:border-foreground",
        secondary: "bg-secondary text-secondary-foreground hover:bg-accent",
        ghost: "text-foreground hover:bg-accent aria-expanded:bg-accent",
        destructive: "text-destructive hover:bg-accent",
        link: "h-auto px-0 font-semibold text-foreground underline decoration-foreground/35 underline-offset-4 hover:decoration-foreground",
      },
      size: {
        default: "h-8 gap-1.5 px-3",
        xs: "h-6 gap-1 px-2 text-xs [&_svg:not([class*='size-'])]:size-3",
        sm: "h-7 gap-1 px-2.5 text-[0.8125rem] [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-9 gap-1.5 px-4",
        icon: "size-8",
        "icon-xs": "size-6 [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-7",
        "icon-lg": "size-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  onPointerDown,
  onPointerUp,
  onPointerLeave,
  onPointerCancel,
  onKeyDown,
  onKeyUp,
  onBlur,
  style,
  ...props
}: Omit<
  React.ComponentProps<"button">,
  "onDrag" | "onDragStart" | "onDragEnd" | "onAnimationStart"
> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const still = useReduced()
  const held = React.useRef(false)
  const Comp = asChild ? Slot.Root : "button"
  const keyed = (e: React.KeyboardEvent<HTMLButtonElement>) =>
    e.key === "Enter" || (e.key === " " && e.currentTarget.tagName === "BUTTON")
  const press = (el: Element, on: boolean) => {
    if (held.current === on) return
    held.current = on
    if (still) return
    const go = (m: Motion) => {
      if (held.current === on) m.animate(el, { scale: on ? 0.97 : 1 }, on ? DOWN : UP)
    }
    if (motion) go(motion)
    else loadMotion().then(go, () => undefined)
  }

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      style={style ? { ...REST, ...style } : REST}
      onPointerDown={(e) => {
        onPointerDown?.(e)
        press(e.currentTarget, e.button === 0)
      }}
      onPointerUp={(e) => {
        onPointerUp?.(e)
        press(e.currentTarget, false)
      }}
      onPointerLeave={(e) => {
        onPointerLeave?.(e)
        press(e.currentTarget, false)
      }}
      onPointerCancel={(e) => {
        onPointerCancel?.(e)
        press(e.currentTarget, false)
      }}
      onKeyDown={(e) => {
        onKeyDown?.(e)
        if (keyed(e)) press(e.currentTarget, true)
      }}
      onKeyUp={(e) => {
        onKeyUp?.(e)
        press(e.currentTarget, false)
      }}
      onBlur={(e) => {
        onBlur?.(e)
        press(e.currentTarget, false)
      }}
      {...props}
    />
  )
}

export { Button, buttonVariants, loadMotion, useMotion }
