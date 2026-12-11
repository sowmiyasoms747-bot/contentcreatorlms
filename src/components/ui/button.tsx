import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cn } from '@/utils/cn';
import { Tooltip } from './tooltip';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-ctl text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-55 aria-disabled:cursor-not-allowed aria-disabled:opacity-55 [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary: 'bg-primary text-white hover:bg-primary-hover',
        secondary: 'border border-line bg-surface text-primary hover:bg-primary-soft',
        destructive: 'bg-error text-white hover:bg-[#A31F25]',
        'destructive-outline': 'border border-error/40 bg-surface text-error hover:bg-error-soft',
        ghost: 'text-primary hover:bg-primary-soft',
        subtle: 'text-ink hover:bg-neutral-soft',
        link: 'h-auto px-0 text-primary underline-offset-4 hover:underline',
      },
      size: {
        sm: 'h-8 px-3 text-[13px]',
        md: 'h-10 px-4',
        lg: 'h-11 px-5 text-[15px]',
        icon: 'h-10 w-10 p-0',
        'icon-sm': 'h-8 w-8 p-0',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
  /** When set the button is disabled and the reason shows in a tooltip and to screen readers. */
  disabledReason?: string | null;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild, loading, disabled, disabledReason, children, type, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    const isDisabled = !!disabled || !!loading || !!disabledReason;
    const btn = (
      <Comp
        ref={ref}
        type={asChild ? undefined : (type ?? 'button')}
        className={cn(buttonVariants({ variant, size }), className)}
        // aria-disabled (not disabled) keeps the button focusable so the tooltip reason is reachable by keyboard.
        disabled={disabledReason ? undefined : isDisabled}
        aria-disabled={disabledReason ? true : undefined}
        aria-busy={loading || undefined}
        title={undefined}
        {...props}
        onClick={disabledReason ? (e) => e.preventDefault() : props.onClick}
      >
        {asChild ? (
          children
        ) : (
          <>
            {loading && <Loader2 className="animate-spin" aria-hidden />}
            {children}
            {disabledReason && <span className="sr-only">. Unavailable: {disabledReason}</span>}
          </>
        )}
      </Comp>
    );
    return disabledReason ? <Tooltip content={disabledReason}>{btn}</Tooltip> : btn;
  },
);
Button.displayName = 'Button';
export { buttonVariants };
