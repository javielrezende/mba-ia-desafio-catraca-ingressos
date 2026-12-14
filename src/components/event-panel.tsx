import { formatBRL } from "@/lib/money";
import type { EventPanel as EventPanelData } from "@/server/panel/panel";

/**
 * Painel do evento (F07, R12): os seis números na ordem do PRD, cada valor associado ao seu
 * rótulo num par `dt` → `dd` e com um `data-testid` estável (spec A-02, A-03, A-09).
 */
export function EventPanel({ panel }: { panel: EventPanelData }) {
  const items: { label: string; testId: string; value: string }[] = [
    { label: "Confirmados", testId: "panel-confirmed", value: String(panel.confirmed) },
    { label: "Pendentes", testId: "panel-pending", value: String(panel.pending) },
    { label: "Check-ins", testId: "panel-checkins", value: String(panel.checkIns) },
    { label: "Vagas disponíveis", testId: "panel-available", value: String(panel.availableSeats) },
    { label: "Receita", testId: "panel-revenue", value: formatBRL(panel.revenueCents) },
    { label: "Estornados", testId: "panel-refunded", value: String(panel.refunded) },
  ];

  return (
    <section id="painel" className="card" aria-labelledby="painel-title">
      <h2 id="painel-title">Painel</h2>
      <dl className="panel">
        {items.map((item) => (
          <div key={item.testId} className="panel__item">
            <dt>{item.label}</dt>
            <dd data-testid={item.testId}>{item.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
