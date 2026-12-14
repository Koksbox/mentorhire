import { Link } from "react-router-dom";
import NextStep, { companyNextStep, companyPathId } from "../../components/NextStep";
import PathSteps, { COMPANY_PATH } from "../../components/PathSteps";
import {
  CONTRACT_STATUS,
  ESCROW_STATUS,
  HIRE_STATUS,
  MILESTONE_STATUS,
  labelOf,
  toneOfStatus,
} from "../../labels";
import { Banner, EmptyState, ErrorText, LoadingBlock, PageHeader, Panel, StatGrid, StatusPill } from "../../components/ui";
import { useApi, useToast } from "../../hooks/useApi";

export default function CompanyDashboard() {
  const analytics = useApi("/analytics/company/");
  const contracts = useApi("/contracts/");
  const enrollments = useApi("/enrollments/");
  const requests = useApi("/training-requests/");
  const { msg } = useToast();

  if (analytics.loading && contracts.loading) return <LoadingBlock />;

  const contractList = contracts.data || [];
  const enrollmentList = enrollments.data || [];
  const requestList = requests.data || [];
  const active = contractList.filter((c) => c.status === "active");
  const waitingPay = contractList.flatMap((c) =>
    (c.milestones || []).filter((m) => m.status === "submitted").map((m) => ({ ...m, contract: c }))
  );
  const readyCandidates = enrollmentList.filter((e) =>
    ["ready", "interview", "offered"].includes(e.hire_status)
  );

  const next = companyNextStep({
    requests: requestList,
    contracts: contractList,
    enrollments: enrollmentList,
  });
  const pathId = companyPathId({
    requests: requestList,
    contracts: contractList,
    enrollments: enrollmentList,
  });

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow="Компания"
        title="Обзор"
        subtitle="Один поток: запрос → ментор → оплата этапов → кандидаты → найм."
        actions={
          <Link className="btn" to="/company/requests/new">
            Новый запрос
          </Link>
        }
      />
      <Banner>{msg}</Banner>
      <ErrorText>{analytics.error || contracts.error}</ErrorText>

      <NextStep step={next} />
      <PathSteps steps={COMPANY_PATH} currentId={pathId} title="Ваш путь" />

      <StatGrid
        items={[
          { value: analytics.data?.contracts_active ?? "—", label: "Активных контрактов", to: "/company/contracts" },
          { value: analytics.data?.students_trained ?? "—", label: "Кандидатов в пайплайне", to: "/company/candidates" },
          { value: waitingPay.length, label: "Ждут вашей оплаты", to: "/company/contracts" },
          { value: readyCandidates.length, label: "Готовы к найму", to: "/company/candidates" },
        ]}
      />

      <div className="grid-2">
        <Panel title="Нужно действие" subtitle="Сначала оплата этапов, потом решения по найму">
          {waitingPay.length === 0 && readyCandidates.length === 0 ? (
            <EmptyState
              title="Срочных дел нет"
              text="Когда ментор сдаст этап или кандидат будет готов — задачи появятся здесь."
              action={<Link className="btn" to="/company/requests">К запросам</Link>}
            />
          ) : (
            <ul className="list">
              {waitingPay.map((m) => (
                <li key={m.id}>
                  <div>
                    <strong>Оплатить этап: {m.title}</strong>
                    <p>
                      Контракт #{m.contract.id} · {m.amount} ·{" "}
                      {labelOf(MILESTONE_STATUS, m.status)}
                    </p>
                  </div>
                  <Link className="btn primary" to={`/company/contracts/${m.contract.id}`}>
                    Подтвердить
                  </Link>
                </li>
              ))}
              {readyCandidates.map((e) => (
                <li key={e.id}>
                  <div>
                    <strong>{e.student_name}</strong>
                    <p>{labelOf(HIRE_STATUS, e.hire_status)}</p>
                  </div>
                  <Link className="btn" to="/company/candidates">
                    Решить
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Активные контракты" accent>
          {active.length === 0 ? (
            <EmptyState
              title="Нет активных контрактов"
              text="Создайте запрос и выберите ментора — бюджет уйдёт в escrow."
              action={<Link className="btn primary" to="/company/requests">Создать запрос</Link>}
            />
          ) : (
            <ul className="list">
              {active.map((c) => (
                <li key={c.id}>
                  <div>
                    <strong>
                      #{c.id} {c.request_title}
                    </strong>
                    <p>
                      Ментор {c.mentor_name} · {labelOf(ESCROW_STATUS, c.escrow_status)}
                    </p>
                  </div>
                  <div className="actions">
                    <StatusPill tone={toneOfStatus("contract", c.status)}>
                      {labelOf(CONTRACT_STATUS, c.status)}
                    </StatusPill>
                    <Link className="btn" to={`/company/contracts/${c.id}`}>Открыть</Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
