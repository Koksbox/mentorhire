import { Panel } from "./ui";

export default function RoleStory({ items }) {
  return (
    <Panel title="Логика кабинета">
      {items.map((text) => (
        <p className="hint" key={text}>
          {text}
        </p>
      ))}
    </Panel>
  );
}
