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
import CurriculumPanel from "../../components/CurriculumPanel";
import { ReviewBlock } from "../../components/Reviews";
import { Banner, EmptyState, ErrorText, LoadingBlock, Modal, PageHeader, Panel, StatusPill } from "../../components/ui";
import { useApi, useToast } from "../../hooks/useApi";

export default function ContractDetail({ role }) {
  const { id } = useParams();
  const contract = useApi(`/contracts/${id}/`);
  const { msg, flash } = useToast();
  const [busy, setBusy] = useState(null);
  const [payId, setPayId] = useState(null);
  const [disputeFor, setDisputeFor] = useState(null);
  const [reason, setReason] = useState("");
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");

  const back = role === "company" ? "/company/contracts" : "/mentor/contracts";
  const data = contract.data;

  async function approve(milestoneId) {
    setBusy(milestoneId);
    try {
      await api(`/milestones/${milestoneId}/approve/`, {
        method: "POST",
        body: JSON.stringify({ event_id: crypto.randomUUID() }),
      });
      flash("Этап оплачен, деньги ушли ментору");
      setPayId(null);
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

  async function settle(choice, text) {
    const reason = (text || "").trim();
    if (reason.length < 10) {
      flash("Опишите причину отмены");
      return;
    }
    setBusy(choice);
    try {
      await api(`/contracts/${id}/settle-cancel/`, {
        method: "POST",
        body: JSON.stringify({ choice, reason }),
      });
      flash(choice === "pay" ? "Пройденные этапы оплачены, контракт закрыт" : "Спор открыт, выплата остановлена");
      setCancelOpen(false);
      setCancelReason("");
      await contract.reload();
    } catch (err) {
      flash(String(err.message));
    } finally {
      setBusy(null);
    }
  }

  async function requestCancel(e) {
    e.preventDefault();
    if (cancelReason.trim().length < 10) {
      flash("Опишите причину отмены");
      return;
    }
    setBusy("cancel");
    try {
      await api(`/contracts/${id}/cancel/`, {
        method: "POST",
        body: JSON.stringify({ reason: cancelReason.trim() }),
      });
      flash("Заявка отправлена администратору");
      setCancelOpen(false);
      setCancelReason("");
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

  const sideLink = role === "mentor"
    ? { to: `/mentor/contracts/${data.id}/students`, label: "Студенты" }
    : { to: "/company/candidates", label: "Кандидаты" };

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
            <Link className="btn" to={sideLink.to}>{sideLink.label}</Link>
            {role === "company" && data.status !== "cancelled" && data.status !== "completed" && !data.cancel_request && (
              <button type="button" className="btn danger" onClick={() => setCancelOpen(true)}>
                Отмена контракта
              </button>
            )}
            {role === "mentor" && data.status !== "cancelled" && data.status !== "completed" && !data.cancel_request && (
              <button type="button" className="btn danger" onClick={() => setCancelOpen(true)}>
                Запросить отмену
              </button>
            )}
            <Link className="btn ghost" to={back}>К списку</Link>
          </div>
        }
      />
      <Banner>{msg}</Banner>
      <ErrorText onRetry={contract.reload}>{contract.error}</ErrorText>
      {data.status === "cancelled" && (
        <p className="hint">
          Контракт отменён. Уже выплаченные этапы остаются у ментора, непройденный резерв возвращён компании. Новая оплата по этому контракту не проходит.
        </p>
      )}

      {data.cancel_request && (
        <Panel
          title="Заявка на отмену"
          subtitle={
            role === "company"
              ? `${data.cancel_request.requested_by_name} просит закрыть контракт. Оплатите пройденные этапы или откройте спор.`
              : `Отправил ${data.cancel_request.requested_by_name}. Компания оплатит пройденные этапы или откроет спор.`
          }
        >
          <p className="quote">
            <strong>Причина</strong>
            {data.cancel_request.reason}
          </p>
          {role === "company" && (
            <div className="actions" style={{ marginTop: "0.85rem" }}>
              <button className="btn primary" disabled={busy === "pay"} onClick={() => settle("pay", data.cancel_request.reason)}>
                Оплатить пройденные этапы
              </button>
              <button className="btn danger" disabled={busy === "dispute"} onClick={() => settle("dispute", data.cancel_request.reason)}>
                Оспорить
              </button>
            </div>
          )}
        </Panel>
      )}

      <CurriculumPanel requestId={data.request} canEdit={data.status !== "cancelled"} />
      <ReviewBlock
        userId={role === "company" ? data.mentor : data.company}
        listTitle={role === "company" ? "Отзывы о менторе" : "Отзывы о компании"}
        formTitle={role === "company" ? "Отзыв о менторе" : "Отзыв о компании"}
      />

      <Panel title="Этапы" accent>
        {(data.milestones || []).length === 0 ? (
          <EmptyState title="Этапов нет" />
        ) : (
          data.milestones.map((milestone) => (
            <article className="work-card" key={milestone.id}>
              <header>
                <h3>
                  {milestone.order}. {milestone.title}
                </h3>
                <StatusPill tone={toneOfStatus("milestone", milestone.status)}>
                  {labelOf(MILESTONE_STATUS, milestone.status)}
                </StatusPill>
              </header>
              <p className="hint">Сумма {milestone.amount}</p>
              {milestone.criteria ? <p className="hint">{milestone.criteria}</p> : null}
              <div className="actions">
                {role === "company" && milestone.status === "submitted" && payId !== milestone.id && (
                  <button className="btn primary" onClick={() => setPayId(milestone.id)}>
                    Оплатить этап
                  </button>
                )}
                {role === "company" && payId === milestone.id && (
                  <>
                    <button className="btn primary" disabled={busy === milestone.id} onClick={() => approve(milestone.id)}>
                      Да, выплатить
                    </button>
                    <button className="btn" type="button" onClick={() => setPayId(null)}>
                      Не сейчас
                    </button>
                  </>
                )}
                {role === "mentor" && milestone.status === "pending" && (
                  <button className="btn primary" disabled={busy === milestone.id} onClick={() => submit(milestone.id)}>
                    Сдать этап
                  </button>
                )}
                {milestone.status === "submitted" && (
                  <button className="btn danger" onClick={() => setDisputeFor(milestone.id)}>
                    Открыть спор
                  </button>
                )}
              </div>
            </article>
          ))
        )}
      </Panel>

      {cancelOpen && role === "company" && (
        <Modal title="Отмена контракта" onClose={() => setCancelOpen(false)}>
          <div className="stack">
            <p className="hint">
              Сданные этапы выплачиваются ментору, остаток резерва возвращается. Оспаривание замораживает деньги до решения администратора.
            </p>
            <label className="field">
              Причина
              <textarea
                rows={4}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Почему контракт нужно закрыть"
                required
              />
            </label>
            <div className="actions">
              <button className="btn primary" type="button" disabled={busy === "pay"} onClick={() => settle("pay", cancelReason)}>
                Оплатить пройденные этапы
              </button>
              <button className="btn danger" type="button" disabled={busy === "dispute"} onClick={() => settle("dispute", cancelReason)}>
                Оспорить
              </button>
            </div>
          </div>
        </Modal>
      )}

      {cancelOpen && role === "mentor" && (
        <Modal title="Запрос на отмену" onClose={() => setCancelOpen(false)}>
          <form className="stack" onSubmit={requestCancel}>
            <p className="hint">Компания оплатит пройденные этапы или откроет спор. Администратор видит заявку.</p>
            <label className="field">
              Причина
              <textarea
                rows={4}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Почему контракт нужно отменить"
                required
              />
            </label>
            <button className="btn danger" disabled={busy === "cancel"}>
              Отправить
            </button>
          </form>
        </Modal>
      )}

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
