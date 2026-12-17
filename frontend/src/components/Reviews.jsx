import { useState } from "react";
import { api } from "../api";
import { TextInput } from "./FormFields";
import { EmptyState, ErrorText, Panel } from "./ui";
import { useApi } from "../hooks/useApi";

export function ReviewList({ userId, title = "Отзывы" }) {
  const reviews = useApi(userId ? `/users/${userId}/reviews/` : null, { enabled: Boolean(userId) });
  return (
    <Panel title={title}>
      <ErrorText>{reviews.error}</ErrorText>
      {(reviews.data || []).length === 0 ? (
        <EmptyState title="Отзывов пока нет" />
      ) : (
        <div className="task-list">
          {(reviews.data || []).map((review) => (
            <article className="task-card" key={review.id}>
              <header>
                <h3>{review.author_name || "Участник"}</h3>
                <span className="hint">{review.rating} / 5</span>
              </header>
              <p>{review.text}</p>
            </article>
          ))}
        </div>
      )}
    </Panel>
  );
}

export function ReviewBlock({ userId, listTitle = "Отзывы", formTitle = "Оставить отзыв" }) {
  const reviews = useApi(userId ? `/users/${userId}/reviews/` : null, { enabled: Boolean(userId) });
  return (
    <>
      <Panel title={listTitle}>
        <ErrorText>{reviews.error}</ErrorText>
        {(reviews.data || []).length === 0 ? (
          <EmptyState title="Отзывов пока нет" />
        ) : (
          <div className="task-list">
            {(reviews.data || []).map((review) => (
              <article className="task-card" key={review.id}>
                <header>
                  <h3>{review.author_name || "Участник"}</h3>
                  <span className="hint">{review.rating} / 5</span>
                </header>
                <p>{review.text}</p>
              </article>
            ))}
          </div>
        )}
      </Panel>
      <ReviewForm userId={userId} title={formTitle} onDone={reviews.reload} />
    </>
  );
}

export function ReviewForm({ userId, title = "Оставить отзыв", onDone }) {
  const [rating, setRating] = useState("5");
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState("");

  if (!userId) return null;

  async function send(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await api(`/users/${userId}/reviews/`, {
        method: "POST",
        body: JSON.stringify({ rating: Number(rating), text }),
      });
      setText("");
      setDone("Отзыв сохранён");
      if (onDone) onDone();
    } catch (err) {
      setError(String(err.message || err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel title={title}>
      <form className="stack" onSubmit={send}>
        <label className="field">
          Оценка
          <select value={rating} onChange={(event) => setRating(event.target.value)}>
            <option value="5">5 — отлично</option>
            <option value="4">4</option>
            <option value="3">3</option>
            <option value="2">2</option>
            <option value="1">1</option>
          </select>
        </label>
        <TextInput label="Текст отзыва" value={text} onChange={setText} rows={3} />
        {error ? <p className="hint">{error}</p> : null}
        {done ? <p className="hint">{done}</p> : null}
        <button className="btn primary" type="submit" disabled={busy}>
          Опубликовать
        </button>
      </form>
    </Panel>
  );
}
