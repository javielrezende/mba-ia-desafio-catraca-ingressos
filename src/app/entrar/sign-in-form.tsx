"use client";

import { useActionState } from "react";
import { signInAction, type SignInState } from "@/server/auth/actions";

const initialState: SignInState = { values: { email: "" } };

export function SignInForm({ next }: { next: string }) {
  const [state, formAction, pending] = useActionState(signInAction, initialState);

  return (
    <form action={formAction} className="form" noValidate>
      <input type="hidden" name="next" value={next} />
      {state.error ? (
        <p role="alert" className="form__error form__error--banner">
          {state.error}
        </p>
      ) : null}
      <div className="field">
        <label htmlFor="signin-email">E-mail</label>
        <input
          id="signin-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={state.values.email}
          key={`email-${state.values.email}`}
        />
      </div>
      <div className="field">
        <label htmlFor="signin-password">Senha</label>
        <input id="signin-password" name="password" type="password" autoComplete="current-password" required />
      </div>
      <button type="submit" className="button" disabled={pending}>
        {pending ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
