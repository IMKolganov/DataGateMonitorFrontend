import { useState, type FormEvent } from "react";
import { FaBullhorn, FaPaperPlane, FaSync, FaTrash } from "react-icons/fa";
import { toast } from "react-toastify";
import {
  useDeleteApiAnnouncementsId,
  useGetApiAnnouncements,
  usePostApiAnnouncements,
} from "../api/orval/announcements/announcements";
import type { AnnouncementsResponsesDtoAnnouncementDto } from "../api/orval/model/announcementsResponsesDtoAnnouncementDto";
import type { AnnouncementsResponsesGetAnnouncementsResponse } from "../api/orval/model/announcementsResponsesGetAnnouncementsResponse";
import { useConfirm } from "../components/ui/ConfirmDialog.tsx";
import { errorMessage } from "../utils/errorMessage.ts";
import { formatDateWithOffset } from "../utils/utils.ts";
import "../css/Settings.css";

/** Same limits as the backend (CreateAnnouncementRequest). */
const MAX_TITLE = 200;
const MAX_MESSAGE = 4000;
const LIST_LIMIT = 50;

export default function AnnouncementsSettings() {
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");

  const confirm = useConfirm();
  const list = useGetApiAnnouncements({ Limit: LIST_LIMIT });
  const createMutation = usePostApiAnnouncements();
  const deleteMutation = useDeleteApiAnnouncementsId();

  // The mutator unwraps ApiResponse, so the generated envelope type does not match the runtime value.
  const items = (list.data as AnnouncementsResponsesGetAnnouncementsResponse | undefined)?.items ?? [];
  const canPublish = !!title.trim() && !!message.trim() && !createMutation.isPending;

  async function publish(e: FormEvent) {
    e.preventDefault();
    if (!canPublish) return;
    if (!(await confirm({ message: "Publish this announcement to everyone?", confirmLabel: "Publish" }))) return;

    try {
      await createMutation.mutateAsync({ data: { title: title.trim(), message: message.trim() } });
      toast.success("Announcement published.");
      setTitle("");
      setMessage("");
      await list.refetch();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  async function withdraw(item: AnnouncementsResponsesDtoAnnouncementDto) {
    if (item.id == null) return;
    const message = `Withdraw "${item.title}"? It will disappear from the apps.`;
    if (!(await confirm({ message, tone: "danger", confirmLabel: "Withdraw" }))) return;

    try {
      await deleteMutation.mutateAsync({ id: item.id });
      toast.success("Announcement withdrawn.");
      await list.refetch();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  return (
    <>
      <h2 className="settings-page__h2-with-icon">
        <FaBullhorn className="icon" aria-hidden />
        <span>Announcements</span>
      </h2>
      <div className="settings-divider" />
      <div className="settings-card">
        <h3 className="settings-card__h3-with-icon">
          <FaBullhorn className="icon" aria-hidden />
          <span>New announcement</span>
        </h3>
        <p className="settings-item-description">
          Shown to everyone behind the bell on the main screen of the apps. Plain text, one language for all.
        </p>
        <form className="announcement-form" onSubmit={(e) => void publish(e)}>
          <label htmlFor="announcement-title">Title</label>
          <input
            id="announcement-title"
            type="text"
            className="input"
            value={title}
            maxLength={MAX_TITLE}
            onChange={(e) => setTitle(e.target.value)}
            autoComplete="off"
          />
          <label htmlFor="announcement-message">Message</label>
          <textarea
            id="announcement-message"
            className="input"
            rows={6}
            value={message}
            maxLength={MAX_MESSAGE}
            onChange={(e) => setMessage(e.target.value)}
          />
          <div className="announcement-form__footer">
            <span className="settings-item-description">
              {message.length} / {MAX_MESSAGE}
            </span>
            <button type="submit" className="btn primary" disabled={!canPublish}>
              <FaPaperPlane className="icon" aria-hidden /> Publish
            </button>
          </div>
        </form>
      </div>

      <div className="settings-card settings-card--mt">
        <div className="settings-card__header">
          <h3>Published</h3>
          <button type="button" className="btn secondary" onClick={() => void list.refetch()} disabled={list.isFetching}>
            <FaSync className="icon" aria-hidden /> Refresh
          </button>
        </div>
        {list.isError ? (
          <p className="error-message">{errorMessage(list.error)}</p>
        ) : list.isPending ? (
          <p className="settings-item-description">Loading…</p>
        ) : items.length === 0 ? (
          <p className="settings-item-description">Nothing published yet.</p>
        ) : (
          <ul className="announcement-list">
            {items.map((item) => (
              <li key={item.id} className="announcement-list__item">
                <div className="announcement-list__body">
                  <strong>{item.title}</strong>
                  <p>{item.message}</p>
                  <span className="settings-item-description">
                    #{item.id} · {item.createdAt ? formatDateWithOffset(new Date(item.createdAt)) : ""}
                    {item.readCount != null && ` · Read by ${item.readCount}`}
                  </span>
                </div>
                <button
                  type="button"
                  className="btn secondary"
                  onClick={() => void withdraw(item)}
                  disabled={deleteMutation.isPending}
                  aria-label={`Withdraw ${item.title}`}
                >
                  <FaTrash className="icon" aria-hidden /> Withdraw
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
