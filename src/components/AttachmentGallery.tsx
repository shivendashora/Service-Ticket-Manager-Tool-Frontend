import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowUpRightFromSquare,
  faChevronLeft,
  faChevronRight,
  faExpand,
  faLink,
  faTrash,
  faXmark,
} from '@fortawesome/free-solid-svg-icons';
import { attachmentUrl } from '../api/client';
import { buttonClass, cn } from '../lib/styles';
import { formatBytes } from '../utils/format';
import type { Attachment, ImageAttachment, LinkAttachment } from '../types';
import { Button, IconButton, Modal } from './ui';

const stageNavClass =
  'absolute z-2 grid size-10 -translate-y-1/2 place-items-center rounded-full border border-line bg-surface text-fg shadow-md transition-colors hover:bg-surface-hover max-sm:size-[34px]';

/** Previous / next arrows over an image */
const StageNav = ({ onStep, className }: { onStep: (delta: number) => void; className?: string }) => (
  <>
    <button className={cn(stageNavClass, 'left-2.5', className)} onClick={() => onStep(-1)} aria-label="Previous image">
      <FontAwesomeIcon icon={faChevronLeft} />
    </button>
    <button className={cn(stageNavClass, 'right-2.5', className)} onClick={() => onStep(1)} aria-label="Next image">
      <FontAwesomeIcon icon={faChevronRight} />
    </button>
  </>
);

interface ImageViewerProps {
  images: ImageAttachment[];
  index: number;
  onIndex: Dispatch<SetStateAction<number>>;
  onClose: () => void;
}

const ImageViewer = ({ images, index, onIndex, onClose }: ImageViewerProps) => {
  const image = images[index];
  const many = images.length > 1;
  const step = (delta: number) => onIndex((index + delta + images.length) % images.length);

  useEffect(() => {
    if (!many) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') onIndex((i) => (i - 1 + images.length) % images.length);
      if (e.key === 'ArrowRight') onIndex((i) => (i + 1) % images.length);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [many, images.length, onIndex]);

  return (
    <Modal
      title={image.file_name}
      subtitle={`${many ? `Image ${index + 1} of ${images.length} · ` : ''}${formatBytes(image.size)}`}
      onClose={onClose}
      size="xl"
      footer={
        <>
          <a href={attachmentUrl(image)} target="_blank" rel="noopener noreferrer" className={buttonClass()}>
            <FontAwesomeIcon icon={faArrowUpRightFromSquare} />
            Open original
          </a>
          <Button variant="primary" onClick={onClose}>
            Close
          </Button>
        </>
      }
    >
      <div className="relative flex h-[calc(100vh-220px)] min-h-[300px] items-center justify-center bg-[#0b0d12] px-16 py-4 max-sm:h-auto max-sm:flex-1 max-sm:px-12 max-sm:py-3">
        <img src={attachmentUrl(image)} alt={image.file_name} className="max-h-full max-w-full object-contain" />
        {many && <StageNav onStep={step} className="top-1/2" />}
      </div>
    </Modal>
  );
};

interface AttachmentGalleryProps {
  attachments: Attachment[];
  canRemove: boolean;
  onRemove: (attachment: Attachment) => void;
}

const AttachmentGallery = ({ attachments, canRemove, onRemove }: AttachmentGalleryProps) => {
  const images = attachments.filter((a): a is ImageAttachment => a.type === 'image');
  const links = attachments.filter((a): a is LinkAttachment => a.type === 'link');
  const [active, setActive] = useState(0);
  const [viewerOpen, setViewerOpen] = useState(false);

  // Keep the selection valid when an image is removed
  const index = Math.min(active, Math.max(images.length - 1, 0));
  const current = images[index] as ImageAttachment | undefined;
  const many = images.length > 1;
  const step = (delta: number) => setActive((index + delta + images.length) % images.length);

  // Hidden until hover on mouse devices; always shown on touch screens
  const revealOnHover = 'can-hover:opacity-0 can-hover:group-hover:opacity-100 can-hover:group-focus-visible:opacity-100';

  return (
    <div className="flex flex-col gap-3">
      {current && (
        <>
          <figure className="relative m-0 w-full overflow-hidden rounded-md border border-line bg-checker">
            <button
              className="group relative flex h-[clamp(240px,46vh,460px)] w-full cursor-zoom-in items-center justify-center px-14 py-4 max-sm:h-[clamp(200px,38vh,320px)] max-sm:px-12 max-sm:py-3"
              onClick={() => setViewerOpen(true)}
              aria-label={`View ${current.file_name} full size`}
            >
              <img
                src={attachmentUrl(current)}
                alt={current.file_name}
                className="max-h-full max-w-full rounded-sm object-contain shadow-md"
              />
              <span
                className={cn(
                  'pointer-events-none absolute top-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-[rgb(17_24_39/0.72)] px-2.5 py-[5px] text-xs font-medium text-white transition-opacity',
                  revealOnHover
                )}
              >
                <FontAwesomeIcon icon={faExpand} />
                Click to enlarge
              </span>
            </button>

            {many && <StageNav onStep={step} className="top-[calc(50%-26px)]" />}

            <figcaption className="flex min-w-0 items-center gap-3 border-t border-line bg-surface px-3.5 py-2.5 text-md">
              <span className="flex-1 truncate">
                <strong className="font-[550]">{current.file_name}</strong>
                <span className="text-fg-3"> · {formatBytes(current.size)}</span>
              </span>
              {many && (
                <span className="whitespace-nowrap text-xs text-fg-3">
                  {index + 1} / {images.length}
                </span>
              )}
              {canRemove && (
                <Button
                  variant="danger-outline"
                  size="sm"
                  onClick={() => onRemove(current)}
                  aria-label={`Remove ${current.file_name}`}
                >
                  <FontAwesomeIcon icon={faTrash} />
                  <span className="max-sm:hidden">Remove</span>
                </Button>
              )}
            </figcaption>
          </figure>

          {many && (
            <div className="flex gap-2 overflow-x-auto p-0.5 [scrollbar-width:thin]" role="tablist" aria-label="Images">
              {images.map((a, i) => (
                <button
                  key={a.id}
                  role="tab"
                  aria-selected={i === index}
                  onClick={() => setActive(i)}
                  title={a.file_name}
                  className={cn(
                    'h-16 w-[84px] flex-none overflow-hidden rounded-sm border-2 border-transparent bg-surface-hover p-0 opacity-70 transition-[opacity,border-color] hover:opacity-100',
                    i === index && 'border-primary opacity-100'
                  )}
                >
                  <img src={attachmentUrl(a)} alt="" loading="lazy" className="size-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {links.length > 0 && (
        <ul className="flex flex-col gap-1.5">
          {links.map((a) => (
            <li
              key={a.id}
              className="flex min-w-0 items-center gap-2.5 rounded-sm border border-line bg-surface-2 px-2.5 py-2"
            >
              <FontAwesomeIcon icon={faLink} className="text-fg-3" />
              <a
                href={a.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 truncate text-sm text-primary-ink hover:underline"
              >
                {a.url}
              </a>
              <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="text-xs text-fg-3" />
              {canRemove && <IconButton icon={faXmark} size="sm" onClick={() => onRemove(a)} aria-label="Remove link" />}
            </li>
          ))}
        </ul>
      )}

      {viewerOpen && current && (
        <ImageViewer images={images} index={index} onIndex={setActive} onClose={() => setViewerOpen(false)} />
      )}
    </div>
  );
};

export default AttachmentGallery;
