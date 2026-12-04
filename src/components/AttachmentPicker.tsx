import { useEffect, useMemo, useRef, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCloudArrowUp, faLink, faPlus, faXmark } from '@fortawesome/free-solid-svg-icons';
import { cn } from '../lib/styles';
import { formatBytes } from '../utils/format';
import type { NewAttachments } from '../types';
import { Button, IconInput } from './ui';

// Mirrors the backend limits in main.py
export const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
export const MAX_IMAGES = 10;
export const MAX_LINKS = 20;
const ACCEPTED_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];

const isValidUrl = (value: string) => {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
};

/** Returns an error message, or null when the attachments can be sent */
// eslint-disable-next-line react-refresh/only-export-components
export const validateAttachments = ({ links, images }: NewAttachments): string | null => {
  if (links.length > MAX_LINKS) return `You can attach at most ${MAX_LINKS} links.`;
  const badLink = links.find((l) => !isValidUrl(l));
  if (badLink) return `"${badLink}" is not a valid http(s) link.`;
  if (images.length > MAX_IMAGES) return `You can attach at most ${MAX_IMAGES} images.`;
  return null;
};

/** Dashed drop target; also used for the "add attachments" empty state on the ticket page */
export const dropzoneClass =
  'flex w-full cursor-pointer flex-col items-center gap-1 rounded-md border-[1.5px] border-dashed border-line-strong bg-surface-2 px-4 text-center text-fg-2 transition-colors hover:border-primary hover:bg-primary-soft';

interface AttachmentPickerProps extends NewAttachments {
  onChange: (value: NewAttachments) => void;
  onError: (message: string) => void;
}

const AttachmentPicker = ({ links, images, onChange, onError }: AttachmentPickerProps) => {
  const [linkDraft, setLinkDraft] = useState('');
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const previews = useMemo(() => images.map((file) => URL.createObjectURL(file)), [images]);
  useEffect(() => () => previews.forEach((url) => URL.revokeObjectURL(url)), [previews]);

  const addFiles = (fileList: FileList | null) => {
    if (!fileList) return;
    const accepted: File[] = [];
    for (const file of Array.from(fileList)) {
      if (!ACCEPTED_TYPES.includes(file.type)) {
        onError(`${file.name} is not a PNG, JPEG, GIF or WebP image.`);
      } else if (file.size > MAX_IMAGE_SIZE) {
        onError(`${file.name} is larger than 5 MB.`);
      } else {
        accepted.push(file);
      }
    }
    const next = [...images, ...accepted];
    if (next.length > MAX_IMAGES) onError(`You can attach at most ${MAX_IMAGES} images.`);
    onChange({ links, images: next.slice(0, MAX_IMAGES) });
  };

  const addLink = () => {
    const value = linkDraft.trim();
    if (!value) return;
    if (!isValidUrl(value)) {
      onError('Enter a full link starting with http:// or https://');
      return;
    }
    if (links.length >= MAX_LINKS) {
      onError(`You can attach at most ${MAX_LINKS} links.`);
      return;
    }
    if (!links.includes(value)) onChange({ links: [...links, value], images });
    setLinkDraft('');
  };

  return (
    <div className="flex flex-col gap-3">
      <div
        className={cn(dropzoneClass, 'py-[22px]', dragging && 'border-primary bg-primary-soft')}
        onClick={() => fileInput.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          addFiles(e.dataTransfer.files);
        }}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') fileInput.current?.click();
        }}
      >
        <FontAwesomeIcon icon={faCloudArrowUp} className="mb-1 text-[22px] text-primary" />
        <div>
          <strong>Drop images here</strong> or <span className="font-medium text-primary-ink">browse</span>
        </div>
        <span className="text-xs text-fg-3">PNG, JPEG, GIF or WebP · up to 5 MB each · max {MAX_IMAGES}</span>
        <input
          ref={fileInput}
          type="file"
          accept={ACCEPTED_TYPES.join(',')}
          multiple
          hidden
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = '';
          }}
        />
      </div>

      {images.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(140px,1fr))]">
          {images.map((file, i) => (
            <figure
              key={`${file.name}-${i}`}
              className="group relative m-0 overflow-hidden rounded-md border border-line bg-surface"
            >
              <img src={previews[i]} alt={file.name} className="aspect-4/3 w-full bg-surface-hover object-cover" />
              <figcaption className="flex min-w-0 flex-col px-2.5 py-2 text-[12.5px] font-medium">
                <span className="truncate">{file.name}</span>
                <span className="text-xs text-fg-3">{formatBytes(file.size)}</span>
              </figcaption>
              <button
                type="button"
                className="absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-full bg-[rgb(17_24_39/0.7)] text-[11px] text-white transition-[opacity,background-color] hover:bg-danger can-hover:opacity-0 can-hover:group-hover:opacity-100 can-hover:focus-visible:opacity-100"
                onClick={() => onChange({ links, images: images.filter((_, j) => j !== i) })}
                aria-label={`Remove ${file.name}`}
              >
                <FontAwesomeIcon icon={faXmark} />
              </button>
            </figure>
          ))}
        </div>
      )}

      <div className="flex gap-2 max-sm:flex-col">
        <IconInput
          icon={faLink}
          type="url"
          value={linkDraft}
          onChange={(e) => setLinkDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addLink();
            }
          }}
          placeholder="https://example.com/related-page"
        />
        <Button onClick={addLink}>
          <FontAwesomeIcon icon={faPlus} />
          Add link
        </Button>
      </div>

      {links.length > 0 && (
        <ul className="flex flex-col gap-1.5">
          {links.map((link) => (
            <li
              key={link}
              className="flex min-w-0 items-center gap-2 rounded-sm bg-primary-soft py-1.5 pr-1.5 pl-2.5 text-sm text-primary-ink"
            >
              <FontAwesomeIcon icon={faLink} />
              <span className="flex-1 truncate">{link}</span>
              <button
                type="button"
                className="grid size-[22px] place-items-center rounded-[4px] hover:bg-black/8"
                onClick={() => onChange({ links: links.filter((l) => l !== link), images })}
                aria-label="Remove link"
              >
                <FontAwesomeIcon icon={faXmark} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default AttachmentPicker;
