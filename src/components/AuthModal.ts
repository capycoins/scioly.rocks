import { isSupabaseConfigured } from "../config.ts";
import { el, formatCapyCoins } from "../lib/dom.ts";
import { signInWithPassword, signOutSharedSession, signUpWithPassword, updateMyUsername, USERNAME_REGEX } from "../lib/supabase.ts";
import { appStore } from "../state/appState.ts";

export function renderAuthModal(): HTMLElement | null {
  const state = appStore.getState();
  if (!state.authModalOpen) return null;

  const statusMsg = el("p", { className: "muted", role: "status", "aria-live": "polite" });
  const body = el("div", { className: "stack" });

  if (!isSupabaseConfigured()) {
    body.appendChild(el("p", { className: "muted" }, [
      "Supabase project URL and publishable key are currently placeholders. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to enable CapyCoins sign-in and rewards. Practice and flashcards work locally as a guest.",
    ]));
  } else if (state.user) {
    const uname = state.profile?.username;
    body.appendChild(el("p", {}, [
      "Signed in as ", el("strong", {}, [state.user.email || "CapyCoins player"]),
      ". Saved balance: ", el("strong", {}, [`${formatCapyCoins(state.profile?.total_cents ?? 0)} CapyCoins`]), ".",
    ]));

    const unameInput = el("input", { className: "input", type: "text", placeholder: "3-16 letters, numbers, or _", value: uname || "", "aria-label": "CapyCoins username", maxlength: "16" }) as HTMLInputElement;
    const saveUnameBtn = el("button", {
      type: "button", className: "btn btn-primary",
      onClick: async () => {
        const val = unameInput.value.trim();
        if (!USERNAME_REGEX.test(val)) { statusMsg.textContent = "Username must be 3-16 letters, numbers, or underscores."; return; }
        saveUnameBtn.setAttribute("disabled", "true");
        statusMsg.textContent = "Saving username...";
        const res = await updateMyUsername(state.user!.id, val);
        saveUnameBtn.removeAttribute("disabled");
        if (!res.ok) statusMsg.textContent = res.error || "Could not update username.";
        else { appStore.setProfileUsername(res.username || val); statusMsg.textContent = `Username saved as ${res.username || val}!`; }
      },
    }, [uname ? "Update Username" : "Save Username"]);

    body.appendChild(el("div", { className: "stack" }, [
      el("label", {}, [el("strong", {}, ["CapyCoins Username"])]),
      el("p", { className: "muted", style: "margin:0;font-size:0.85rem;" }, [
        uname ? "Used by the CapyCoins partner API to credit your learning rewards."
          : "A username is required before CapyCoins rewards can be credited. Progress still syncs now, but rewards earned before choosing a username are not paid retroactively.",
      ]),
      unameInput, saveUnameBtn,
    ]));

    body.appendChild(el("div", { className: "card", style: "background:var(--warn-bg);border-color:var(--warn);" }, [
      el("p", { style: "margin:0 0 0.5rem;font-size:0.85rem;color:var(--warn);" }, [
        "Shared login session: signing out here also signs you out of capycoins.github.io in this browser.",
      ]),
      el("button", {
        type: "button", className: "btn btn-danger btn-sm",
        onClick: async () => {
          const res = await signOutSharedSession();
          if (res.error) statusMsg.textContent = res.error;
          else appStore.closeAuthModal();
        },
      }, ["Sign Out (Shared Session)"]),
    ]));
  } else {
    let isSignUp = false;
    const emailInput = el("input", { className: "input", type: "email", placeholder: "you@example.com", autocomplete: "email", "aria-label": "Email address" }) as HTMLInputElement;
    const passInput = el("input", { className: "input", type: "password", placeholder: "Password", autocomplete: "current-password", "aria-label": "Password" }) as HTMLInputElement;
    const submitBtn = el("button", { type: "submit", className: "btn btn-primary" }, ["Sign In"]);
    const toggleBtn = el("button", {
      type: "button", className: "btn btn-sm",
      onClick: () => {
        isSignUp = !isSignUp;
        submitBtn.textContent = isSignUp ? "Create Account" : "Sign In";
        toggleBtn.textContent = isSignUp ? "Already have an account? Sign In" : "Need an account? Sign Up";
        statusMsg.textContent = "";
      },
    }, ["Need an account? Sign Up"]);

    body.appendChild(el("form", {
      className: "stack",
      onSubmit: async (ev: Event) => {
        ev.preventDefault();
        if (!emailInput.value.trim() || !passInput.value) { statusMsg.textContent = "Enter both email and password."; return; }
        submitBtn.setAttribute("disabled", "true");
        statusMsg.textContent = isSignUp ? "Creating account..." : "Signing in...";
        if (isSignUp) {
          const res = await signUpWithPassword(emailInput.value.trim(), passInput.value);
          statusMsg.textContent = res.error || res.message || "Check your email.";
        } else {
          const res = await signInWithPassword(emailInput.value.trim(), passInput.value);
          if (res.error) statusMsg.textContent = res.error;
          else appStore.closeAuthModal();
        }
        submitBtn.removeAttribute("disabled");
      },
    }, [
      el("p", { className: "muted", style: "margin:0;font-size:0.88rem;" }, [
        "Use your existing CapyCoins account. Guests can study freely, but signing in syncs progress and enables CapyCoins rewards.",
      ]),
      emailInput, passInput, submitBtn, toggleBtn,
    ]));
  }

  body.appendChild(statusMsg);
  return el("div", { className: "modal-backdrop", onClick: (ev: Event) => { if (ev.target === ev.currentTarget) appStore.closeAuthModal(); } }, [
    el("div", { className: "modal-card stack", role: "dialog", "aria-modal": "true" }, [
      el("div", { className: "row", style: "justify-content:space-between;" }, [
        el("h2", { style: "margin:0;font-size:1.15rem;" }, [state.user ? "CapyCoins Account" : "Sign In to CapyCoins"]),
        el("button", { type: "button", className: "btn btn-sm", onClick: () => appStore.closeAuthModal(), "aria-label": "Close account dialog" }, ["Close"]),
      ]),
      body,
    ]),
  ]);
}
