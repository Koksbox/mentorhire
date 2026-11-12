import { Link } from "react-router-dom";
import { useState } from "react";
import { api } from "../../api";
import {
  CONTRACT_STATUS,
  ESCROW_STATUS,
  MILESTONE_STATUS,
  labelOf,
  toneOfStatus,
} from "../../labels";
import { Banner, EmptyState, ErrorText, LoadingBlock, PageHeader, Panel, StatusPill } from "../../components/ui";
import { useApi, useToast } from "../../hooks/useApi";

export default function CompanyContracts() {
  const contracts = useApi("/contracts/");
  const { msg, flash } = useToast();
  const [busy, setBusy] = useState(null);

  async function approve(id) {
    setBusy(id);
    try {
      await api(`/milestones/${id}/approve/`, { method: "POST", body: "{}" });
      flash(`Этап #${id} оплачен — средства ушли ментору`);
      await contracts.reload();
    } catch (err) {
      flash(String(err.message));
    } finally {
      setBusy(null);
    }
  }

  if (contracts.loading) return <LoadingBlock />;

  const list = contracts.data || [];
  const waiting = list.flatMap((c) => (c.milestones || []).filter((m) => m.status === "submitted")).length;

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow="Шаг: этапы и оплата"
        title="Контракты и escrow"
        subtitle="Подтверждаете этапы — деньги уходят ментору. Задачи студентов здесь не правятся."
      />
      <Banner>{msg}</Banner>
      <ErrorText>{contracts.error}</ErrorText>

      {waiting > 0 && (
        <p className="inline-callout">
          Ждут вашего подтверждения: <strong>{waiting}</strong>. Кнопка «Подтвердить выплату» ниже.
        </p>
      )}

      {list.length === 0 ? (
        <Panel>
          <EmptyState
            title="Контрактов нет"
            text="Сначала создайте запрос и выберите ментора."
            action={<Link className="btn primary" to="/company/requests">К запросам</Link>}
          />
        </Panel>
      ) : (
        list.map((c) => (
          <Panel
            key={c.id}
            title={`#${c.id} ${c.request_title}`}
            subtitle={`Ментор ${c.mentor_name} · ${labelOf(ESCROW_STATUS, c.escrow_status)} · удержано ${c.escrow_held}`}
            accent={c.status === "active"}
            actions={
              <StatusPill tone={toneOfStatus("contract", c.status)}>
                {labelOf(CONTRACT_STATUS, c.status)}
              </StatusPill>
            }
          >
            <ul className="milestones">
              {(c.milestones || []).map((m) => (
                <li key={m.id}>
                  <span>
                    <strong>
                      {m.order}. {m.title}
                    </strong>
                    <em>
                      {" "}
                      · {m.amount} · {labelOf(MILESTONE_STATUS, m.status)}
                    </em>
                    {m.criteria ? <p className="hint">{m.criteria}</p> : null}
                  </span>
                  {m.status === "submitted" && (
                    <button className="btn primary" disabled={busy === m.id} onClick={() => approve(m.id)}>
                      Подтвердить выплату
                    </button>
                  )}
                </li>
              ))}
            </ul>
            <div className="panel-footer-links">
              <Link className="btn ghost" to="/company/candidates">
                Смотреть кандидатов →
              </Link>
            </div>
          </Panel>
        ))
      )}
    </div>
  );
}
