"use client";

import { useActionState } from "react";
import {
  createEventAction,
  updateEventAction,
  type EventFormState,
} from "@/server/events/actions";
import type { EventField, EventRawInput } from "@/lib/validation";

type Props =
  | { mode: "create"; initialValues?: undefined; eventId?: undefined }
  | { mode: "edit"; initialValues: EventRawInput; eventId: string };

const EMPTY: EventRawInput = { name: "", startsAt: "", venue: "", capacity: "", price: "" };

const FIELDS: Array<{
  key: EventField;
  label: string;
  type: string;
  inputMode?: "numeric" | "decimal";
  autoComplete?: string;
  hint?: string;
}> = [
  { key: "name", label: "Nome", type: "text", autoComplete: "off" },
  { key: "startsAt", label: "Data e hora de início", type: "datetime-local", hint: "Horário de Brasília." },
  { key: "venue", label: "Local", type: "text", autoComplete: "off" },
  { key: "capacity", label: "Lotação", type: "text", inputMode: "numeric" },
  { key: "price", label: "Preço (R$)", type: "text", inputMode: "decimal", hint: "Ex.: 100,00" },
];

export function EventForm(props: Props) {
  const action = props.mode === "create" ? createEventAction : updateEventAction;
  const initialState: EventFormState = { values: props.initialValues ?? EMPTY, errors: {} };
  const [state, formAction, pending] = useActionState(action, initialState);
  const prefix = props.mode === "create" ? "new-event" : "edit-event";
  const values = state.values;

  return (
    <form action={formAction} className="form" noValidate>
      {props.mode === "edit" ? <input type="hidden" name="eventId" value={props.eventId} /> : null}
      {state.formError ? (
        <p role="alert" className="form__error form__error--banner">
          {state.formError}
        </p>
      ) : null}
      {state.message ? (
        <p role="status" className="form__success">
          {state.message}
        </p>
      ) : null}
      {FIELDS.map((f) => {
        const id = `${prefix}-${f.key}`;
        const error = state.errors[f.key];
        const describedBy = [f.hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(" ");
        return (
          <div className="field" key={`${f.key}-${state.submittedAt ?? 0}`}>
            <label htmlFor={id}>{f.label}</label>
            <input
              id={id}
              name={f.key}
              type={f.type}
              inputMode={f.inputMode}
              autoComplete={f.autoComplete}
              defaultValue={values[f.key]}
              aria-invalid={error ? true : undefined}
              aria-describedby={describedBy || undefined}
            />
            {f.hint ? (
              <p id={`${id}-hint`} className="field__hint">
                {f.hint}
              </p>
            ) : null}
            {error ? (
              <p id={`${id}-error`} className="form__error">
                {error}
              </p>
            ) : null}
          </div>
        );
      })}
      <div>
        <button type="submit" className="button" disabled={pending}>
          {props.mode === "create"
            ? pending
              ? "Criando…"
              : "Criar evento"
            : pending
              ? "Salvando…"
              : "Salvar alterações"}
        </button>
      </div>
    </form>
  );
}
