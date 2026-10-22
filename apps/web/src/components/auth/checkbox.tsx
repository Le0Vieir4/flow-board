import type { InputHTMLAttributes, ReactNode } from "react";
import { Icons, cn } from "@flow/ui";

interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  children: ReactNode;
}

export function Checkbox({ children, className, ...props }: CheckboxProps) {
  return (
    <label
      className={cn(
        "flex items-start gap-2 text-label text-muted leading-normal cursor-pointer",
        className
      )}
    >
      <span className="relative mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center">
        <input
          type="checkbox"
          className="peer absolute inset-0 h-4 w-4 cursor-pointer appearance-none rounded-[4px] border border-line bg-field transition-colors duration-150 checked:border-primary checked:bg-primary aria-invalid:border-error/60 disabled:cursor-not-allowed disabled:opacity-50"
          {...props}
        />
        <Icons.CheckIcon
          className="pointer-events-none relative h-3 w-3 text-white opacity-0 transition-opacity duration-150 peer-checked:opacity-100"
          strokeWidth={3}
        />
      </span>
      <span>{children}</span>
    </label>
  );
}
