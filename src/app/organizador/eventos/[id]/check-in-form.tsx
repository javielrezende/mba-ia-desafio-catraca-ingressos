"use client";

import { useActionState, useEffect, useRef } from "react";
import { checkInAction, type CheckInFormState } from "@/server/checkin/actions";

const initial: CheckInFormState = {};

/** Formulário da portaria (F05): resultado em destaque e campo pronto para o próximo código. */
export function CheckInForm({ eventId }: { eventId: string }) {
  const [state, formAction, pending] = useActionState(checkInAction, initial);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!state.submittedAt || !inputRef.current) return;
    inputRef.current.value = "";
    inputRef.current.focus();
  }, [state.submittedAt]);

  const admitted = state.result?.outcome === "admitted";
  const errorId = "checkin-code-error";

  return (
    <form action={formAction} className="checkin" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <div className="field">
        <label htmlFor="checkin-code">Código do ingresso</label>
        <div className="checkin__row">
          <input
            ref={inputRef}
            id="checkin-code"
            name="code"
            type="text"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={64}
            aria-invalid={state.fieldError ? true : undefined}
            aria-describedby={state.fieldError ? errorId : undefined}
          />
          <button type="submit" className="button" disabled={pending}>
            Fazer check-in
          </button>
        </div>
        {state.fieldError ? (
          <p id={errorId} className="form__error">
            {state.fieldError}
          </p>
        ) : null}
      </div>

      <div
        role="status"
        aria-live="polite"
        className={
          state.result ? `checkin__result ${admitted ? "checkin__result--ok" : "checkin__result--alert"}` : "checkin__result"
        }
        data-testid="checkin-result"
      >
        {state.result ? state.result.message : null}
      </div>
      {state.result ? <p className="checkin__code muted">Código: {state.result.code}</p> : null}

      {state.formError ? (
        <p role="alert" className="form__error form__error--banner">
          {state.formError}
        </p>
      ) : null}
    </form>
  );
}
