import type { ReactNode } from "react";
import { Icons, cn } from "@flow/ui";

export const fieldInputClass =
  "w-full pl-10 pr-4 py-3 rounded-md border border-line bg-field text-foreground text-sm outline-none transition-colors duration-150 placeholder:text-muted-foreground focus:border-primary focus:shadow-[0_0_0_3px_rgba(79,107,255,0.18)]";

export const fieldErrorClass =
  "w-full pl-10 pr-4 py-3 rounded-md border border-error/60 bg-field text-foreground text-sm outline-none transition-colors duration-150 placeholder:text-muted-foreground focus:border-error focus:shadow-[0_0_0_3px_rgba(229,72,77,0.15)]";

const bubbleToneClass = {
  error: "border-error/40 text-error",
  neutral: "border-line text-foreground",
};

const bubbleArrowToneClass = {
  error: "border-error/40",
  neutral: "border-line",
};

export function FieldBubble({
  id,
  children,
  reveal = "always",
  tone = "neutral",
  role,
  className,
}: {
  id?: string;
  children: ReactNode;
  reveal?: "always" | "hover";
  tone?: "error" | "neutral";
  role?: "alert" | "status";
  className?: string;
}) {
  return (
    <div
      id={id}
      role={role}
      className={cn(
        "relative z-20 mt-2 flex w-full items-start gap-1.5 rounded-md border bg-panel-2 px-3 py-2 text-xs shadow-dropdown",
        bubbleToneClass[tone],
        "xl:absolute xl:top-1/2 xl:right-full xl:mt-0 xl:mr-3 xl:w-max xl:max-w-60 xl:-translate-y-1/2",
        reveal === "hover" &&
          "xl:opacity-0 xl:transition-opacity xl:duration-150 xl:group-hover/field:opacity-100 xl:group-focus-within/field:opacity-100",
        className
      )}
    >
      {children}
      <span
        aria-hidden="true"
        className={cn(
          "absolute left-full top-1/2 hidden h-2 w-2 -translate-x-1/2 -translate-y-1/2 rotate-45 border-r border-t bg-panel-2 xl:block",
          bubbleArrowToneClass[tone]
        )}
      />
    </div>
  );
}

export function FieldErrorBubble({
  id,
  message,
  reveal = "always",
}: {
  id: string;
  message: string;
  reveal?: "always" | "hover";
}) {
  return (
    <FieldBubble id={id} reveal={reveal} tone="error" role="alert">
      <Icons.AlertCircleIcon className="mt-px h-3 w-3 shrink-0" aria-hidden="true" />
      <span className="min-w-0 break-words leading-[1.45]">{message}</span>
    </FieldBubble>
  );
}

export function Field({
  label,
  htmlFor,
  icon,
  children,
  error,
  errorStyle = "inline",
  errorReveal = "always",
  bubble,
  bubbleReveal = "always",
  bubbleTone = "neutral",
  className,
}: {
  label: string;
  htmlFor: string;
  icon: ReactNode;
  children: ReactNode;
  error?: string;
  errorStyle?: "inline" | "bubble" | "none";
  errorReveal?: "always" | "hover";
  bubble?: ReactNode;
  bubbleReveal?: "always" | "hover";
  bubbleTone?: "error" | "neutral";
  className?: string;
}) {
  return (
    <div className={`mb-4.5 ${className ?? ""}`}>
      <label htmlFor={htmlFor} className="block text-sm font-semibold text-label mb-2">
        {label}
      </label>
      <div className="relative group/field">
        <div className="relative">
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground">
            {icon}
          </span>
          {children}
        </div>
        {bubble ? (
          <FieldBubble reveal={bubbleReveal} tone={bubbleTone}>
            {bubble}
          </FieldBubble>
        ) : (
          error &&
          errorStyle === "bubble" && (
            <FieldErrorBubble
              id={`${htmlFor}-error`}
              message={error}
              reveal={errorReveal}
            />
          )
        )}
      </div>
      {!bubble && error && errorStyle === "inline" && (
        <FieldError id={`${htmlFor}-error`} message={error} />
      )}
    </div>
  );
}

export function FieldError({ id, message }: { id: string; message: string }) {
  return (
    <p id={id} className="flex items-start gap-1.5 text-xs text-error leading-[1.45] mt-1.5">
      <Icons.AlertCircleIcon className="w-3 h-3 flex-shrink-0 mt-0.5" />
      {message}
    </p>
  );
}

export function FormError({ id, message }: { id: string; message: string }) {
  return (
    <div
      id={id}
      role="alert"
      className="flex items-start gap-2.5 rounded-md border border-error/40 bg-error/10 px-3.5 py-3 text-sm text-error mb-5"
    >
      <Icons.AlertCircleIcon className="w-4 h-4 flex-shrink-0 mt-0.5" />
      {message}
    </div>
  );
}
