import { useStore } from "../store/useStore";
import { LogEntry } from "../types";

const LEVEL_STYLES: Record<LogEntry["level"], string> = {
  info: "text-gray-400",
  warn: "text-yellow-400",
  error: "text-red-400",
};

const LEVEL_PREFIX: Record<LogEntry["level"], string> = {
  info: "[INFO]",
  warn: "[WARN]",
  error: "[ERR ]",
};

function fmt(ms: number) {
  return new Date(ms).toLocaleTimeString("en-US", { hour12: false });
}

export function LogPanel() {
  const logs = useStore((s) => s.logs);

  return (
    <div className="bg-gray-900 rounded-xl p-4 flex flex-col" style={{ height: 200 }}>
      <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-3">
        Activity Log
      </h2>
      <div className="overflow-y-auto flex-1 font-mono text-xs space-y-0.5">
        {logs.length === 0 ? (
          <p className="text-gray-600">No activity yet</p>
        ) : (
          logs.map((log) => (
            <div key={log.id} className={`flex gap-2 ${LEVEL_STYLES[log.level]}`}>
              <span className="text-gray-600 shrink-0">{fmt(log.timestamp)}</span>
              <span className="shrink-0">{LEVEL_PREFIX[log.level]}</span>
              <span className="break-all">{log.message}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
