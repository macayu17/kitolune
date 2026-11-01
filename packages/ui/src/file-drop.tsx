import { useId, useState, type DragEvent } from 'react';

export function FileDropzone({
  label,
  description,
  accept,
  multiple = false,
  disabled = false,
  onFiles,
}: {
  label: string;
  description: string;
  accept: string;
  multiple?: boolean;
  disabled?: boolean;
  onFiles: (files: File[]) => void;
}) {
  const inputId = useId();
  const [active, setActive] = useState(false);

  const publish = (list: FileList | null) => {
    if (!list || list.length === 0) return;
    onFiles([...list]);
  };

  const onDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setActive(false);
    if (disabled) return;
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
      className={`flex min-h-36 cursor-pointer flex-col items-start justify-center rounded-control border border-dashed px-5 py-6 focus-within:outline-2 focus-within:outline-offset-4 focus-within:outline-accent-strong ${
        active ? 'border-accent-strong bg-surface-2' : 'border-line bg-surface'
      } ${disabled ? 'cursor-not-allowed opacity-60' : ''}`}
    >
      <span className="text-base font-medium text-ink">{label}</span>
      <span className="mt-1 max-w-xl text-sm text-muted">{description}</span>
      <input
        id={inputId}
        className="visually-hidden"
        type="file"
        accept={accept}
        multiple={multiple}
        disabled={disabled}
        onChange={(event) => {
          publish(event.target.files);
          event.target.value = '';
        }}
      />
    </label>
  );
}
