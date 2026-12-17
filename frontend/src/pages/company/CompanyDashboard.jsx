import { Link } from "react-router-dom";
import NextStep, { companyNextStep } from "../../components/NextStep";
import RoleStory from "../../components/RoleStory";
import { HIRE_STATUS, labelOf } from "../../labels";
import { EmptyState, ErrorText, LoadingBlock, PageHeader, Panel, StatGrid } from "../../components/ui";
import { useApi } from "../../hooks/useApi";

export default function CompanyDashboard() {
  const analytics = useApi("/analytics/company/");
  const contracts = useApi("/contracts/");
  const enrollments = useApi("/enrollments/");
  const requests = useApi("/training-requests/");
  const leads = useApi("/company-leads/");
  if (analytics.loading && contracts.loading) return <LoadingBlock />;

  const contractList = contracts.data || [];
  const enrollmentList = (enrollments.data || []).filter((item) => item.status === "active");
  const requestList = requests.data || [];
  const leadList = leads.data || [];
  const waitingPay = contractList
    .filter((c) => c.status === "active")
    .flatMap((c) => (c.milestones || []).filter((m) => m.status === "submitted").map((m) => ({ ...m, contract: c })));
  const readyCandidates = enrollmentList.filter((e) =>
    ["ready", "interview", "offered"].includes(e.hire_status)
  );

  const next = companyNextStep({
    requests: requestList,
    contracts: contractList,
    enrollments: enrollmentList,
  });

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow="Компания"
        title="Обзор"
        subtitle="Сначала то, что ждёт вас. Списки и детали — в своих разделах."
        actions={
          <Link className="btn" to="/company/requests/new">
            Новый запрос
          </Link>
        }
      />
      <ErrorText>{analytics.error || contracts.error}</ErrorText>

      <NextStep step={next} />
      <RoleStory
        items={[
          "Бюджет лежит в резерве. Ментор получает деньги только после того, как вы подтвердили этап.",
          "Студент может подать заявку сам или попросить подобрать ментора. Оба варианта — в обращениях.",
          "Отмена платит уже сданные этапы и возвращает остаток. Спор замораживает резерв.",
        ]}
      />

      <StatGrid
        items={[
          { value: analytics.data?.contracts_active ?? "—", label: "Активных контрактов", to: "/company/contracts" },
          { value: enrollmentList.length, label: "Студентов в обучении", to: "/company/candidates" },
          { value: waitingPay.length, label: "Ждут вашей оплаты", to: "/company/contracts" },
          { value: readyCandidates.length, label: "Готовы к найму", to: "/company/candidates" },
        ]}
      />

      <Panel title="Сейчас" accent>
        {waitingPay.length === 0 && readyCandidates.length === 0 && leadList.length === 0 ? (
          <EmptyState
            title="Срочных дел нет"
            text="Когда ментор сдаст этап, оплата появится здесь."
            action={<Link className="btn" to="/company/contracts">К контрактам</Link>}
          />
        ) : (
          <ul className="list">
            {waitingPay.slice(0, 3).map((m) => (
              <li key={m.id}>
                <div>
                  <strong>Оплатить: {m.title}</strong>
                  <p>Контракт #{m.contract.id} · {m.amount}</p>
                </div>
                <Link className="btn primary" to={`/company/contracts/${m.contract.id}`}>
                  К выплате
                </Link>
              </li>
            ))}
            {leadList.length > 0 && (
              <li>
                <div>
                  <strong>Обращения студентов: {leadList.length}</strong>
                  <p>Прямая заявка или просьба подобрать ментора</p>
                </div>
                <Link className="btn" to="/company/leads">Открыть</Link>
              </li>
            )}
            {readyCandidates.slice(0, 2).map((e) => (
              <li key={e.id}>
                <div>
                  <strong>{e.student_name}</strong>
                  <p>{labelOf(HIRE_STATUS, e.hire_status)}</p>
                </div>
                <Link className="btn" to={`/company/candidates/${e.id}`}>Открыть</Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
