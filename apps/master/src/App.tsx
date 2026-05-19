import { useEffect, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import { invoke } from "@tauri-apps/api/core";
import { useStore } from "./store/useStore";
import { DeviceList } from "./components/DeviceList";
import { PrintQueue } from "./components/PrintQueue";
import { PrinterStatus } from "./components/PrinterStatus";
import { LogPanel } from "./components/LogPanel";
import { ServerControl } from "./components/ServerControl";
import { LicenseGate } from "./components/LicenseGate";
import { PrintJob, Device, PrinterInfo } from "./types";
import { Printer, ShieldCheck, Clock } from "lucide-react";

interface LicenseStatus {
  active: boolean;
  days_remaining: number;
  duration_days: number;
  plan: string;
}

export default function App() {
  const [license, setLicense] = useState<LicenseStatus | null>(null);
  const [checking, setChecking] = useState(true);

  const addDevice = useStore((s) => s.addDevice);
  const removeDevice = useStore((s) => s.removeDevice);
  const addJob = useStore((s) => s.addJob);
  const updateJob = useStore((s) => s.updateJob);
  const setPrinters = useStore((s) => s.setPrinters);
  const addLog = useStore((s) => s.addLog);

  // Check license on launch
  useEffect(() => {
    invoke<LicenseStatus>("get_license_status")
      .then((status) => {
        if (status.active) setLicense(status);
      })
      .catch(() => {})
      .finally(() => setChecking(false));
  }, []);

  // Subscribe to Tauri events only when licensed
  useEffect(() => {
    if (!license) return;

    invoke<PrinterInfo[]>("get_printers")
      .then(setPrinters)
      .catch(() => {});

    const unlisten: (() => void)[] = [];

    listen<Device>("device_connected", (e) => {
      addDevice(e.payload);
      addLog("info", `${e.payload.name} connected`);
    }).then((u) => unlisten.push(u));

    listen<string>("device_disconnected", (e) => {
      removeDevice(e.payload);
      addLog("warn", `Device ${e.payload} disconnected`);
    }).then((u) => unlisten.push(u));

    listen<PrintJob>("job_added", (e) => {
      addJob(e.payload);
      addLog("info", `New job from ${e.payload.submittedBy}: ${e.payload.filename}`);
    }).then((u) => unlisten.push(u));

    listen<{ id: string; status: PrintJob["status"]; error?: string }>("job_status", (e) => {
      const { id, status, error } = e.payload;
      updateJob(id, { status, errorMessage: error });
      addLog(
        status === "failed" ? "error" : "info",
        `Job ${id}: ${status}${error ? ` — ${error}` : ""}`
      );
    }).then((u) => unlisten.push(u));

    listen<string>("server_log", (e) => {
      addLog("info", e.payload);
    }).then((u) => unlisten.push(u));

    return () => unlisten.forEach((u) => u());
  }, [license]);

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-950">
        <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!license) {
    return <LicenseGate onActivated={(s) => setLicense(s)} />;
  }

  const expiryWarning = license.days_remaining <= 2;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="border-b border-gray-800 px-6 py-3 flex items-center gap-3">
        <Printer size={20} className="text-blue-400" />
        <h1 className="text-lg font-semibold">Anand Print</h1>
        <span className="text-xs text-gray-600 ml-1">Master</span>

        {/* License badge */}
        <div className="ml-auto flex items-center gap-1.5">
          {expiryWarning ? (
            <div className="flex items-center gap-1.5 bg-yellow-500/10 text-yellow-400 border border-yellow-500/20 rounded-full px-3 py-1 text-xs">
              <Clock size={11} />
              <span>{license.days_remaining}d left · {license.plan}</span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 bg-green-500/10 text-green-400 border border-green-500/20 rounded-full px-3 py-1 text-xs">
              <ShieldCheck size={11} />
              <span>{license.plan} · {license.days_remaining}d left</span>
            </div>
          )}
        </div>
      </header>

      {/* Body */}
      <div className="flex-1 flex gap-4 p-4 overflow-hidden">
        {/* Left sidebar */}
        <div className="w-64 flex flex-col gap-4 shrink-0">
          <ServerControl />
          <DeviceList />
          <PrinterStatus />
        </div>

        {/* Main content */}
        <div className="flex-1 flex flex-col gap-4 overflow-hidden min-w-0">
          <PrintQueue />
          <LogPanel />
        </div>
      </div>
    </div>
  );
}
