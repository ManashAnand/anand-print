import { Power, Copy, Check } from "lucide-react";
import { invoke } from "@tauri-apps/api/core";
import { useState } from "react";
import { useStore } from "../store/useStore";

export function ServerControl() {
  const server = useStore((s) => s.server);
  const setServer = useStore((s) => s.setServer);
  const addLog = useStore((s) => s.addLog);
  const [copied, setCopied] = useState(false);
  const [port, setPort] = useState(String(server.port));

  async function handleToggle() {
    if (server.running) {
      await invoke("stop_server").catch((e) => addLog("error", String(e)));
      setServer({ running: false });
      addLog("info", "Server stopped");
    } else {
      const p = parseInt(port, 10) || 8765;
      await invoke("start_server", { port: p }).catch((e) => addLog("error", String(e)));
      const ip = await invoke<string>("get_local_ip").catch(() => "unknown");
      setServer({ running: true, port: p, ip });
      addLog("info", `Server started on ${ip}:${p}`);
    }
  }

  function copyAddress() {
    navigator.clipboard.writeText(`ws://${server.ip}:${server.port}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="bg-gray-900 rounded-xl p-4">
      <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-3">
        Print Server
      </h2>
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2 flex-1">
          <label className="text-xs text-gray-500">Port</label>
          <input
            type="number"
            value={port}
            onChange={(e) => setPort(e.target.value)}
            disabled={server.running}
            className="w-20 bg-gray-800 border border-gray-700 rounded px-2 py-1 text-sm text-gray-200 disabled:opacity-50"
          />
        </div>

        {server.running && (
          <button
            onClick={copyAddress}
            className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-gray-200 transition-colors bg-gray-800 px-2 py-1.5 rounded"
            title="Copy WebSocket address"
          >
            {copied ? <Check size={13} className="text-green-400" /> : <Copy size={13} />}
            <span className="font-mono">ws://{server.ip}:{server.port}</span>
          </button>
        )}

        <button
          onClick={handleToggle}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            server.running
              ? "bg-red-600/20 text-red-400 hover:bg-red-600/30"
              : "bg-blue-600 text-white hover:bg-blue-700"
          }`}
        >
          <Power size={14} />
          {server.running ? "Stop" : "Start"}
        </button>
      </div>

      <div className="mt-2 flex items-center gap-2">
        <div className={`w-2 h-2 rounded-full ${server.running ? "bg-green-400 animate-pulse" : "bg-gray-600"}`} />
        <span className="text-xs text-gray-500">
          {server.running ? "Listening for connections" : "Server offline"}
        </span>
      </div>
    </div>
  );
}
