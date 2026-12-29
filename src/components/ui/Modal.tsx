import "../../css/Settings.css";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { FaTimes } from "react-icons/fa";
import { useLockMainScroll } from "../../hooks/useLockMainScroll";

/** Open modals, topmost last: only the topmost reacts to Escape. */
const modalStack: symbol[] = [];

export type ModalTone = "default" | "danger" | "warning" | "info" | "success";

export interface ModalProps {
  open?: boolean;
  /** Called on ✕, Escape and backdrop click. Omit (with `dismissible={false}`) for blocking dialogs. */
  onClose?: () => void;
  title: ReactNode;
  /** Icon shown before the title (e.g. `<FaTrash />`). */
  icon?: ReactNode;
  tone?: ModalTone;
  /** Max width in px. Default 520. */
  width?: number;
  /** Footer content (buttons). Rendered right-aligned. */
  footer?: ReactNode;
  /** Extra class on the dialog panel. */
  className?: string;
  /** Backdrop click / Escape / ✕ close the dialog. Default true. */
  dismissible?: boolean;
  /** Show the ✕ button in the header. Default: same as `dismissible`. */
  showClose?: boolean;
  /** Raise above header/toasts/cookie banner (for session-critical dialogs). */
  top?: boolean;
  role?: "dialog" | "alertdialog";
  /** Body without default padding (for forms that bring their own). */
  flush?: boolean;
  children?: ReactNode;
}

/**
 * Shared modal: icon + title + ✕ in the header, scrollable body, button footer.
 * Use this for every popup so they all look and behave the same.
 */
export function Modal({
  open = true,
  onClose,
  title,
  icon,
  tone = "default",
  width = 520,
  footer,
  className,
  dismissible = true,
  showClose,
  top = false,
  role = "dialog",
  flush = false,
  children,
}: ModalProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const id = useRef(Symbol("modal"));
  const closeVisible = showClose ?? dismissible;

  useLockMainScroll(open);

  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    const focusable = panel?.querySelector<HTMLElement>(
      "[data-autofocus], input:not([disabled]), select:not([disabled]), textarea:not([disabled])",
    );
    (focusable ?? panel)?.focus();
    return () => prev?.focus?.();
  }, [open]);

  useEffect(() => {
    if (!open || !dismissible || !onClose) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Tab" && modalStack[modalStack.length - 1] === id.current) {
        const panel = panelRef.current;
        if (!panel) return;
        const focusable = panel.querySelectorAll<HTMLElement>(
          'button:enabled, input:enabled:not([type="hidden"]), select:enabled, textarea:enabled, a[href], [tabindex="0"]',
        );
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (!first || document.activeElement === panel || !panel.contains(document.activeElement) ||
            document.activeElement === (e.shiftKey ? first : last)) {
          e.preventDefault();
          ((e.shiftKey ? last : first) ?? panel).focus();
        }
      }
      if (e.key === "Escape" && modalStack[modalStack.length - 1] === id.current) {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, dismissible, onClose]);

  useEffect(() => {
    if (!open) return;
    const key = id.current;
    modalStack.push(key);
    return () => {
      const i = modalStack.indexOf(key);
      if (i >= 0) modalStack.splice(i, 1);
    };
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div
      className={`modal-overlay${top ? " modal-overlay--top" : ""}`}
      onMouseDown={(e) => {
        if (dismissible && onClose && e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        className={`modal-content modal--${tone}${className ? ` ${className}` : ""}`}
        style={{ maxWidth: width }}
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        <div className="modal-header">
          <h3 id={titleId} className="modal-title">
            {icon ? (
              <span className="modal-title__icon" aria-hidden>
                {icon}
              </span>
            ) : null}
            <span className="modal-title__text">{title}</span>
          </h3>
          {closeVisible && onClose ? (
            <button type="button" className="modal-close" onClick={onClose} aria-label="Close" title="Close">
              <FaTimes aria-hidden />
            </button>
          ) : null}
        </div>
        <div className={flush ? "modal-body modal-body--flush" : "modal-body"}>{children}</div>
        {footer ? <div className="modal-footer">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}
