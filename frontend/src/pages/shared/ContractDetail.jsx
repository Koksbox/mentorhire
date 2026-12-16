import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../../api";
import {
  CONTRACT_STATUS,
  ESCROW_STATUS,
  MILESTONE_STATUS,
  labelOf,
  toneOfStatus,
} from "../../labels";
import { Banner, EmptyState, ErrorText, LoadingBlock, Modal, PageHeader, Panel, StatusPill } from "../../components/ui";
import { useApi, useToast } from "../../hooks/useApi";

export default function ContractDetail({ role }) {
  const { id } = useParams();
  const contract = useApi(`/contracts/${id}/`);
  const enrollments = useApi("/enrollments/");
  const { msg, flash } = useToast();
  const [busy, setBusy] = useState(null);
  const [disputeFor, setDisputeFor] = useState(null);
  const [reason, setReason] = useState("");

  const back = role === "company" ? "/company/contracts" : "/mentor/contracts";
  const data = contract.data;

  async function approve(milestoneId) {
    if (!window.confirm("Подтвердить выплату по этапу? Средства уйдут ментору.")) return;
    setBusy(milestoneId);
    try {
      await api(`/milestones/${milestoneId}/approve/`, {
        method: "POST",
        body: JSON.stringify({ event_id: crypto.randomUUID() }),
      });
      flash("Этап оплачен");
      await contract.reload();
    } catch (err) {
      flash(String(err.message));
    } finally {
      setBusy(null);
    }
  }

  async function submit(milestoneId) {
    setBusy(milestoneId);
    try {
      await api(`/milestones/${milestoneId}/submit/`, { method: "POST", body: "{}" });
      flash("Этап отправлен компании");
      await contract.reload();
    } catch (err) {
      flash(String(err.message));
    } finally {
      setBusy(null);
    }
  }

  async function cancelContract() {
    if (!window.confirm("Отменить контракт? Новые выплаты остановятся, удержанное вернётся один раз.")) return;
    setBusy("cancel");
    try {
      await api(`/contracts/${id}/cancel/`, { method: "POST", body: "{}" });
      flash("Контракт отменён");
      await contract.reload();
    } catch (err) {
      flash(String(err.message));
    } finally {
      setBusy(null);
    }
  }

  async function openDispute(e) {
    e.preventDefault();
    setBusy("dispute");
    try {
      await api("/disputes/open/", {
        method: "POST",
        body: JSON.stringify({
          contract: Number(id),
          milestone: disputeFor,
          reason,
        }),
      });
      flash("Спор открыт, escrow заморожен");
      setDisputeFor(null);
      await contract.reload();
    } catch (err) {
      flash(String(err.message));
    } finally {
      setBusy(null);
    }
  }

  if (contract.loading) return <LoadingBlock />;
  if (!data) {
    return (
      <div className="stack-page">
        <ErrorText onRetry={contract.reload}>{contract.error || "Контракт не найден"}</ErrorText>
        <Link className="btn ghost" to={back}>К списку</Link>
      </div>
    );
  }

  const people = (enrollments.data || []).filter((item) => String(item.contract) === String(data.id));

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow={role === "company" ? "Компания" : "Ментор"}
        title={`#${data.id} ${data.request_title}`}
        subtitle={
          role === "company"
            ? `Ментор ${data.mentor_name} · ${labelOf(ESCROW_STATUS, data.escrow_status)} · удержано ${data.escrow_held}`
            : `Компания ${data.company_name} · ${labelOf(ESCROW_STATUS, data.escrow_status)} · удержано ${data.escrow_held}`
        }
        actions={
          <div className="actions">
            <StatusPill tone={toneOfStatus("contract", data.status)}>
              {labelOf(CONTRACT_STATUS, data.status)}
            </StatusPill>
            {data.status !== "cancelled" && data.status !== "completed" && (
              <button type="button" className="btn danger" disabled={busy === "cancel"} onClick={cancelContract}>
                Отменить
              </button>
            )}
            <Link className="btn ghost" to={back}>К списку</Link>
          </div>
        }
      />
      <Banner>{msg}</Banner>
      <ErrorText onRetry={contract.reload}>{contract.error}</ErrorText>

      <Panel title="Этапы" accent>
        {(data.milestones || []).length === 0 ? (
          <EmptyState title="Этапов нет" />
        ) : (
          <ul className="milestones">
            {data.milestones.map((milestone) => (
              <li key={milestone.id}>
                <span>
                  <strong>
                    {milestone.order}. {milestone.title}
                  </strong>
                  <em>
                    {" "}
                    · {milestone.amount} · {labelOf(MILESTONE_STATUS, milestone.status)}
                  </em>
                  {milestone.criteria ? <p className="hint">{milestone.criteria}</p> : null}
                </span>
                <div className="actions">
                  {role === "company" && milestone.status === "submitted" && (
                    <button className="btn primary" disabled={busy === milestone.id} onClick={() => approve(milestone.id)}>
                      Подтвердить выплату
                    </button>
                  )}
                  {role === "mentor" && milestone.status === "pending" && (
                    <button className="btn primary" disabled={busy === milestone.id} onClick={() => submit(milestone.id)}>
                      Сдать этап
                    </button>
                  )}
                  {["pending", "submitted"].includes(milestone.status) && (
                    <button className="btn danger" onClick={() => setDisputeFor(milestone.id)}>
                      Открыть спор
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel
        title={role === "mentor" ? "Студенты контракта" : "Кандидаты контракта"}
        actions={
          role === "mentor" ? (
            <Link className="btn" to={`/mentor/contracts/${data.id}/students`}>
              Пул и заявки
            </Link>
          ) : (
            <Link className="btn" to="/company/candidates">
              Все кандидаты
            </Link>
          )
        }
      >
        {people.length === 0 ? (
          <EmptyState
            title="Студентов ещё нет"
            text={role === "mentor" ? "Примите заявки из пула." : "Ментор ещё никого не зачислил."}
          />
        ) : (
          <ul className="list">
            {people.map((person) => (
              <li key={person.id}>
                <div>
                  <strong>{person.student_name}</strong>
                  <p>
                    {person.hire_status} · задач {(person.tasks || []).length}
                  </p>
                </div>
                {role === "mentor" && (
                  <Link className="btn" to={`/mentor/enrollments/${person.id}`}>
                    Обучение
                  </Link>
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {disputeFor && (
        <Modal title="Открыть спор" onClose={() => setDisputeFor(null)}>
          <form className="stack" onSubmit={openDispute}>
            <label className="field">
              Причина
              <textarea rows={4} value={reason} onChange={(e) => setReason(e.target.value)} required />
            </label>
            <button className="btn danger" disabled={busy === "dispute"}>
              Отправить спор
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}
