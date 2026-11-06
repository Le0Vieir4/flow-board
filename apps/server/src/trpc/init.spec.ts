import { describe, expect, it } from "vitest";
import { ForbiddenException, NotFoundException } from "@nestjs/common";
import { TRPCError } from "@trpc/server";
import { publicProcedure, router } from "./init";

const testRouter = router({
  forbidden: publicProcedure.query(() => {
    throw new ForbiddenException("Board access denied");
  }),
  missing: publicProcedure.query(() => {
    throw new NotFoundException("Board not found");
  }),
});

const caller = testRouter.createCaller({
  user: null,
  cookies: {},
  setCookie: () => undefined,
  clearCookie: () => undefined,
});

describe("Nest service errors in tRPC", () => {
  it.each([
    ["forbidden", "FORBIDDEN"],
    ["missing", "NOT_FOUND"],
  ] as const)("maps %s to %s", async (procedure, code) => {
    try {
      await caller[procedure]();
      throw new Error("Expected a tRPC error");
    } catch (error) {
      expect(error).toBeInstanceOf(TRPCError);
      expect((error as TRPCError).code).toBe(code);
    }
  });
});
