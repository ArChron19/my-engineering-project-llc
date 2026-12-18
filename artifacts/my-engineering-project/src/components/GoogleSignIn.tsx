import { useEffect, useRef, useState } from "react";

// Google Identity Services sign-in button. Gives the page a Google ID token,
// which the API verifies before it opens checkout or the billing portal.
// Needs VITE_GOOGLE_CLIENT_ID (a Web OAuth client ID) at build time.

const CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) ?? "";
const GSI_SRC = "https://accounts.google.com/gsi/client";

type CredentialResponse = { credential: string };
type GoogleId = {
  initialize(opts: {
    client_id: string;
    callback: (r: CredentialResponse) => void;
    auto_select?: boolean;
  }): void;
  renderButton(el: HTMLElement, opts: Record<string, string | number>): void;
  disableAutoSelect(): void;
};
declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } };
  }
}

export interface GoogleUser {
  idToken: string;
  email: string;
}

function emailFromToken(token: string): string {
  try {
    const part = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(atob(part)) as { email?: string };
    return payload.email ?? "";
  } catch {
    return "";
  }
}

let gsiLoad: Promise<void> | null = null;
function loadGsi(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!gsiLoad) {
    gsiLoad = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = GSI_SRC;
      s.async = true;
      s.defer = true;
      s.onload = () => resolve();
      s.onerror = () => {
        gsiLoad = null;
        reject(new Error("Google sign-in failed to load"));
      };
      document.head.appendChild(s);
    });
  }
  return gsiLoad;
}

export function GoogleSignIn({
  user,
  onChange,
}: {
  user: GoogleUser | null;
  onChange: (user: GoogleUser | null) => void;
}) {
  const buttonRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user || !CLIENT_ID) return;
    let cancelled = false;
    loadGsi()
      .then(() => {
        if (cancelled || !buttonRef.current || !window.google) return;
        window.google.accounts.id.initialize({
          client_id: CLIENT_ID,
          callback: (r) => onChange({ idToken: r.credential, email: emailFromToken(r.credential) }),
        });
        window.google.accounts.id.renderButton(buttonRef.current, {
          theme: "outline",
          size: "large",
          text: "signin_with",
          shape: "pill",
        });
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "Google sign-in failed to load"));
    return () => {
      cancelled = true;
    };
  }, [user, onChange]);

  if (!CLIENT_ID) {
    return (
      <p className="text-sm text-muted-foreground">
        Google sign-in isn't set up on this site yet.
      </p>
    );
  }

  if (user) {
    return (
      <p className="text-sm text-muted-foreground">
        Signed in as <span className="font-medium text-foreground">{user.email}</span>{" "}
        <button
          type="button"
          className="underline hover:text-foreground"
          onClick={() => {
            window.google?.accounts.id.disableAutoSelect();
            onChange(null);
          }}
        >
          Sign out
        </button>
      </p>
    );
  }

  return (
    <div className="space-y-2">
      <div ref={buttonRef} />
      {error && <p className="text-destructive text-sm">{error}</p>}
    </div>
  );
}
