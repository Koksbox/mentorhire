import { useMemo, useState } from "react";
import { EmptyState, ErrorText, LoadingBlock, PageHeader, Panel } from "../../components/ui";
import { useApi } from "../../hooks/useApi";

export default function FaqPage({ audience = "all", title = "FAQ" }) {
  const faq = useApi(`/faq/?audience=${audience}`);
  const [openId, setOpenId] = useState(null);

  const grouped = useMemo(() => {
    const map = new Map();
    for (const item of faq.data || []) {
      const key = item.category || "Общее";
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(item);
    }
    return [...map.entries()];
  }, [faq.data]);

  if (faq.loading) return <LoadingBlock />;

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow="Справка"
        title={title}
        subtitle="Ответы по ролям, escrow, матчингу и документообороту — удобно для защиты и онбординга."
      />
      <ErrorText>{faq.error}</ErrorText>

      {grouped.length === 0 ? (
        <Panel>
          <EmptyState title="FAQ пока пуст" text="Запустите seed_faq_docs" />
        </Panel>
      ) : (
        grouped.map(([category, items]) => (
          <Panel key={category} title={category} accent>
            <ul className="faq-list">
              {items.map((item) => {
                const opened = openId === item.id;
                return (
                  <li key={item.id} className={`faq-item ${opened ? "open" : ""}`}>
                    <button type="button" className="faq-q" onClick={() => setOpenId(opened ? null : item.id)}>
                      <span>{item.question}</span>
                      <em>{opened ? "−" : "+"}</em>
                    </button>
                    {opened && <div className="faq-a">{item.answer}</div>}
                  </li>
                );
              })}
            </ul>
          </Panel>
        ))
      )}
    </div>
  );
}
