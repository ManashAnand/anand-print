import { Printer } from "lucide-react";
import { useStore } from "../store/useStore";
import { PrinterInfo } from "../types";

const STATUS_COLORS: Record<PrinterInfo["status"], string> = {
  online: "text-green-400",
  offline: "text-gray-500",
  busy: "text-blue-400",
  paper_low: "text-yellow-400",
  error: "text-red-400",
};

const STATUS_LABELS: Record<PrinterInfo["status"], string> = {
  online: "Online",
  offline: "Offline",
  busy: "Busy",
  paper_low: "Paper Low",
  error: "Error",
};

export function PrinterStatus() {
  const printers = useStore((s) => s.printers);

  return (
    <div className="bg-gray-900 rounded-xl p-4">
      <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-3">
        Printers ({printers.length})
      </h2>
      {printers.length === 0 ? (
        <p className="text-gray-600 text-sm">No printers detected</p>
      ) : (
        <ul className="space-y-2">
          {printers.map((p) => (
            <li key={p.name} className="flex items-center gap-3 bg-gray-800 rounded-lg px-3 py-2">
              <Printer size={16} className={STATUS_COLORS[p.status]} />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">
                  {p.name}
                  {p.isDefault && (
                    <span className="ml-2 text-xs bg-blue-500/20 text-blue-300 px-1.5 py-0.5 rounded">
                      default
                    </span>
                  )}
                </p>
                <p className={`text-xs ${STATUS_COLORS[p.status]}`}>
                  {STATUS_LABELS[p.status]}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
