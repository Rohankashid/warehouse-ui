import React from "react";
import { CheckCircle2, Circle } from "lucide-react";
import { cn } from "@/lib/utils";

export interface PasswordRule {
  id: string;
  label: string;
  met: boolean;
}

export function evaluatePasswordRules(password: string): PasswordRule[] {
  return [
    {
      id: "length",
      label: "At least 8 characters (no spaces)",
      met: password.length >= 8 && !/\s/.test(password),
    },
    {
      id: "upper",
      label: "Uppercase letter (A–Z)",
      met: /[A-Z]/.test(password),
    },
    {
      id: "lower",
      label: "Lowercase letter (a–z)",
      met: /[a-z]/.test(password),
    },
    {
      id: "number",
      label: "Number (0–9)",
      met: /[0-9]/.test(password),
    },
    {
      id: "special",
      label: "Special character (!@#$...)",
      met: /[^A-Za-z0-9\s]/.test(password),
    },
  ];
}

export function isStrongPassword(password: string): boolean {
  return evaluatePasswordRules(password).every((rule) => rule.met);
}

interface PasswordChecklistProps {
  password: string;
  className?: string;
}

export const PasswordChecklist: React.FC<PasswordChecklistProps> = ({
  password,
  className,
}) => {
  const rules = evaluatePasswordRules(password);
  const metCount = rules.filter((r) => r.met).length;

  return (
    <div
      className={cn(
        "rounded-lg border bg-muted/30 p-3 space-y-2 text-xs",
        className
      )}
      data-testid="password-checklist"
    >
      <div className="flex items-center justify-between">
        <span className="font-medium text-muted-foreground">
          Password requirements
        </span>
        <span
          className={cn(
            "font-semibold tabular-nums",
            metCount === rules.length
              ? "text-emerald-700"
              : "text-muted-foreground"
          )}
        >
          {metCount} / {rules.length} met
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
        {rules.map((rule) => (
          <div
            key={rule.id}
            data-testid={`pw-rule-${rule.id}`}
            data-met={rule.met ? "true" : "false"}
            className={cn(
              "flex items-center gap-1.5 transition-colors",
              rule.met ? "text-emerald-700 font-medium" : "text-muted-foreground"
            )}
          >
            {rule.met ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
            ) : (
              <Circle className="h-3.5 w-3.5 shrink-0 opacity-60" />
            )}
            <span>{rule.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
};
