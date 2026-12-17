import { downloadFile } from "../api";

export function formatSize(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} Б`;
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} КБ`;
  return `${(n / (1024 * 1024)).toFixed(1)} МБ`;
}

export default function FileList({ files, taskId, label = "Файлы", onError }) {
  if (!files?.length) return null;
  return (
    <div className="file-list">
      <p className="file-list-label">{label}</p>
      {files.map((file) => (
        <div className="file-row" key={file.id}>
          <div>
            <strong>{file.original_name}</strong>
            <span>{formatSize(file.size)}</span>
          </div>
          <button
            type="button"
            className="btn primary"
            onClick={() =>
              downloadFile(`/tasks/${taskId}/files/${file.id}/`, file.original_name).catch((err) =>
                onError?.(String(err.message))
              )
            }
          >
            Скачать
          </button>
        </div>
      ))}
    </div>
  );
}
