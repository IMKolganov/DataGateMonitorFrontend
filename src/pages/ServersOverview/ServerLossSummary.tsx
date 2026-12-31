import { Link } from "react-router-dom";
import { keepPreviousData } from "@tanstack/react-query";
import { FaBan, FaClock, FaPlusCircle } from "react-icons/fa";
import { useGetApiAvailabilityCheckOverview } from "../../api/orval/availability-check/availability-check";
import type { AvailabilityCheckResponsesAvailabilityOverviewResponse } from "../../api/orval/model";
import { Card } from "./StatsCards";
import "../../css/ServerReport.css";

/** Servers created and blocked in the period chosen on the overview; details live in the server report. */
export default function ServerLossSummary({ from, to }: { from: Date; to: Date }) {
  const query = useGetApiAvailabilityCheckOverview(
    { from: from.toISOString(), to: to.toISOString() },
    { query: { placeholderData: keepPreviousData } },
  );
  // ogmMutator unwraps ApiResponse.data at runtime; Orval types still use the Api* wrapper.
  const data = query.data as unknown as AvailabilityCheckResponsesAvailabilityOverviewResponse | undefined;

  return (
    <section aria-label="Servers created and blocked">
      <div className="server-report-cards">
        <Card icon={FaPlusCircle} title="Servers created" value={data?.serversCreated ?? "—"} />
        <Card icon={FaBan} title="Servers blocked" value={data?.blockedServers ?? "—"} />
        <Card icon={FaClock} title="Median hours until blocked" value={data?.medianHoursToBlock ?? "—"} />
      </div>
      {query.error ? <p className="error-message">Failed to load server counts (periods of up to one year are supported).</p> : null}
      <p>
        <Link to="/server-report">Server report: reasons and outages</Link>
      </p>
    </section>
  );
}
