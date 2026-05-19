import { useState } from "react";
import { Wifi, WifiOff, Loader2, AlertCircle } from "lucide-react";
import { useStore } from "../store/useStore";
import { connect, disconnect } from "../ws";

export function ConnectPanel() {
  const masterUrl = useStore((s) => s.masterUrl);
  const deviceName = useStore((s) => s.deviceName);
  const connState = useStore((s) => s.connState);
  const connError = useStore((s) => s.connError);
  const setMasterUrl = useStore((s) => s.setMasterUrl);
  const setDeviceName = useStore((s) => s.setDeviceName);

  const [url, setUrl] = useState(masterUrl);
  const [name, setName] = useState(deviceName);

  function handleConnect() {
    setMasterUrl(url);
    setDeviceName(name);
    connect();
  }

  const isConnected = connState === "connected";
  const isConnecting = connState === "connecting";

  return (
    <div className="bg-gray-900 rounded-xl p-4">
      <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-3">
        Master PC Connection
      </h2>

      <div className="space-y-2 mb-3">
        <div>
          <label className="text-xs text-gray-500 mb-1 block">Device Name</label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={isConnected}
            placeholder="My PC"
            className="w-full bg-gray-800 border border-gray-700 rounded px-3 py-1.5 text-sm disabled:opacity-50"
          />
        </div>
        <div>
          <label className="text-xs text-gray-500 mb-1 block">Master URL</label>
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            disabled={isConnected}
            placeholder="ws://192.168.1.x:8765/ws"
            className="w-full bg-gray-800 border border-gray-700 rounded px-3 py-1.5 text-sm font-mono disabled:opacity-50"
          />
        </div>
      </div>

      {connError && (
        <div className="flex items-center gap-2 text-xs text-red-400 mb-3 bg-red-500/10 rounded px-2 py-1.5">
          <AlertCircle size={13} />
          {connError}
        </div>
      )}

      <button
        onClick={isConnected ? disconnect : handleConnect}
        disabled={isConnecting}
        className={`w-full flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium transition-colors ${
          isConnected
            ? "bg-red-600/20 text-red-400 hover:bg-red-600/30"
            : isConnecting
            ? "bg-gray-700 text-gray-400 cursor-not-allowed"
            : "bg-blue-600 text-white hover:bg-blue-700"
        }`}
      >
        {isConnecting ? (
          <><Loader2 size={14} className="animate-spin" /> Connecting…</>
        ) : isConnected ? (
          <><WifiOff size={14} /> Disconnect</>
        ) : (
          <><Wifi size={14} /> Connect</>
        )}
      </button>

      <div className="mt-2 flex items-center gap-2">
        <div className={`w-2 h-2 rounded-full ${
          isConnected ? "bg-green-400 animate-pulse" :
          isConnecting ? "bg-yellow-400 animate-pulse" :
          "bg-gray-600"
        }`} />
        <span className="text-xs text-gray-500 capitalize">{connState}</span>
      </div>
    </div>
  );
}
