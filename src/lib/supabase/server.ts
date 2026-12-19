import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { REMEMBER_ME_COOKIE, REMEMBER_ME_MAX_AGE_SECONDS } from "@/lib/auth/session";
import { getSupabaseConfig } from "./env";

const readOnlyCookieError =
  "Cookies can only be modified in a Server Action or Route Handler.";

type CreateClientOptions = {
  rememberMe?: boolean;
};

export async function createClient(options: CreateClientOptions = {}) {
  const cookieStore = await cookies();
  const { url, publishableKey } = getSupabaseConfig();
  const rememberMe =
    options.rememberMe ?? cookieStore.get(REMEMBER_ME_COOKIE)?.value === "1";

  return createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            const cookieOptions =
              value === "" || options.maxAge === 0
                ? options
                : {
                    ...options,
                    maxAge: rememberMe ? REMEMBER_ME_MAX_AGE_SECONDS : undefined,
                  };

            cookieStore.set(name, value, cookieOptions);
          });
        } catch (error) {
          if (error instanceof Error && error.message.startsWith(readOnlyCookieError)) {
            return;
          }

          throw error;
        }
      },
    },
  });
}
