import { Link } from "react-router-dom";

/** Карточка «что сделать сейчас» — одно главное действие */
export default function NextStep({ step, tone = "accent" }) {
  if (!step) return null;
  return (
    <aside className={`next-step ${tone}`}>
      <div className="next-step-copy">
        <p className="eyebrow">{step.eyebrow || "Следующий шаг"}</p>
        <h2>{step.title}</h2>
        {step.text && <p>{step.text}</p>}
      </div>
      {step.to && (
        <Link className="btn primary" to={step.to}>
          {step.cta || "Перейти"}
        </Link>
      )}
      {step.onClick && !step.to && (
        <button type="button" className="btn primary" onClick={step.onClick}>
          {step.cta || "Сделать"}
        </button>
      )}
    </aside>
  );
}

function liveEnrollments(enrollments) {
  return enrollments.filter((item) => item.status === "active");
}

export function companyNextStep({ requests = [], contracts = [], enrollments = [] }) {
  const current = liveEnrollments(enrollments);
  const waitingPay = contracts
    .filter((c) => c.status === "active")
    .flatMap((c) => (c.milestones || []).filter((m) => m.status === "submitted"));
  if (waitingPay.length) {
    return {
      eyebrow: "Срочно",
      title: waitingPay.length === 1 ? "Подтвердите этап к оплате" : `Подтвердите ${waitingPay.length} этапа к оплате`,
      text: "Ментор сдал работу — без вашего подтверждения выплата не уйдёт.",
      cta: "К контрактам",
      to: "/company/contracts",
    };
  }

  const hireReady = current.filter((e) =>
    ["ready", "interview", "offered"].includes(e.hire_status)
  );
  if (hireReady.length) {
    return {
      eyebrow: "Найм",
      title: `${hireReady.length} кандидат(ов) ждут решения`,
      text: "Проверьте прогресс, назначьте интервью или выдайте оффер.",
      cta: "К кандидатам",
      to: "/company/candidates",
    };
  }

  const openReq = requests.filter((r) => r.status === "open");
  if (openReq.length) {
    return {
      eyebrow: "Подбор",
      title: "Выберите ментора по открытому запросу",
      text: "Без ментора обучение и escrow не стартуют.",
      cta: "Подобрать ментора",
      to: `/company/requests/${openReq[0].id}/match`,
    };
  }

  if (!contracts.length && !requests.length) {
    return {
      eyebrow: "Старт",
      title: "Создайте первый запрос на обучение",
      text: "Укажите роль, уровни и бюджет — платформа подберёт менторов.",
      cta: "Новый запрос",
      to: "/company/requests",
    };
  }

  if (contracts.some((c) => c.status === "active")) {
    return {
      eyebrow: "В работе",
      title: "Обучение идёт — следите за кандидатами",
      text: "Задачи ведёт ментор. Вам нужны только этапы оплаты и найм.",
      cta: "Кандидаты",
      to: "/company/candidates",
    };
  }

  return {
    eyebrow: "Дальше",
    title: "Создайте новый запрос или дождитесь прогресса",
    text: "Можно запустить ещё одну вакансию под другую роль.",
    cta: "Запросы",
    to: "/company/requests",
  };
}

export function mentorNextStep({ contracts = [], enrollments = [] }) {
  const current = liveEnrollments(enrollments);
  const activeContracts = contracts.filter((c) => c.status === "active");
  const reviews = current.flatMap((e) =>
    (e.tasks || []).filter((t) => t.status === "submitted")
  );
  if (reviews.length) {
    return {
      eyebrow: "Ревью",
      title: reviews.length === 1 ? "Одна работа ждёт проверки" : `${reviews.length} работы ждут проверки`,
      text: "Примите или верните на доработку — без этого студент не двигается.",
      cta: "К обучению",
      to: "/mentor/teaching",
    };
  }

  const toSubmit = activeContracts.flatMap((c) =>
    (c.milestones || []).filter((m) => m.status === "pending")
  );
  const hasStudents = current.length > 0;

  if (!activeContracts.length && !contracts.length) {
    return {
      eyebrow: "Ожидание",
      title: "Пока нет контрактов от компаний",
      text: "Заполните профиль и навыки — так вас чаще выбирают в матчинге.",
      cta: "Профиль",
      to: "/mentor/profile",
    };
  }

  if (!hasStudents) {
    return {
      eyebrow: "Набор",
      title: "Выберите студентов на контракт",
      text: "Компания платит за результат — кого учить, решаете вы.",
      cta: "Пул студентов",
      to: "/mentor/students",
    };
  }

  const training = current.filter((e) => e.hire_status === "training");
  if (training.length) {
    const noTasks = training.filter((e) => !(e.tasks || []).length);
    if (noTasks.length) {
      return {
        eyebrow: "Обучение",
        title: "Выдайте первую задачу студенту",
        text: "Без задач прогресс и готовность к компании не появятся.",
        cta: "Обучение",
        to: "/mentor/teaching",
      };
    }
  }

  if (toSubmit.length && hasStudents) {
    return {
      eyebrow: "Оплата",
      title: "Можно сдать этап компании",
      text: "Когда критерии этапа выполнены — отправьте на подтверждение выплаты.",
      cta: "Сдать этап",
      to: "/mentor/contracts",
    };
  }

  return {
    eyebrow: "В работе",
    title: "Продолжайте обучение и ревью",
    text: "Когда студент готов — отметьте «Готов к компании».",
    cta: "Обучение",
    to: "/mentor/teaching",
  };
}

