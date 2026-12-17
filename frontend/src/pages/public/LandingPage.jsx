import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../api";
import { useAuth } from "../../auth";
import BrandMark from "../../components/BrandMark";
import SiteFooter from "../../components/SiteFooter";
import { ROLE_HOME } from "../../navConfig";
import { useTheme } from "../../theme";

const STEPS = [
  {
    n: "01",
    title: "Компания описывает вакансию",
    text: "Навыки, контрольная на каждый навык, бюджет и число мест. Сумма резервируется и не уходит ментору сразу.",
  },
  {
    n: "02",
    title: "Студент приходит двумя путями",
    text: "Подаёт заявку сам, если уверен в навыках, или просит компанию подобрать ментора. Компания выбирает ментора — появляется один контракт.",
  },
  {
    n: "03",
    title: "Ментор ведёт и подписывает по очереди",
    text: "Ментор берёт студента в пределах мест и проверяет задачи. Согласие и отчёт идут по цепочке: студент, ментор, компания.",
  },
  {
    n: "04",
    title: "Оплата только за пройденный этап",
    text: "Ментор сдаёт этап, компания платит. При отмене оплачиваются уже сданные этапы, остаток возвращается. Спор замораживает резерв до решения администратора.",
  },
];

const ROLES = [
  {
    title: "Компания",
    text: "Задаёт программу и резерв. Платит за принятый этап, а не за обещание провести курс. Может оспорить результат или закрыть контракт с оплатой пройденного.",
  },
  {
    title: "Ментор",
    text: "Сам набирает студентов в пределах мест, добавляет контрольные и сдаёт этапы. Деньги приходят после подтверждения компании.",
  },
  {
    title: "Студент",
    text: "Находит компанию, сдаёт задачи ментору и подписывает документы первым. Решение о найме остаётся у компании.",
  },
];

const REVIEWS = [
  {
    role: "Компания",
    text: "Бюджет не списывается в начале. Мы смотрим этап и подтверждаем его. Если открыт спор, выплата стоит, пока его не закроют.",
  },
  {
    role: "Ментор",
    text: "Студентов набираю сам, в пределах мест. Задачи, сдача и этап лежат в одном контракте, а не в переписке.",
  },
  {
    role: "Студент",
    text: "Заявка одна. Сразу видно, взяли в обучение или нет, и какие задачи ещё нужно сдать.",
  },
];

const FALLBACK_FAQ = [
  {
    id: "f1",
    question: "Что такое MentorHire?",
    answer:
      "Компания описывает, чему учить под вакансию, и резервирует бюджет. Ментор ведёт студента по задачам и этапам. Деньги уходят ментору после подтверждения этапа.",
  },
  {
    id: "f2",
    question: "Когда ментор получает деньги?",
    answer:
      "После сдачи этапа и оплаты компанией. При отмене контракта оплачиваются только уже сданные этапы, остаток резерва возвращается. Либо компания открывает спор, и деньги замирают.",
  },
  {
    id: "f3",
    question: "Что если возник спор?",
    answer:
      "Резерв замораживается. Администратор выплачивает ментору оспоренный этап или возвращает деньги компании. Пока спор открыт, новая выплата не проходит.",
  },
  {
    id: "f4",
    question: "Как студенту найти компанию?",
    answer:
      "В кабинете есть список компаний. На странице видны суть, открытые вакансии и постоянные менторы. Можно сразу подать заявку или попросить подобрать ментора.",
  },
];

export default function LandingPage() {
  const { user, loading } = useAuth();
  const { theme, toggle } = useTheme();
  const [faq, setFaq] = useState(FALLBACK_FAQ);
  const [openId, setOpenId] = useState(FALLBACK_FAQ[0].id);
  const home = user ? ROLE_HOME[user.role] || "/login" : "";

  useEffect(() => {
    let cancelled = false;
    api("/faq/?audience=all")
      .then((rows) => {
        const common = Array.isArray(rows) ? rows.filter((item) => item.audience === "all") : [];
        if (cancelled || common.length === 0) return;
        setFaq(common);
        setOpenId(common[0].id);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) return <div className="boot-screen">Загрузка MentorHire…</div>;

  return (
    <div className="public-page landing-page" id="top">
      <header className="public-bar">
        <a className="public-logo" href="#top">
          <BrandMark />
        </a>
        <nav className="public-nav">
          <a href="#about">Суть</a>
          <a href="#how">Как устроено</a>
          <a href="#reviews">Отзывы</a>
          <a href="#faq">Вопросы</a>
        </nav>
        <div className="actions">
          <button type="button" className="btn ghost theme-toggle" onClick={toggle}>
            {theme === "dark" ? "Светлая" : "Тёмная"}
          </button>
          {user ? (
            <Link className="btn primary" to={home}>
              Кабинет
            </Link>
          ) : (
            <>
              <Link className="btn ghost" to="/login">
                Войти
              </Link>
              <Link className="btn primary" to="/register">
                Регистрация
              </Link>
            </>
          )}
        </div>
      </header>

      <section className="public-hero">
        <p className="eyebrow">Платформа контрактного обучения</p>
        <h1>Обучение под вакансию, оплата по принятому этапу</h1>
        <p className="lede">
          Компания описывает, кого нужно доучить, и резервирует бюджет. Ментор набирает студентов и ведёт задачи.
          Деньги уходят после того, как компания приняла этап.
        </p>
        <div className="actions">
          {user ? (
            <Link className="btn primary" to={home}>
              Открыть кабинет
            </Link>
          ) : (
            <>
              <Link className="btn primary" to="/register">
                Регистрация
              </Link>
              <Link className="btn" to="/login">
                Войти
              </Link>
            </>
          )}
        </div>
      </section>

      <section className="public-section" id="about">
        <h2>Суть сервиса</h2>
        <p className="page-sub">
          Три роли работают в одном контракте. Компания платит, ментор учит, студент выполняет задания. Администратор
          ведёт справочник навыков и закрывает споры.
        </p>
        <div className="public-grid">
          {ROLES.map((item) => (
            <article key={item.title}>
              <h3>{item.title}</h3>
              <p>{item.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="public-section" id="how">
        <h2>Как это устроено</h2>
        <div className="public-steps">
          {STEPS.map((step) => (
            <article key={step.n}>
              <p className="eyebrow">{step.n}</p>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="public-section" id="reviews">
        <h2>Отзывы</h2>
        <p className="page-sub">Три роли о том, как у них устроена работа на платформе.</p>
        <div className="public-grid">
          {REVIEWS.map((item) => (
            <blockquote key={item.role}>
              <p>{item.text}</p>
              <footer>{item.role}</footer>
            </blockquote>
          ))}
        </div>
      </section>

      <section className="public-section" id="faq">
        <h2>Вопросы</h2>
        <ul className="faq-list public-faq">
          {faq.map((item) => {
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
      </section>

      <SiteFooter />
    </div>
  );
}
