import React, { useEffect, useMemo, useState } from "react";
import { useGetApiUsersGetAll } from "../../api/orval/user/user";
import type { GetAllUsersResponse, UserDto } from "../../api/orvalModelShim";
import type { ApiEnvelope } from "../../pages/TelegramBotSettings/unwrapApiResponse";
import { unwrapMaybeApiResponse } from "../../pages/TelegramBotSettings/unwrapApiResponse";
import { formatAccessUserLabel } from "../../pages/VpnAccessSettings/accessUserLabel";

type Props = {
  idPrefix: string;
  /** External id of the chosen user (what the issue API expects), empty while nothing is chosen. */
  value: string;
  onChange: (externalId: string) => void;
  disabled?: boolean;
};

function usersOf(raw: unknown): UserDto[] {
  return (
    unwrapMaybeApiResponse<GetAllUsersResponse>(
      raw as GetAllUsersResponse | ApiEnvelope<GetAllUsersResponse> | undefined,
    )?.users ?? []
  );
}

/**
 * Admin picks who a new OVPN file / Xray link is issued for. The file is stored against that user,
 * so it is the user — not a free-typed external id — that the admin chooses.
 */
export const IssueForUserSelect: React.FC<Props> = ({ idPrefix, value, onChange, disabled = false }) => {
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(search.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  const { data, isError } = useGetApiUsersGetAll({
    Page: 1,
    PageSize: 50,
    ...(debounced ? { Search: debounced } : {}),
  });
  const users = useMemo(() => usersOf(data), [data]);

  return (
    <div className="issue-for-user">
      <input
        id={`${idPrefix}-user-search`}
        name={`${idPrefix}UserSearch`}
        type="search"
        className="input"
        placeholder="Search user by name or email…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        disabled={disabled}
        aria-label="Search user"
      />
      <select
        id={`${idPrefix}-user`}
        name={`${idPrefix}User`}
        className="input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        aria-label="Issue for user"
      >
        <option value="">{isError ? "Failed to load users" : "Select user…"}</option>
        {users
          .filter((u) => u.externalId?.trim())
          .map((u) => (
            <option key={u.id} value={u.externalId!.trim()}>
              {formatAccessUserLabel(u)}
            </option>
          ))}
      </select>
    </div>
  );
};
