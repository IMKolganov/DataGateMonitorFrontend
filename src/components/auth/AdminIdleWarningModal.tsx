import { useEffect, useState } from "react";
import { FaClock } from "react-icons/fa";
import { Modal } from "../ui/Modal";
import { logout } from "../../api/apirequest";
import { formatRemainingTime } from "../../utils/auth/tokenExpiration";
import {
  ADMIN_IDLE_WARNING_CLEARED_EVENT,
  ADMIN_IDLE_WARNING_EVENT,
  type AdminIdleWarningDetail,
} from "../../utils/auth/adminIdleSessionEvents";
import { requestStaySignedIn } from "../../utils/auth/adminIdleSession";
import "../../css/Settings.css";

/**
 * Shown in the last minute of admin idle timeout before automatic logout.
 */
export function AdminIdleWarningModal() {
  const [logoutAtMs, setLogoutAtMs] = useState<number | null>(null);
  const [remainingMs, setRemainingMs] = useState(0);
  const open = logoutAtMs != null;

  useEffect(() => {
    const onWarn = (ev: Event) => {
      const detail = (ev as CustomEvent<AdminIdleWarningDetail>).detail;
      if (!detail?.logoutAtMs) return;
      setLogoutAtMs(detail.logoutAtMs);
      setRemainingMs(Math.max(0, detail.logoutAtMs - Date.now()));
    };
    const onClear = () => setLogoutAtMs(null);

    window.addEventListener(ADMIN_IDLE_WARNING_EVENT, onWarn);
    window.addEventListener(ADMIN_IDLE_WARNING_CLEARED_EVENT, onClear);
    return () => {
      window.removeEventListener(ADMIN_IDLE_WARNING_EVENT, onWarn);
      window.removeEventListener(ADMIN_IDLE_WARNING_CLEARED_EVENT, onClear);
    };
  }, []);

  useEffect(() => {
    if (logoutAtMs == null) return;
    const tick = () => setRemainingMs(Math.max(0, logoutAtMs - Date.now()));
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [logoutAtMs]);

  useEffect(() => {
    if (!open) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") requestStaySignedIn();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open) return null;

  return (
    <Modal
      top
      role="alertdialog"
      title="Session expiring soon"
      icon={<FaClock />}
      tone="warning"
      width={440}
      dismissible={false}
      footer={
        <>
          <button type="button" className="btn secondary" onClick={() => logout()}>
              Sign out
            </button>
            <button type="button" className="btn primary" onClick={() => requestStaySignedIn()}>
              Stay signed in
            </button>
        </>
      }
    >
          <p className="settings-item-description" style={{ marginBottom: 12 }}>
            You will be signed out in <strong>{formatRemainingTime(remainingMs)}</strong> due to no recent API
            activity.
          </p>
          <p className="settings-item-description" style={{ marginBottom: 0 }}>
            Stay signed in to keep working, or sign out now.
          </p>
    </Modal>
  );
}
