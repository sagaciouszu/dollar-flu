import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva } from "class-variance-authority";
import { cn } from "@/lib/utils";

const bracketButtonVariants = cva(
  "hud-title inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/60 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        solid: "bg-primary text-primary-foreground hover:bg-primary/85",
        ghost: "text-foreground hover:text-primary",
        bracket: "shd-bracket text-foreground hover:text-primary",
      },
      size: {
        sm: "h-7 gap-1 px-2 text-xs",
        md: "h-9 px-3 text-sm",
      },
    },
    defaultVariants: {
      variant: "ghost",
      size: "md",
    },
  },
);

export type BracketButtonProps = React.ComponentProps<"button"> & {
  variant?: "solid" | "ghost" | "bracket";
  size?: "sm" | "md";
};

/**
 * The kit button family on the Base UI Button primitive. `solid` is the
 * only filled variant - the one orange action; `ghost` and `bracket` are
 * text/outline only and never carry the fill. State rides on data
 * attributes (data-variant / data-size), never JS-driven classes.
 */
export function BracketButton({
  variant = "ghost",
  size = "md",
  className,
  ...props
}: BracketButtonProps) {
  return (
    <ButtonPrimitive
      data-variant={variant}
      data-size={size}
      className={cn(bracketButtonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { bracketButtonVariants };
