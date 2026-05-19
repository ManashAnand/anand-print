import { Monitor, Wifi, WifiOff } from "lucide-react";
import { useStore } from "../store/useStore";

export function DeviceList() {
  const devices = useStore((s) => s.devices);
  const now = Date.now();

  return (
    <div className="bg-gray-900 rounded-xl p-4">
      <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-3">
        Connected Devices ({devices.length})
      </h2>
      {devices.length === 0 ? (
        <p className="text-gray-600 text-sm">No devices connected</p>
      ) : (
        <ul className="space-y-2">
          {devices.map((d) => {
            const online = now - d.lastSeen < 15_000;
            return (
              <li key={d.id} className="flex items-center gap-3 bg-gray-800 rounded-lg px-3 py-2">
                <Monitor size={16} className="text-blue-400 shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{d.name}</p>
                  <p className="text-xs text-gray-500 truncate">{d.id}</p>
                </div>
                {online ? (
                  <Wifi size={14} className="text-green-400 shrink-0" />
                ) : (
                  <WifiOff size={14} className="text-gray-600 shrink-0" />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
