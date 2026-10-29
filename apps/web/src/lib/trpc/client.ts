import { createTRPCClient as createBaseTRPCClient, httpBatchLink } from "@trpc/client";
import type { AppRouter } from "@flow/server/trpc";
import { refreshAccessToken } from "@/lib/api";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api";

export function createTRPCClient() {
  return createBaseTRPCClient<AppRouter>({
    links: [
      httpBatchLink({
        url: `${API_URL}/trpc`,
        fetch: async (input, init) => {
          const request = () => fetch(input, { ...init, credentials: "include" });
          const res = await request();
          if (res.status !== 401) return res;
          if (!(await refreshAccessToken())) return res;
          return request();
        },
      }),
    ],
  });
}

export const trpcClient = createTRPCClient();

export const trpcUrl = `${API_URL}/trpc`;
