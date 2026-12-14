"use client";

import { useActionState } from "react";
import { purchaseTicketAction, type PurchaseState } from "@/server/tickets/actions";

const initialState: PurchaseState = { values: { cardNumber: "" } };

export function PurchaseForm({ eventId }: { eventId: string }) {
  const [state, formAction, pending] = useActionState(purchaseTicketAction, initialState);
  const cardError = state.fieldErrors?.cardNumber;
  // A key força o React a reaplicar o valor preservado depois de cada envio.
  const formKey = `${state.values.cardNumber}|${cardError ?? ""}|${state.formError ?? ""}`;

  if (state.soldOut) {
    return (
      <p role="alert" className="sold-out">
        {state.formError}
      </p>
    );
  }

  return (
    <form action={formAction} className="form" noValidate key={formKey}>
      <input type="hidden" name="eventId" value={eventId} />
      {state.formError ? (
        <p role="alert" className="form__error form__error--banner">
          {state.formError}
        </p>
      ) : null}
      <div className="field">
        <label htmlFor="purchase-card">Número do cartão</label>
        <input
          id="purchase-card"
          name="cardNumber"
          type="text"
          inputMode="numeric"
          autoComplete="cc-number"
          defaultValue={state.values.cardNumber}
          aria-invalid={cardError ? true : undefined}
          aria-describedby={cardError ? "purchase-card-error" : "purchase-card-hint"}
        />
        {cardError ? (
          <p id="purchase-card-error" role="alert" className="form__error">
            {cardError}
          </p>
        ) : (
          <p id="purchase-card-hint" className="field__hint">
            16 dígitos. Pagamento simulado: nenhuma cobrança é feita.
          </p>
        )}
      </div>
      <button type="submit" className="button" disabled={pending}>
        {pending ? "Comprando…" : "Comprar ingresso"}
      </button>
    </form>
  );
}
