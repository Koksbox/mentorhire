import { useMemo, useState } from "react";
import { api } from "../../api";
import { TextInput } from "../../components/FormFields";
import { Banner, EmptyState, ErrorText, LoadingBlock, PageHeader, Panel } from "../../components/ui";
import { useApi, useToast } from "../../hooks/useApi";

function Tree({ nodes, onDelete, onRename }) {
  if (!nodes?.length) return null;
  return (
    <ul className="skill-tree">
      {nodes.map((node) => (
        <li key={node.id}>
          <div className="skill-tree-row">
            <strong>{node.name}</strong>
            <button type="button" className="btn" onClick={() => onRename(node)}>
              Изменить
            </button>
            <button type="button" className="btn danger" onClick={() => onDelete(node)}>
              Удалить
            </button>
          </div>
          <Tree nodes={node.children} onDelete={onDelete} onRename={onRename} />
        </li>
      ))}
    </ul>
  );
}

function flatten(nodes, depth = 0, acc = []) {
  (nodes || []).forEach((node) => {
    acc.push({ id: node.id, label: `${"— ".repeat(depth)}${node.name}` });
    flatten(node.children, depth + 1, acc);
  });
  return acc;
}

export default function AdminSkills() {
  const tree = useApi("/skills/tree/");
  const { msg, flash } = useToast();
  const [name, setName] = useState("");
  const [parent, setParent] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);

  const parents = useMemo(() => flatten(tree.data || []), [tree.data]);

  async function createSkill(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await api("/skills/", {
        method: "POST",
        body: JSON.stringify({
          name,
          description,
          parent: parent ? Number(parent) : null,
        }),
      });
      flash("Навык добавлен в справочник");
      setName("");
      setDescription("");
      await tree.reload();
    } catch (err) {
      flash(String(err.message));
    } finally {
      setBusy(false);
    }
  }

  async function rename(node) {
    const next = window.prompt("Новое название", node.name);
    if (next === null) return;
    const name = next.trim();
    if (!name) {
      flash("Пустое название не сохраняется");
      return;
    }
    try {
      await api(`/skills/${node.id}/`, {
        method: "PATCH",
        body: JSON.stringify({ name }),
      });
      flash("Навык обновлён");
      await tree.reload();
    } catch (err) {
      flash(String(err.message));
    }
  }

  async function remove(node) {
    if (!window.confirm(`Удалить «${node.name}»? Если есть связи, сервер откажет.`)) return;
    try {
      await api(`/skills/${node.id}/`, { method: "DELETE" });
      flash("Навык удалён");
      await tree.reload();
    } catch (err) {
      flash(String(err.message));
    }
  }

  if (tree.loading) return <LoadingBlock />;

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow="Админ"
        title="Справочник навыков"
        subtitle="Дерево, по которому компании и менторы описывают стек."
      />
      <Banner>{msg}</Banner>
      <ErrorText onRetry={tree.reload}>{tree.error}</ErrorText>

      <Panel title="Новый навык" accent>
        <form className="stack" onSubmit={createSkill}>
          <TextInput label="Название" value={name} onChange={setName} />
          <label className="field">
            Родитель
            <select value={parent} onChange={(e) => setParent(e.target.value)}>
              <option value="">Корень</option>
              {parents.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <TextInput label="Описание" value={description} onChange={setDescription} rows={2} />
          <button className="btn primary" disabled={busy || !name.trim()}>
            Добавить
          </button>
        </form>
      </Panel>

      <Panel title="Дерево">
        {(tree.data || []).length === 0 ? (
          <EmptyState title="Справочник пуст" />
        ) : (
          <Tree nodes={tree.data} onDelete={remove} onRename={rename} />
        )}
      </Panel>
    </div>
  );
}
