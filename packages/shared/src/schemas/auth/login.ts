import * as z from "zod"
import { emailSchema } from "./password"

export const LoginRequest = z.object({
  email: emailSchema,
  password: z.string().min(1, { message: "Enter your password" }),
  remember: z.boolean().optional().default(false),
})

export type LoginRequest = z.infer<typeof LoginRequest>