export function studentNextStep({ contracts = [], enrollments = [] }) {
  const current = liveEnrollments(enrollments);
  const openTasks = current.flatMap((e) =>
    (e.tasks || []).filter((t) => ["todo", "in_progress", "revision"].includes(t.status))
  );
  if (openTasks.length) {
    const needsFix = openTasks.some((t) => t.status === "revision");
    return {
      eyebrow: needsFix ? "Доработка" : "Задачи",
      title: needsFix
        ? "Ментор вернул работу — исправьте и сдайте снова"
        : openTasks.length === 1
          ? "Одна задача ждёт сдачи"
          : `Открытых задач: ${openTasks.length}`,
      text: "Сдайте результат ментору — компания увидит прогресс позже.",
      cta: "К обучению",
      to: "/student/learning",
    };
  }

  const waitingReview = current.flatMap((e) =>
    (e.tasks || []).filter((t) => t.status === "submitted")
  );
  if (waitingReview.length) {
    return {
      eyebrow: "Ожидание",
      title: "Работа на ревью у ментора",
      text: "Можно подготовить следующие материалы или проверить карьерный трек.",
      cta: "Карьера",
      to: "/student/career",
    };
  }

  if (!current.length) {
    const available = contracts.filter((c) => c.status === "active");
    if (available.length) {
      return {
        eyebrow: "Старт",
        title: "Подайте заявку ментору на вакансию",
        text: "Компания не назначает вас напрямую — выбор делает ментор.",
        cta: "Вакансии",
        to: "/student/opportunities",
      };
    }
    return {
      eyebrow: "Ожидание",
      title: "Открытых вакансий пока нет",
      text: "Заполните профиль и навыки — так вас чаще берут из пула.",
      cta: "Профиль",
      to: "/student/profile",
    };
  }

  const stage = current[0]?.hire_status;
  if (["ready", "interview", "offered"].includes(stage)) {
    return {
      eyebrow: "Найм",
      title: "Вы на этапе компании",
      text: "Ментор передал вас HR. Следите за статусом на вкладке «Карьера».",
      cta: "Карьера",
      to: "/student/career",
    };
  }

  if (stage === "hired") {
    return {
      eyebrow: "Готово",
      title: "Вас приняли — поздравляем",
      text: "Документы и детали оффера — в карьере и документах.",
      cta: "Карьера",
      to: "/student/career",
    };
  }

  return {
    eyebrow: "В обучении",
    title: "Ждите задачи от ментора или проверьте профиль",
    text: "Чем точнее цели и навыки, тем релевантнее задания.",
    cta: "Обучение",
    to: "/student/learning",
  };
}

export function companyPathId({ requests = [], contracts = [], enrollments = [] }) {
  if (enrollments.some((e) => ["offered", "hired", "interview"].includes(e.hire_status))) return "hire";
  if (enrollments.length) return "candidates";
  if (contracts.some((c) => (c.milestones || []).some((m) => m.status === "submitted"))) return "escrow";
  if (contracts.some((c) => c.status === "active")) return "escrow";
  if (requests.some((r) => r.status === "open")) return "mentor";
  return "request";
}

export function mentorPathId({ contracts = [], enrollments = [] }) {
  if (!contracts.length) return "contract";
  if (!enrollments.length) return "students";
  if (enrollments.some((e) => (e.tasks || []).some((t) => t.status === "submitted"))) return "teach";
  if (contracts.some((c) => (c.milestones || []).some((m) => m.status === "pending"))) return "milestone";
  if (contracts.some((c) => (c.milestones || []).some((m) => m.status === "approved"))) return "pay";
  return "teach";
}

export function studentPathId({ enrollments = [] }) {
  if (!enrollments.length) return "apply";
  const h = enrollments[0]?.hire_status;
  if (h === "hired" || h === "offered") return "offer";
  if (h === "interview") return "interview";
  if (h === "ready") return "ready";
  return "learn";
}
