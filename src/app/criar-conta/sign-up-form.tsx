"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signUpAction, type SignUpState } from "@/server/auth/actions";

const initialState: SignUpState = { values: { name: "", email: "" }, errors: {} };

export function SignUpForm({ next = "" }: { next?: string }) {
  const [state, formAction, pending] = useActionState(signUpAction, initialState);
  const { values, errors } = state;
  // A key força o React a reaplicar os valores preservados depois de cada envio.
  const formKey = `${values.name}|${values.email}|${Object.values(errors).join("|")}`;

  return (
    <form action={formAction} className="form" noValidate key={formKey}>
      <input type="hidden" name="next" value={next} />
      <div className="field">
        <label htmlFor="signup-name">Nome</label>
        <input
          id="signup-name"
          name="name"
          type="text"
          autoComplete="name"
          required
          maxLength={100}
          defaultValue={values.name}
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={errors.name ? "signup-name-error" : undefined}
        />
        {errors.name ? (
          <p id="signup-name-error" role="alert" className="form__error">
            {errors.name}
          </p>
        ) : null}
      </div>
      <div className="field">
        <label htmlFor="signup-email">E-mail</label>
        <input
          id="signup-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={values.email}
          aria-invalid={errors.email ? true : undefined}
          aria-describedby={errors.email ? "signup-email-error" : undefined}
        />
        {errors.email ? (
          <p id="signup-email-error" role="alert" className="form__error">
            {errors.email}
            {state.emailInUse ? (
              <>
                {" "}
                <Link href="/entrar">Entrar</Link>
              </>
            ) : null}
          </p>
        ) : null}
      </div>
      <div className="field">
        <label htmlFor="signup-password">Senha</label>
        <input
          id="signup-password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          aria-invalid={errors.password ? true : undefined}
          aria-describedby={errors.password ? "signup-password-error" : "signup-password-hint"}
        />
        {errors.password ? (
          <p id="signup-password-error" role="alert" className="form__error">
            {errors.password}
          </p>
        ) : (
          <p id="signup-password-hint" className="field__hint">
            De 8 a 72 caracteres.
          </p>
        )}
      </div>
      <button type="submit" className="button" disabled={pending}>
        {pending ? "Criando conta…" : "Criar conta"}
      </button>
    </form>
  );
}
