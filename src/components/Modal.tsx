import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { IconClose } from './icons';
import { lockScroll } from '../lib/scrollLock';

type ModalSize = 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl';

interface ModalProps {
  open: boolean;
  title: ReactNode;
  onClose: () => void;
  footer?: ReactNode;
  children?: ReactNode;
  size?: ModalSize;
  className?: string;
  bodyClassName?: string;
  footerClassName?: string;
  dismissible?: boolean;
}

const sizeStyles: Record<ModalSize, CSSProperties | undefined> = {
  md: undefined,
  lg: { width: 680 },
  xl: { width: 760 },
  '2xl': { width: 880 },
  '3xl': { width: 1080 },
  '4xl': { width: 1320 },
};

export default function Modal({
  open,
  title,
  onClose,
  footer,
  children,
  size = 'md',
  className = '',
  bodyClassName = '',
  footerClassName = '',
  dismissible = true,
}: ModalProps) {
  const overlayRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open || !dismissible) return;
    const handler = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      // Let an open searchable dropdown consume Escape before its parent modal.
      if (document.querySelector('.ss-menu')) return;
      const overlays = document.querySelectorAll('.modal-overlay.open');
      if (overlays[overlays.length - 1] === overlayRef.current) onClose();
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [open, onClose, dismissible]);

  useEffect(() => (open ? lockScroll() : undefined), [open]); // no page scroll behind the modal (owner 2026-12-03)

  if (!open) return null;

  return (
    <div
      ref={overlayRef}
      className="modal-overlay open"
      onClick={(event) => {
        if (dismissible && event.target === event.currentTarget) onClose();
      }}
    >
      <div className={`modal ${className}`.trim()} style={sizeStyles[size]}>
        <div className="modal-header">
          <h2 className="modal-title">{title}</h2>
          {dismissible && <button className="modal-close" onClick={onClose}><IconClose /></button>}
        </div>
        <div className={`modal-body ${bodyClassName}`.trim()}>{children}</div>
        {footer && <div className={`modal-footer ${footerClassName}`.trim()}>{footer}</div>}
      </div>
    </div>
  );
}
