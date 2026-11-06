import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { UnauthorizedException } from "@nestjs/common";
import type { CookieOptions } from "express";
import { authedProcedure, publicProcedure, router } from "../init";
import {
  RegisterRequest,
  LoginRequest,
  RefreshTokenRequest,
  ForgotPasswordRequest,
  ResetPasswordRequest,
  VerifyEmailRequest,
  ResendVerificationRequest,
  ChangePasswordRequest,
} from "@flow/shared";
import { AuthService, type TokenPair } from "../../auth/auth.service";
import { UsersService } from "../../users/users.service";
import { EmailService } from "../../email/email.service";
import { createAccountRateLimiter } from "../../common/account-rate-limit";
import {
  ACCESS_COOKIE,
  ACCESS_TTL_MS,
  REFRESH_COOKIE,
  REFRESH_TTL_MS,
  cookieBase,
  hashToken,
} from "../../auth/utils";

function issueSession(
  ctx: { setCookie: (name: string, value: string, options?: CookieOptions) => void },
  tokens: TokenPair,
) {
  ctx.setCookie(ACCESS_COOKIE, tokens.accessToken, { ...cookieBase, maxAge: ACCESS_TTL_MS });
  ctx.setCookie(REFRESH_COOKIE, tokens.refreshToken, { ...cookieBase, maxAge: REFRESH_TTL_MS });
}

function clearSession(ctx: { clearCookie: (name: string, options?: CookieOptions) => void }) {
  ctx.clearCookie(ACCESS_COOKIE, { path: "/" });
  ctx.clearCookie(REFRESH_COOKIE, { path: "/" });
}

const usersService = new UsersService();
const emailService = new EmailService();
const authService = new AuthService(usersService, emailService);
const limitAccount = createAccountRateLimiter();

export const authRouter = router({
  register: publicProcedure
    .input(RegisterRequest)
    .mutation(async ({ ctx, input }) => {
      limitAccount("register", input.email, 3);
      const user = await authService.register(input);
      const tokens = await authService.issueTokens(user);
      issueSession(ctx, tokens);
      return { user };
    }),
  login: publicProcedure.input(LoginRequest).mutation(async ({ ctx, input }) => {
    limitAccount("login", input.email, 8);
    try {
      const user = await authService.login(input);
      const tokens = await authService.issueTokens(user);
      issueSession(ctx, tokens);
      return { user };
    } catch (err) {
      if (err instanceof UnauthorizedException) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: err.message });
      }
      throw err;
    }
  }),
  refresh: publicProcedure
    .input(RefreshTokenRequest.partial().optional())
    .mutation(async ({ ctx, input }) => {
      const token = input?.refreshToken ?? ctx.cookies[REFRESH_COOKIE];
      if (!token) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "No refresh token" });
      }
      limitAccount("refresh", hashToken(token), 8);
      const { user, tokens } = await authService.refresh(token);
      issueSession(ctx, tokens);
      return { user };
    }),
  logout: publicProcedure.mutation(async ({ ctx }) => {
    const token = ctx.cookies[REFRESH_COOKIE];
    if (token) await authService.logout(token);
    clearSession(ctx);
    return { ok: true };
  }),
  me: authedProcedure.query(async ({ ctx }) => {
    return usersService.findById(ctx.user.id);
  }),
  "verify-email": publicProcedure
    .input(VerifyEmailRequest)
    .mutation(async ({ input }) => {
      limitAccount("verify", hashToken(input.token), 5);
      await authService.verifyEmail(input.token);
      return { ok: true };
    }),
  "forgot-password": publicProcedure
    .input(ForgotPasswordRequest)
    .mutation(async ({ input }) => {
      limitAccount("forgot", input.email, 3);
      await authService.sendPasswordReset(input.email);
      return { ok: true };
    }),
  "reset-password": publicProcedure
    .input(ResetPasswordRequest)
    .mutation(async ({ input }) => {
      limitAccount("reset", hashToken(input.token), 5);
      await authService.resetPassword(input.token, input.password);
      return { ok: true };
    }),
  "resend-verification": publicProcedure
    .input(ResendVerificationRequest)
    .mutation(async ({ input }) => {
      limitAccount("resend", input.email, 3);
      await authService.resendEmailVerification(input.email);
      return { ok: true };
    }),
  "change-password": authedProcedure
    .input(ChangePasswordRequest)
    .mutation(async ({ ctx, input }) => {
      await authService.changePassword(ctx.user.id, input.currentPassword, input.newPassword);
      return { ok: true };
    }),
});
