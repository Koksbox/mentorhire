import { useState } from "react";
import { Link } from "react-router-dom";
import { ErrorText, LoadingBlock, PageHeader, Panel, StatGrid } from "../../components/ui";
import { useApi } from "../../hooks/useApi";

export default function CompanyAnalytics() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const params = new URLSearchParams();
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  const query = params.toString();
  const analytics = useApi(`/analytics/company/${query ? `?${query}` : ""}`);

  if (analytics.loading && !analytics.data) return <LoadingBlock />;
  const data = analytics.data || {};

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow="Компания"
        title="Аналитика"
        subtitle="Сколько запросов стали контрактами за выбранные даты. Если начало позже конца, отчёт не строится."
      />
      <form className="row" onSubmit={(e) => e.preventDefault()}>
        <label className="field">
          С
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="field">
          По
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
      </form>
      <ErrorText onRetry={analytics.reload}>{analytics.error}</ErrorText>
      <StatGrid
        items={[
          { value: data.requests_total ?? "—", label: "Запросов" },
          { value: data.contracts_total ?? "—", label: "Контрактов" },
          { value: data.contracts_active ?? "—", label: "Активных" },
          { value: data.contracts_completed ?? "—", label: "Завершено" },
          { value: data.students_trained ?? "—", label: "Студентов в обучении" },
        ]}
      />
      <Panel title="Откуда числа" accent>
        <p>
          Период необязателен. Пустые даты — весь срок. Числа приходят из отчёта, страница их не пересчитывает.
        </p>
        <Link className="btn" to="/company/requests">К запросам</Link>
      </Panel>
    </div>
  );
}
