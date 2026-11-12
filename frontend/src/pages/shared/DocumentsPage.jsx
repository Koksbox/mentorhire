import { useMemo, useState } from "react";
import { api } from "../../api";
import { Banner, EmptyState, ErrorText, LoadingBlock, PageHeader, Panel, StatusPill } from "../../components/ui";
import { useApi, useToast } from "../../hooks/useApi";

const TYPE_HINT = {
  mentoring_agreement: "Компания ↔ ментор",
  training_consent: "Студент ↔ ментор",
  milestone_act: "Акт этапа · escrow",
  offer_letter: "Оффер компании",
  completion_cert: "Сертификат",
  nda: "NDA",
};

export default function DocumentsPage({ roleLabel = "Документооборот" }) {
  const docs = useApi("/documents/");
  const pending = useApi("/documents/?pending_me=1");
  const { msg, flash } = useToast();
  const [selected, setSelected] = useState(null);
  const [filter, setFilter] = useState("all");
  const [busy, setBusy] = useState(false);

  const filtered = useMemo(() => {
    const list = docs.data || [];
    if (filter === "pending") return list.filter((d) => d.my_signature?.status === "pending");
    if (filter === "signed") return list.filter((d) => d.status === "signed");
    return list;
  }, [docs.data, filter]);

  async function openDoc(id) {
    try {
      const detail = await api(`/documents/${id}/`);
      setSelected(detail);
    } catch (err) {
      flash(String(err.message));
    }
  }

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

  if (docs.loading) return <LoadingBlock />;

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow={roleLabel}
        title="Документы"
        subtitle="Договоры, согласия, акты этапов и офферы. Подписи сторон закрывают юридический контур сделки."
      />
      <Banner>{msg}</Banner>
      <ErrorText>{docs.error}</ErrorText>

      <section className="stats">
        <div>
          <strong>{(docs.data || []).length}</strong>
          <span>всего документов</span>
        </div>
        <div>
          <strong>{(pending.data || []).length}</strong>
          <span>ждут вашей подписи</span>
        </div>
        <div>
          <strong>{(docs.data || []).filter((d) => d.status === "signed").length}</strong>
          <span>полностью подписаны</span>
        </div>
      </section>

      <div className="chips">
        {[
          ["all", "Все"],
          ["pending", "Моя подпись"],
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

      <div className="grid-2">
        <Panel title="Реестр" accent>
          {filtered.length === 0 ? (
            <EmptyState title="Документов нет" text="Они появятся при контракте, зачислении, этапе или оффере" />
          ) : (
            <ul className="list">
              {filtered.map((d) => (
                <li key={d.id}>
                  <div>
                    <strong>{d.title}</strong>
                    <p>
                      {d.doc_type_label} · {TYPE_HINT[d.doc_type] || ""}
                    </p>
                  </div>
                  <div className="actions">
                    <StatusPill tone={d.my_signature?.status === "pending" ? "hot" : "neutral"}>
                      {d.status_label}
                    </StatusPill>
                    <button className="btn" onClick={() => openDoc(d.id)}>
                      Открыть
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title={selected ? selected.title : "Просмотр"}>
          {!selected ? (
            <EmptyState title="Выберите документ" text="Слева откройте карточку из реестра" />
          ) : (
            <div className="stack">
              <div className="actions">
                <StatusPill tone="hot">{selected.status_label}</StatusPill>
                <StatusPill>{selected.doc_type_label}</StatusPill>
              </div>
              <pre className="doc-body">{selected.body}</pre>
              <h3>Подписи сторон</h3>
              <ul className="list compact">
                {(selected.signatures || []).map((s) => (
                  <li key={s.id}>
                    <div>
                      <strong>
                        {s.signer_name || s.signer} · {s.party_role}
                      </strong>
                      <p>{s.comment || "—"}</p>
                    </div>
                    <StatusPill tone={s.status === "pending" ? "hot" : "neutral"}>{s.status}</StatusPill>
                  </li>
                ))}
              </ul>
              {selected.my_signature?.status === "pending" && (
                <div className="actions">
                  <button className="btn primary" disabled={busy} onClick={() => sign(true)}>
                    Подписать
                  </button>
                  <button className="btn danger" disabled={busy} onClick={() => sign(false)}>
                    Отклонить
                  </button>
                </div>
              )}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
