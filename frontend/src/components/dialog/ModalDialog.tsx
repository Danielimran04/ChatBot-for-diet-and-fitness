import { useEffect, useRef, type ReactNode } from 'react';
import { Icon } from '../Icon';
import './dialog.css';

type Props = {
  id: string; titleId: string; title: string; description?: string; closeId: string;
  open: boolean; onClose: () => void;
  /** Called each time the window opens (to load fresh data). */
  onOpen?: () => void;
  className?: string; children: ReactNode;
};

/**
 * The window used for "Gym reminders" and "Your profile". It is a native <dialog>, so Escape, keeping
 * focus inside and the dark backdrop come for free. The title bar sticks to the top, so the ✕ close
 * button is always in reach, even when the content is long and scrolls.
 */
export function ModalDialog({ id, titleId, title, description, closeId, open, onClose, onOpen, className = '', children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const opened = useRef(onOpen);
  opened.current = onOpen;

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (open && !el.open) { el.showModal(); opened.current?.(); }
    else if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog ref={dialog} id={id} className={`modal ${className}`} aria-labelledby={titleId} onClose={onClose} onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-body">
        <div className="modal-head">
          <div>
            <h2 id={titleId}>{title}</h2>
            {description && <p>{description}</p>}
          </div>
          <button type="button" id={closeId} className="iconbtn" aria-label="Close" onClick={onClose}><Icon name="x" size={18} /></button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
