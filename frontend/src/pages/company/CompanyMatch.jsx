import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../../api";
import CurriculumPanel from "../../components/CurriculumPanel";
import { Banner, EmptyState, ErrorText, LoadingBlock, PageHeader, Panel, StatusPill } from "../../components/ui";
import { useApi, useToast } from "../../hooks/useApi";

export default function CompanyMatch() {
  const { id } = useParams();
  const navigate = useNavigate();
  const request = useApi(`/training-requests/${id}/`);
  const matches = useApi(`/training-requests/${id}/match/`);
  const { msg, flash } = useToast();
  const [busy, setBusy] = useState(null);

  async function closeRequest() {
    if (!window.confirm("Закрыть запрос? Новые менторы на него не подберутся.")) return;
    try {
      await api(`/training-requests/${id}/`, {
        method: "PATCH",
        body: JSON.stringify({ status: "closed" }),
      });
      flash("Запрос закрыт");
      await request.reload();
    } catch (err) {
      flash(String(err.message));
    }
  }

  async function pickMentor(mentorId) {
    const budget = request.data?.budget;
    if (!window.confirm(`Выбрать этого ментора и зарезервировать бюджет ${budget}?`)) return;
    setBusy(mentorId);
    try {
      await api(`/training-requests/${id}/select-mentor/`, {
        method: "POST",
        body: JSON.stringify({ mentor_id: mentorId }),
      });
      flash("Контракт создан, бюджет в escrow");
      navigate("/company/contracts");
    } catch (err) {
      flash(String(err.message));
    } finally {
      setBusy(null);
    }
  }

  if (request.loading || matches.loading) return <LoadingBlock />;

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow="Матчинг"
        title={request.data?.title || "Подбор ментора"}
        subtitle="Score + объяснение: почему ментор подходит под стек вакансии."
        actions={
          <div className="actions">
            {request.data?.status === "open" && (
              <Link className="btn" to={`/company/requests/${id}/edit`}>Изменить</Link>
            )}
            {request.data && request.data.status !== "closed" && request.data.status !== "cancelled" && (
              <button type="button" className="btn" onClick={closeRequest}>Закрыть</button>
            )}
            <Link className="btn ghost" to="/company/requests">К запросам</Link>
          </div>
        }
      />
      <Banner>{msg}</Banner>
      <ErrorText>{request.error || matches.error}</ErrorText>

      <Panel title="Требования запроса">
        <p className="hint">
          Роль: <strong>{request.data?.role_to_train || "—"}</strong> · сфера{" "}
          <strong>{request.data?.domain || "—"}</strong> · уровни{" "}
          <strong>
            {request.data?.entry_level}→{request.data?.target_level}
          </strong>
        </p>
        {request.data?.skills_focus && <p className="hint">Фокус: {request.data.skills_focus}</p>}
        <div className="chips" style={{ marginTop: "0.75rem" }}>
          {(request.data?.required_skills || []).map((s) => (
            <span key={s.skill_id} className="chip on">{s.name} · L{s.level}</span>
          ))}
        </div>
        <p className="hint" style={{ marginTop: "0.75rem" }}>
          Бюджет {request.data?.budget} · нужно {request.data?.headcount} кандидатов · статус{" "}
          <StatusPill>{request.data?.status}</StatusPill>
        </p>
      </Panel>

      <CurriculumPanel requestId={id} canEdit />

      <Panel title="Рекомендованные менторы" accent>
        {(matches.data || []).length === 0 ? (
          <EmptyState title="Нет подходящих менторов" text="Расширьте стек или ёмкость" />
        ) : (
          <ul className="match-grid">
            {(matches.data || []).map((m) => (
              <li key={m.mentor_id} className="match-card">
                <div className="match-score">{m.score_pct}%</div>
                <div>
                  <strong>{m.mentor_name} — {m.score_pct}%</strong>
                  <p>{m.explanation}</p>
                  <p className="hint">мест: {m.remaining_capacity} · рейтинг {m.rating}</p>
                </div>
                <button
                  className="btn primary"
                  disabled={busy === m.mentor_id}
                  onClick={() => pickMentor(m.mentor_id)}
                >
                  Выбрать ментора
                </button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
