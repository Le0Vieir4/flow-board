import * as z from "zod"
import { emailSchema, passwordSchema, usernameSchema } from "./password"

export const RegisterRequest = z.object({
  name: z
    .string()
    .min(1, { message: "Enter your full name" })
    .max(100, { message: "Name must be 100 characters or fewer" }),
  username: usernameSchema.optional(),
  email: emailSchema,
  password: passwordSchema,
  terms: z
    .boolean()
    .refine((v) => v === true, { message: "Please accept the Terms of Service and Privacy Policy" }),
})

export type RegisterRequest = z.infer<typeof RegisterRequest>
