const FLOWS = {
  company: [
    { title: "Вы ↔ ментор", text: "Запрос → матчинг → контракт → escrow → подтверждение этапов" },
    { title: "Вы ↔ студент", text: "Смотрите прогресс · интервью · оффер / отказ (без микроменеджмента задач)" },
    { title: "Ментор ↔ студент", text: "Ментор сам выбирает студентов и ведёт обучение" },
  ],
  mentor: [
    { title: "Вы ↔ компания", text: "Контракт · сдаёте этапы · получаете выплату после approve" },
    { title: "Вы ↔ студент", text: "Пул → выбор · задачи · ревью · «готов к приёмке»" },
    { title: "Компания ↔ студент", text: "Компания видит прогресс и решает о найме" },
  ],
  student: [
    { title: "Вы ↔ ментор", text: "Заявка / выбор ментором · задачи · фидбек · доработки" },
    { title: "Вы ↔ компания", text: "Прогресс виден HR · интервью · оффер под вакансию" },
    { title: "Ментор ↔ компания", text: "Оплата ментору по этапам через escrow" },
  ],
  admin: [
    { title: "Платформа", text: "GMV · комиссия · споры · аудит ledger" },
  ],
};

export default function FlowMap({ role }) {
  const items = FLOWS[role] || [];
  return (
    <section className="flow-map">
      {items.map((item) => (
        <article key={item.title} className="flow-card">
          <h3>{item.title}</h3>
          <p>{item.text}</p>
        </article>
      ))}
    </section>
  );
}
