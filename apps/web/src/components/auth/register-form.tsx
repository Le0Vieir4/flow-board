"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { registerUser } from "@/app/(auth)/register/actions";
import { Field, fieldErrorClass, fieldInputClass, FieldErrorBubble, FormError } from "./field";
import { PasswordInput } from "./password-input";
import { SocialRow } from "./social-row";
import { Checkbox } from "./checkbox";
import { PasswordRequirements } from "./password-requirements";
import { RegisterRequest } from "@flow/shared";
import { Button, Icons } from "@flow/ui";
import Separator from "../separetor";
import { zodResolver } from "@hookform/resolvers/zod";
import { type RegisterFormData } from "@/lib/auth-resolvers";
import { refreshSession } from "@/hooks/useAuth";

interface RegisterFormProps {
  redirect: string;
}

export function RegisterForm({ redirect }: RegisterFormProps) {
  const router = useRouter();
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | undefined>();

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting: isSubmittingRHF },
    setError,
    clearErrors,
  } = useForm<RegisterFormData>({
    resolver: zodResolver(RegisterRequest),
    defaultValues: {
      name: "",
      username: "",
      email: "",
      password: "",
      terms: false,
    },
    mode: "onBlur",
  });

  const password = useWatch({ control, name: "password" });
  const showPasswordStatus = passwordTouched || password.length > 0 || !!errors.password;
  const passwordDescribedBy = showPasswordStatus ? "password-requirements" : undefined;

  const onSubmit = async (data: RegisterFormData) => {
    setSubmitting(true);
    setServerError(undefined);
    clearErrors();

    try {
      const result = await registerUser({ ...data });

      if (result.success) {
        await refreshSession();
        router.push(result.redirect ?? redirect);
        return;
      }

      if (!result.success) {
        if (result.fieldErrors) {
          for (const [field, message] of Object.entries(result.fieldErrors)) {
            setError(field as keyof RegisterFormData, { type: "server", message });
          }
        } else if (result.error) {
          setServerError(result.error);
        }
        return;
      }
    } finally {
      setSubmitting(false);
    }
  };

  const isSubmitting = submitting || isSubmittingRHF;

  return (
    <>
      <div className="mb-8">
        <h1 className="text-auth-form-heading font-extrabold tracking-tight mb-2">Create your account</h1>
        <p className="text-body text-muted">
          Already have an account?{" "}
          <Link href="/login" className="text-link font-semibold hover:underline">
            Log in
          </Link>
        </p>
      </div>

      <SocialRow />

      <Separator>or sign up with email</Separator>

      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        {serverError && <FormError id="register-form-error" message={serverError} />}

        <Field
          label="Full name"
          htmlFor="name"
          error={errors.name?.message as string | undefined}
          errorStyle="bubble"
          icon={<Icons.UsersIcon className="w-full h-full" />}
        >
          <input
            type="text"
            id="name"
            placeholder="Maria Chen"
            autoComplete="name"
            required
            autoFocus
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={errors.name ? "name-error" : undefined}
            className={errors.name ? fieldErrorClass : fieldInputClass}
            {...register("name")}
          />
        </Field>

        <Field
          label="Username"
          htmlFor="username"
          error={errors.username?.message as string | undefined}
          errorStyle="bubble"
          icon={<Icons.UserCircleIcon className="w-full h-full" />}
        >
          <input
            type="text"
            id="username"
            placeholder="johndoe"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            aria-invalid={errors.username ? true : undefined}
            aria-describedby={errors.username ? "username-error" : undefined}
            className={errors.username ? fieldErrorClass : fieldInputClass}
            {...register("username")}
          />
        </Field>

        <Field
          label="Work email"
          htmlFor="email"
          error={errors.email?.message as string | undefined}
          errorStyle="bubble"
          icon={<Icons.MailIcon className="w-full h-full" />}
        >
          <input
            type="email"
            id="email"
            placeholder="you@company.com"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            required
            aria-invalid={errors.email ? true : undefined}
            aria-describedby={errors.email ? "email-error" : undefined}
            className={errors.email ? fieldErrorClass : fieldInputClass}
            {...register("email")}
          />
        </Field>

        <Field
          label="Password"
          htmlFor="password"
          errorStyle="none"
          bubble={
            showPasswordStatus ? (
              <div className="space-y-1.5">
                <p className="text-meta-small font-semibold text-label">Password requirements</p>
                <PasswordRequirements id="password-requirements" password={password} />
              </div>
            ) : undefined
          }
          bubbleReveal="hover"
          icon={<Icons.LockIcon className="w-full h-full" />}
        >
          <PasswordInput
            id="password"
            placeholder="Create a password"
            autoComplete="new-password"
            hasError={!!errors.password}
            ariaInvalid={errors.password ? true : undefined}
            ariaDescribedby={passwordDescribedBy}
            {...register("password", {
              onBlur: () => setPasswordTouched(true),
            })}
          />
        </Field>

        <div className="relative group/field mb-5">
          <Checkbox
            aria-invalid={errors.terms ? true : undefined}
            aria-describedby={errors.terms ? "terms-error" : undefined}
            required
            {...register("terms")}
          >
            I agree to the{" "}
            <Link href="/terms" className="text-link font-semibold">
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link href="/privacy" className="text-link font-semibold">
              Privacy Policy
            </Link>
          </Checkbox>
          {errors.terms?.message && (
            <FieldErrorBubble id="terms-error" message={errors.terms.message} />
          )}
        </div>

        <Button
          type="submit"
          loading={isSubmitting}
          icon={<Icons.ArrowRightIcon className="w-3.5 h-3.5" strokeWidth={2} />}
          className="w-full"
        >
          {isSubmitting ? "Creating account…" : "Create account"}
        </Button>
      </form>

      <p className="mt-4 text-center text-meta text-muted-foreground leading-normal">
        No credit card required · Free for teams up to 10
      </p>
    </>
  );
}