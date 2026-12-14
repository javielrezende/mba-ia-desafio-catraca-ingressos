"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOrganizer } from "@/server/auth/session";
import {
  EVENT_MESSAGES,
  parseEventInput,
  type EventField,
  type EventFieldErrors,
  type EventRawInput,
} from "@/lib/validation";
import {
  cancelEvent,
  createEvent,
  publishEvent,
  updateEvent,
  type EventRefusal,
} from "./events";

export type EventFormState = {
  values: EventRawInput;
  errors: EventFieldErrors;
  /** Mensagem de recusa do formulário inteiro (evento cancelado, não encontrado, erro genérico). */
  formError?: string;
  /** "Alterações salvas." depois de uma edição aceita. */
  message?: string;
  /** Muda a cada envio para que o formulário reaplique os valores. */
  submittedAt?: number;
};

export type EventActionState = { error?: string };

const FIELDS: EventField[] = ["name", "startsAt", "venue", "capacity", "price"];

function field(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function rawInput(formData: FormData): EventRawInput {
  return Object.fromEntries(FIELDS.map((key) => [key, field(formData, key)])) as EventRawInput;
}

function refusalMessage(reason: EventRefusal, action: "update" | "publish" | "cancel"): string {
  switch (reason) {
    case "not_found":
      return EVENT_MESSAGES.notFound;
    case "cancelled":
      return EVENT_MESSAGES.cancelled;
    case "capacity_below_reserved":
      return EVENT_MESSAGES.capacityBelowReserved;
    case "invalid_state":
      return action === "publish"
        ? EVENT_MESSAGES.publishOnlyDraft
        : action === "cancel"
          ? EVENT_MESSAGES.cancelOnlyPublished
          : EVENT_MESSAGES.genericError;
  }
}

/** Violação de check do banco (defesa em profundidade): erro do Postgres 23514. */
function isCheckViolation(error: unknown): boolean {
  let current: unknown = error;
  for (let i = 0; i < 3 && current && typeof current === "object"; i++) {
    if ((current as { code?: unknown }).code === "23514") return true;
    current = (current as { cause?: unknown }).cause;
  }
  return false;
}

function managePath(eventId: string): string {
  return `/organizador/eventos/${encodeURIComponent(eventId)}`;
}

export async function createEventAction(_prev: EventFormState, formData: FormData): Promise<EventFormState> {
  const organizer = await requireOrganizer("/organizador/eventos/novo");
  const values = rawInput(formData);
  const submittedAt = Date.now();
  const parsed = parseEventInput(values);
  if (!parsed.ok) return { values, errors: parsed.errors, submittedAt };

  let eventId: string;
  try {
    const event = await createEvent(organizer.id, parsed.data);
    eventId = event.id;
  } catch (error) {
    if (isCheckViolation(error)) return { values, errors: {}, formError: EVENT_MESSAGES.genericError, submittedAt };
    throw error;
  }
  revalidatePath("/organizador");
  redirect(managePath(eventId));
}

export async function updateEventAction(_prev: EventFormState, formData: FormData): Promise<EventFormState> {
  const eventId = field(formData, "eventId");
  const organizer = await requireOrganizer(managePath(eventId));
  const values = rawInput(formData);
  const submittedAt = Date.now();
  const parsed = parseEventInput(values);
  if (!parsed.ok) return { values, errors: parsed.errors, submittedAt };

  let result;
  try {
    result = await updateEvent(organizer.id, eventId, parsed.data);
  } catch (error) {
    if (isCheckViolation(error)) return { values, errors: {}, formError: EVENT_MESSAGES.genericError, submittedAt };
    throw error;
  }
  if (!result.ok) {
    if (result.reason === "capacity_below_reserved") {
      return { values, errors: { capacity: EVENT_MESSAGES.capacityBelowReserved }, submittedAt };
    }
    return { values, errors: {}, formError: refusalMessage(result.reason, "update"), submittedAt };
  }
  revalidatePath("/organizador");
  revalidatePath(managePath(eventId));
  return { values, errors: {}, message: EVENT_MESSAGES.saved, submittedAt };
}

export async function publishEventAction(_prev: EventActionState, formData: FormData): Promise<EventActionState> {
  const eventId = field(formData, "eventId");
  const organizer = await requireOrganizer(managePath(eventId));
  const result = await publishEvent(organizer.id, eventId);
  if (!result.ok) return { error: refusalMessage(result.reason, "publish") };
  revalidatePath("/organizador");
  redirect(managePath(eventId));
}

export async function cancelEventAction(_prev: EventActionState, formData: FormData): Promise<EventActionState> {
  const eventId = field(formData, "eventId");
  const organizer = await requireOrganizer(managePath(eventId));
  const result = await cancelEvent(organizer.id, eventId);
  if (!result.ok) return { error: refusalMessage(result.reason, "cancel") };
  revalidatePath("/organizador");
  redirect(managePath(eventId));
}
