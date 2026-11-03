import { useId, useState, type DragEvent, type ReactNode } from 'react';
import { useClientReady } from './use-client-ready';

export function FileDropzone({
  label,
  description,
  accept,
  multiple = false,
  disabled = false,
  onFiles,
  icon,
}: {
  label: string;
  description: string;
  accept: string;
  multiple?: boolean;
  disabled?: boolean;
  onFiles: (files: File[]) => void;
  icon?: ReactNode;
}) {
  const inputId = useId();
  const ready = useClientReady();
  const [active, setActive] = useState(false);

  const publish = (list: FileList | null) => {
    if (!ready || disabled || !list || list.length === 0) return;
    onFiles([...list]);
  };

  const onDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setActive(false);
    if (disabled || !ready) return;
    publish(event.dataTransfer.files);
  };

  return (
    <label
      htmlFor={inputId}
      onDragOver={(event) => {
        event.preventDefault();
        if (!disabled) setActive(true);
      }}
      onDragLeave={() => setActive(false)}
      onDrop={onDrop}
      className={`file-drop ${active ? 'file-drop-active' : ''} ${disabled ? 'file-drop-disabled' : ''}`}
    >
      {icon ? (
        <span className="file-drop-icon" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      <span className="file-drop-action">{label}</span>
      <span className="file-drop-description">{description}</span>
      <input
        id={inputId}
        className="visually-hidden"
        type="file"
        accept={accept}
        multiple={multiple}
        disabled={disabled || !ready}
        onChange={(event) => {
          publish(event.target.files);
          event.target.value = '';
        }}
      />
    </label>
  );
}
