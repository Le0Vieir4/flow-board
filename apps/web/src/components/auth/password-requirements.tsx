import { getPasswordRequirements } from "@flow/shared";
import { Icons, cn } from "@flow/ui";

export function PasswordRequirements({
  id,
  password,
  className,
}: {
  id?: string;
  password: string;
  className?: string;
}) {
  return (
    <div id={id} className={cn("space-y-1.5", className)} role="status" aria-live="polite">
      {getPasswordRequirements().map((requirement) => {
        const met = requirement.test(password);

        return (
          <div key={requirement.label} className="flex items-center gap-2 text-meta-small">
            {met ? (
              <Icons.CheckIcon className="w-3 h-3 shrink-0 text-success" strokeWidth={2} />
            ) : (
              <Icons.CircleIcon className="w-3 h-3 shrink-0 text-muted-foreground" strokeWidth={1.6} />
            )}
            <span className={met ? "text-success" : "text-muted-foreground"}>{requirement.label}</span>
          </div>
        );
      })}
    </div>
  );
}
