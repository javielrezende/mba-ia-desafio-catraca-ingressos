"use client";

import Link from "next/link";
import { useActionState } from "react";
import { cancelEventAction, publishEventAction, type EventActionState } from "@/server/events/actions";

const initial: EventActionState = {};

export function PublishEventForm({ eventId }: { eventId: string }) {
  const [state, formAction, pending] = useActionState(publishEventAction, initial);
  return (
    <form action={formAction} className="inline-form">
      <input type="hidden" name="eventId" value={eventId} />
      <button type="submit" className="button" disabled={pending}>
        Publicar
      </button>
      {state.error ? (
        <p role="alert" className="form__error">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}

export function CancelEventLink({ href }: { href: string }) {
  return (
    <Link href={href} className="button button--danger-ghost">
      Cancelar evento
    </Link>
  );
}

export function ConfirmCancelForm({ eventId, backHref }: { eventId: string; backHref: string }) {
  const [state, formAction, pending] = useActionState(cancelEventAction, initial);
  return (
    <div className="confirm" role="region" aria-label="Confirmar cancelamento">
      <p className="confirm__warning">
        <strong>O cancelamento é irreversível.</strong> Depois de confirmar, o evento não pode ser
        editado nem publicado de novo.
      </p>
      <form action={formAction} className="inline-form">
        <input type="hidden" name="eventId" value={eventId} />
        <button type="submit" className="button button--danger" disabled={pending}>
          Confirmar cancelamento
        </button>
        <Link href={backHref} className="button button--ghost">
          Voltar
        </Link>
      </form>
      {state.error ? (
        <p role="alert" className="form__error">
          {state.error}
        </p>
      ) : null}
    </div>
  );
}
