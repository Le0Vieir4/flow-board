"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, type FieldErrors } from "react-hook-form";
import { loginUser } from "@/app/(auth)/login/actions";
import { Field, fieldErrorClass, fieldInputClass, FormError } from "./field";
import { PasswordInput } from "./password-input";
import { SocialRow } from "./social-row";
import { Checkbox } from "./checkbox";
import Separator from "../separetor";
import { Icons } from "@flow/ui";
import { loginResolver, type LoginFormData } from "@/lib/auth-resolvers";
import { refreshSession } from "@/hooks/useAuth";
import { Button } from "@flow/ui";

interface LoginFormProps {
  redirect: string;
}

export function LoginForm({ redirect }: LoginFormProps) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | undefined>();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting: isSubmittingRHF },
    setError,
    clearErrors,
  } = useForm<LoginFormData>({
    resolver: loginResolver as unknown as import("react-hook-form").Resolver<LoginFormData>,
    defaultValues: {
      email: "",
      password: "",
      remember: false,
    },
    mode: "onBlur",
  });

  const onSubmit = async (data: LoginFormData) => {
    setSubmitting(true);
    setServerError(undefined);
    clearErrors();

    try {
      const result = await loginUser({ ...data });

      if (result.success) {
        await refreshSession();
        router.push(result.redirect ?? redirect);
        return;
      }

      if (result.fieldErrors) {
        Object.entries(result.fieldErrors).forEach(([field, message]) => {
          setError(field as keyof LoginFormData, { type: "server", message });
        });
        const firstFieldError = Object.values(result.fieldErrors)[0];
        if (firstFieldError) setServerError(firstFieldError);
      }
      if (result.error) {
        setServerError(result.error);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const onInvalid = (formErrors: FieldErrors<LoginFormData>) => {
    const message = formErrors.email?.message ?? formErrors.password?.message;
    if (typeof message === "string") setServerError(message);
  };

  const fieldError =
    (typeof errors.email?.message === "string" ? errors.email.message : undefined) ??
    (typeof errors.password?.message === "string" ? errors.password.message : undefined);
  const formError = serverError ?? fieldError;
  const isSubmitting = submitting || isSubmittingRHF;

  return (
    <>
      <div className="mb-8">
        <h1 className="text-auth-form-heading font-extrabold tracking-tight mb-2">Welcome back</h1>
        <p className="text-body text-muted">
          New to FlowBoard?{" "}
          <Link href="/register" className="text-link font-semibold hover:underline">
            Create an account
          </Link>
        </p>
      </div>

      <SocialRow />

      <Separator>or continue with email</Separator>

      <form onSubmit={handleSubmit(onSubmit, onInvalid)} noValidate>
        {formError && <FormError id="login-form-error" message={formError} />}

        <Field
          label="Email"
          htmlFor="email"
          error={errors.email?.message as string | undefined}
          errorStyle="none"
          icon={<Icons.MailIcon className="w-full h-full" />}
        >
          <input
            type="email"
            id="email"
            placeholder="you@company.com"
            autoComplete="email"
            autoFocus
            required
            aria-invalid={errors.email ? true : undefined}
            aria-describedby={formError ? "login-form-error" : undefined}
            className={errors.email ? fieldErrorClass : fieldInputClass}
            {...register("email", { onChange: () => setServerError(undefined) })}
          />
        </Field>

        <Field
          label="Password"
          htmlFor="password"
          error={errors.password?.message as string | undefined}
          errorStyle="none"
          icon={<Icons.LockIcon className="w-full h-full" />}
        >
          <PasswordInput
            id="password"
            placeholder="Enter your password"
            autoComplete="current-password"
            hasError={!!errors.password}
            ariaInvalid={errors.password ? true : undefined}
            ariaDescribedby={formError ? "login-form-error" : undefined}
            {...register("password", { onChange: () => setServerError(undefined) })}
          />
        </Field>

        <div className="flex justify-between items-center mb-6">
          <Checkbox className="items-center" {...register("remember")}>
            Remember me
          </Checkbox>
          <Link href="/forgot-password" className="text-label text-link font-semibold hover:underline">
            Forgot password?
          </Link>
        </div>

        <Button
          type="submit"
          loading={isSubmitting}
          icon={<Icons.ArrowRightIcon className="w-3.5 h-3.5" strokeWidth={2} />}
          className="w-full"
        >
          {isSubmitting ? "Logging in…" : "Log in"}
        </Button>
      </form>

      <p className="text-meta text-muted-foreground text-center leading-normal">
        By continuing, you agree to FlowBoard&apos;s{" "}
        <Link href="/terms" className="text-link font-semibold">
          Terms of Service
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className="text-link font-semibold">
          Privacy Policy
        </Link>
        .
      </p>
    </>
  );
}