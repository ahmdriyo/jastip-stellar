import { statusLabel, statusTone } from "../utils/jastipModel";

export function StatusBadge({ status }) {
  return (
    <span className={`status-badge status-${statusTone(status)}`}>
      {statusLabel(status)}
    </span>
  );
}
