import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { api } from "../../api";
import { Banner, EmptyState, ErrorText, LoadingBlock, PageHeader, Panel, StatusPill } from "../../components/ui";
import { useApi, useToast } from "../../hooks/useApi";

export default function MentorStudents() {
  const { id: routeId } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const contracts = useApi("/contracts/");
  const { msg, flash } = useToast();
  const contractId = routeId || params.get("contract");
  const activeId = contractId || String(contracts.data?.[0]?.id || "");
  const [pool, setPool] = useState([]);
  const [apps, setApps] = useState([]);
  const [loadingSide, setLoadingSide] = useState(false);

  const activeContract = useMemo(
    () => (contracts.data || []).find((c) => String(c.id) === String(activeId)),
    [contracts.data, activeId]
  );

  async function loadSide(id) {
    if (!id) return;
    setLoadingSide(true);
    try {
      const [p, a] = await Promise.all([
        api(`/contracts/${id}/student-pool/`),
        api(`/contracts/${id}/applications/`),
      ]);
      setPool(p);
      setApps(a);
    } catch (err) {
      flash(String(err.message));
    } finally {
      setLoadingSide(false);
    }
  }

  useEffect(() => {
    if (activeId) loadSide(activeId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId]);

  async function selectStudent(studentId) {
    try {
      await api(`/contracts/${activeId}/select-student/`, {
        method: "POST",
        body: JSON.stringify({ student_id: studentId }),
      });
      flash("Студент выбран");
      await loadSide(activeId);
    } catch (err) {
      flash(String(err.message));
    }
  }

  if (contracts.loading) return <LoadingBlock />;

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow="Ментор ↔ студент"
        title="Пул и заявки"
        subtitle="Вы сами выбираете, кого учить. Платформа только показывает score. Если мест не осталось, сервер отклонит зачисление."
        actions={routeId ? <Link className="btn ghost" to={`/mentor/contracts/${routeId}`}>К контракту</Link> : null}
      />
      <Banner>{msg}</Banner>
      <ErrorText>{contracts.error}</ErrorText>

      <Panel title="Контракт">
        {(contracts.data || []).length === 0 ? (
          <EmptyState title="Нет контрактов" />
        ) : (
          <div className="chips">
            {(contracts.data || []).map((c) => (
              <button
                key={c.id}
                type="button"
                className={`chip ${String(c.id) === String(activeId) ? "on" : ""}`}
                onClick={() => {
                  if (routeId) navigate(`/mentor/contracts/${c.id}/students`);
                  else setParams({ contract: String(c.id) });
                }}
              >
                #{c.id} {c.request_title}
              </button>
            ))}
          </div>
        )}
        {activeContract && (
          <p className="hint" style={{ marginTop: "0.75rem" }}>
            Компания {activeContract.company_name} · headcount через заявку · escrow {activeContract.escrow_status}
          </p>
        )}
      </Panel>

      {loadingSide ? (
        <LoadingBlock />
      ) : (
        <div className="grid-2">
          <Panel title="Заявки студентов" accent>
            {apps.length === 0 ? (
              <EmptyState title="Заявок нет" text="Студенты могут подать заявку сами" />
            ) : (
              <ul className="list">
                {apps.map((a) => (
                  <li key={a.id}>
                    <div>
                      <strong>{a.student_name}</strong>
                      <p>{a.cover_letter || "Без сопроводительного"}</p>
                    </div>
                    <div className="actions">
                      <StatusPill>{a.status}</StatusPill>
                      {a.status === "applied" && (
                        <button className="btn primary" onClick={() => selectStudent(a.student)}>Взять</button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Рекомендованный пул">
            {pool.length === 0 ? (
              <EmptyState title="Пул пуст" />
            ) : (
              <ul className="list">
                {pool.map((s) => (
                  <li key={s.student_id}>
                    <div>
                      <strong>{s.student_name} · {s.score_pct}%</strong>
                      <p>{s.explanation}</p>
                      <p className="hint">
                        {s.target_role || s.goal || "цель не указана"} · L{s.current_level}→L{s.desired_level}
                        {s.skills_want ? ` · хочет: ${s.skills_want}` : ""}
                      </p>
                    </div>
                    <button className="btn primary" onClick={() => selectStudent(s.student_id)}>Выбрать</button>
                  </li>
                ))}

              </ul>
            )}
          </Panel>
        </div>
      )}
    </div>
  );
}
