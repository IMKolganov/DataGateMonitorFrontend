import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { FaExclamationTriangle, FaInfoCircle, FaTrash } from "react-icons/fa";
import { Modal, type ModalTone } from "./Modal";

export interface ConfirmOptions {
  title?: string;
  message: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** danger = destructive (red), warning = risky (orange), info = neutral question. */
  tone?: Extract<ModalTone, "danger" | "warning" | "info">;
  icon?: ReactNode;
}

type ConfirmFn = (options: ConfirmOptions | string) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn | null>(null);

const DEFAULT_ICON: Record<NonNullable<ConfirmOptions["tone"]>, ReactNode> = {
  danger: <FaTrash />,
  warning: <FaExclamationTriangle />,
  info: <FaInfoCircle />,
};

const DEFAULT_TITLE: Record<NonNullable<ConfirmOptions["tone"]>, string> = {
  danger: "Confirm deletion",
  warning: "Are you sure?",
  info: "Please confirm",
};

interface Pending {
  options: ConfirmOptions;
  resolve: (value: boolean) => void;
}

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<Pending | null>(null);
  const pendingRef = useRef<Pending | null>(null);

  const confirm = useCallback<ConfirmFn>((input) => {
    const options: ConfirmOptions = typeof input === "string" ? { message: input } : input;
    return new Promise<boolean>((resolve) => {
      // A second request while one is open cancels the first.
      pendingRef.current?.resolve(false);
      const next = { options, resolve };
      pendingRef.current = next;
      setPending(next);
    });
  }, []);

  const settle = useCallback((value: boolean) => {
    const current = pendingRef.current;
    pendingRef.current = null;
    setPending(null);
    current?.resolve(value);
  }, []);

  const value = useMemo(() => confirm, [confirm]);
  const options = pending?.options;
  const tone = options?.tone ?? "warning";

  return (
    <ConfirmContext.Provider value={value}>
      {children}
      {options ? (
        <Modal
          top
          role="alertdialog"
          width={460}
          tone={tone}
          icon={options.icon ?? DEFAULT_ICON[tone]}
          title={options.title ?? DEFAULT_TITLE[tone]}
          onClose={() => settle(false)}
          footer={
            <>
              <button type="button" className="btn secondary" onClick={() => settle(false)}>
                {options.cancelLabel ?? "Cancel"}
              </button>
              <button
                type="button"
                data-autofocus
                className={`btn ${tone === "danger" ? "danger" : tone === "warning" ? "warning" : "primary"}`}
                onClick={() => settle(true)}
              >
                {options.confirmLabel ?? (tone === "danger" ? "Delete" : "Confirm")}
              </button>
            </>
          }
        >
          <div className="modal-message">{options.message}</div>
        </Modal>
      ) : null}
    </ConfirmContext.Provider>
  );
}

/**
 * `const confirm = useConfirm(); if (!(await confirm({ message, tone: "danger" }))) return;`
 * Falls back to window.confirm when rendered outside <ConfirmProvider> (e.g. isolated tests).
 */
export function useConfirm(): ConfirmFn {
  const ctx = useContext(ConfirmContext);
  return useMemo<ConfirmFn>(
    () =>
      ctx ??
      ((input) => {
        const message = typeof input === "string" ? input : input.message;
        return Promise.resolve(window.confirm(typeof message === "string" ? message : ""));
      }),
    [ctx],
  );
}
