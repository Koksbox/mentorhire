import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { api } from "../../api";
import { Banner, EmptyState, ErrorText, LoadingBlock, PageHeader, Panel, StatusPill } from "../../components/ui";
import { useApi, useToast } from "../../hooks/useApi";

const TYPE_HINT = {
  mentoring_agreement: "Компания → ментор",
  training_consent: "Студент → ментор → компания",
  work_report: "Студент → ментор → компания",
  milestone_act: "Ментор → компания",
  offer_letter: "Компания → студент",
  completion_cert: "Студент → ментор → компания",
  nda: "NDA",
};

const PARTY = {
  company: "Компания",
  mentor: "Ментор",
  student: "Студент",
  admin: "Админ",
};

const SIG = {
  pending: "Ждёт",
  signed: "Подписано",
  rejected: "Отклонено",
};

function routeOf(doc) {
  return (doc.signatures || [])
    .map((item) => PARTY[item.party_role] || item.party_role)
    .join(" → ");
}

export default function DocumentsPage({ roleLabel = "Документооборот" }) {
  const { id } = useParams();
  const { pathname } = useLocation();
  const listPath = pathname.replace(/\/\d+$/, "");
  const docs = useApi("/documents/");
  const pending = useApi("/documents/?pending_me=1");
  const { msg, flash } = useToast();
  const [selected, setSelected] = useState(null);
  const [filter, setFilter] = useState("pending");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!id) return undefined;
    let cancelled = false;
    api(`/documents/${id}/`)
      .then((detail) => {
        if (!cancelled) setSelected(detail);
      })
      .catch((err) => {
        if (!cancelled) flash(String(err.message));
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  const filtered = useMemo(() => {
    const list = docs.data || [];
    if (filter === "pending") return list.filter((d) => d.my_signature?.can_sign);
    if (filter === "signed") return list.filter((d) => d.status === "signed");
    return list;
  }, [docs.data, filter]);

  async function sign(accept) {
    if (!selected) return;
    setBusy(true);
    try {
      const updated = await api(`/documents/${selected.id}/sign/`, {
        method: "POST",
        body: JSON.stringify({ accept, comment: accept ? "Подписано в кабинете" : "Отклонено" }),
      });
      setSelected(updated);
      flash(accept ? "Документ подписан" : "Документ отклонён");
      await docs.reload();
      await pending.reload();
    } catch (err) {
      flash(String(err.message));
    } finally {
      setBusy(false);
    }
  }

  if (id) {
    return (
      <div className="stack-page">
        <PageHeader
          eyebrow={roleLabel}
          title={selected?.title || "Документ"}
          subtitle={selected ? selected.doc_type_label : ""}
          actions={<Link className="btn ghost" to={listPath}>К списку</Link>}
        />
        <Banner>{msg}</Banner>
        {!selected ? (
          <LoadingBlock />
        ) : (
          <Panel accent>
            <div className="stack">
              <StatusPill tone={selected.my_signature?.status === "pending" ? "hot" : "neutral"}>
                {selected.status_label}
              </StatusPill>
              <p className="hint">Маршрут: {routeOf(selected) || "стороны не назначены"}</p>
              <pre className="doc-body">{selected.body}</pre>
              <ul className="list">
                {(selected.signatures || []).map((item) => (
                  <li key={item.id}>
                    <div>
                      <strong>
                        {item.sign_order}. {PARTY[item.party_role] || item.party_role}
                        {" · "}
                        {item.signer_name || "Участник"}
                      </strong>
                      <p>{item.comment || "Подпись ещё не стоит"}</p>
                    </div>
                    <StatusPill tone={item.status === "pending" ? "hot" : item.status === "signed" ? "ok" : "neutral"}>
                      {SIG[item.status] || item.status}
                    </StatusPill>
                  </li>
                ))}
              </ul>
              {selected.my_signature?.can_sign && (
                <div className="actions">
                  <button className="btn primary" disabled={busy} onClick={() => sign(true)}>Подписать</button>
                  <button className="btn danger" disabled={busy} onClick={() => sign(false)}>Отклонить</button>
                </div>
              )}
              {selected.my_signature?.status === "pending" && !selected.my_signature.can_sign && (
                <p className="hint">
                  {selected.my_signature.wait_reason || "Сейчас очередь предыдущей стороны. Ваша подпись откроется после неё."}
                </p>
              )}
            </div>
          </Panel>
        )}
      </div>
    );
  }

  if (docs.loading && !docs.data) return <LoadingBlock />;

  const pendingCount = (pending.data || []).length;

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow={roleLabel}
        title="Документы"
        subtitle={pendingCount ? `Ждут вашей подписи: ${pendingCount}` : "Документ идёт по очереди сторон. Текст пока заглушка."}
      />
      <Banner>{msg}</Banner>
      <ErrorText onRetry={docs.reload}>{docs.error}</ErrorText>

      <div className="chips">
        {[
          ["pending", "Моя подпись"],
          ["all", "Все"],
          ["signed", "Подписанные"],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`chip ${filter === key ? "on" : ""}`}
            onClick={() => setFilter(key)}
          >
            {label}
          </button>
        ))}
      </div>

      <Panel accent>
        {filtered.length === 0 ? (
          <EmptyState title={filter === "pending" ? "Подписывать нечего" : "Документов нет"} />
        ) : (
          <ul className="list">
            {filtered.map((d) => (
              <li key={d.id}>
                <div>
                  <strong>{d.title}</strong>
                  <p>{d.doc_type_label}</p>
                  <p>{routeOf(d) || TYPE_HINT[d.doc_type] || ""}</p>
                </div>
                <div className="actions">
                  <StatusPill tone={d.my_signature?.status === "pending" ? "hot" : "neutral"}>
                    {d.status_label}
                  </StatusPill>
                  <Link className="btn" to={`${listPath}/${d.id}`}>Открыть</Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
