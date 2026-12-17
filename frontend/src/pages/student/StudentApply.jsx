import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../../api";
import { Banner, ErrorText, LoadingBlock, PageHeader, Panel } from "../../components/ui";
import { useApi, useToast } from "../../hooks/useApi";

export default function StudentApply() {
  const { id } = useParams();
  const navigate = useNavigate();
  const contract = useApi(`/contracts/${id}/`);
  const { msg, flash } = useToast();
  const [letter, setLetter] = useState("");
  const [busy, setBusy] = useState(false);
  const data = contract.data;

  async function submit(e) {
    e.preventDefault();
    if (!letter.trim()) {
      flash("Напишите короткое сопроводительное");
      return;
    }
    setBusy(true);
    try {
      await api(`/contracts/${id}/apply/`, {
        method: "POST",
        body: JSON.stringify({ cover_letter: letter.trim() }),
      });
      flash("Заявка отправлена");
      navigate("/student/applications");
    } catch (err) {
      flash(String(err.message));
    } finally {
      setBusy(false);
    }
  }

  if (contract.loading && !data) return <LoadingBlock />;

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow="Заявка"
        title={data?.request_title || "Контракт"}
        subtitle={data ? `Компания ${data.company_name} · ментор ${data.mentor_name}` : ""}
        actions={<Link className="btn ghost" to="/student/contracts">К списку</Link>}
      />
      <Banner>{msg}</Banner>
      <ErrorText onRetry={contract.reload}>{contract.error}</ErrorText>
      <Panel accent>
        <form className="stack" onSubmit={submit}>
          <label className="field">
            Сопроводительное
            <textarea rows={4} value={letter} onChange={(e) => setLetter(e.target.value)} placeholder="Чем хотите заниматься на этом контракте" />
          </label>
          <button className="btn primary" disabled={busy}>Подать заявку</button>
        </form>
      </Panel>
    </div>
  );
}
