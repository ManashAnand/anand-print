import { useState, useRef } from "react";
import { Upload, FileText, Send, X } from "lucide-react";
import { useStore } from "../store/useStore";
import { submitJob } from "../ws";

function fmtSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function PrintForm() {
  const connState = useStore((s) => s.connState);
  const printers = useStore((s) => s.printers);
  const addJob = useStore((s) => s.addJob);
  const deviceId = useStore((s) => s.deviceId);

  const [file, setFile] = useState<File | null>(null);
  const [copies, setCopies] = useState(1);
  const [pages, setPages] = useState("all");
  const [printer, setPrinter] = useState("");
  const [dragging, setDragging] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const isConnected = connState === "connected";
  const defaultPrinter = printers.find((p) => p.isDefault)?.name ?? printers[0]?.name ?? "";

  function handleFile(f: File) {
    if (!f.name.toLowerCase().endsWith(".pdf")) {
      setError("Only PDF files are supported");
      return;
    }
    setFile(f);
    setError("");
    if (!printer) setPrinter(defaultPrinter);
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer.files[0];
    if (f) handleFile(f);
  }

  async function handleSubmit() {
    if (!file || !isConnected) return;
    setSending(true);
    setError("");
    try {
      const buf = await file.arrayBuffer();
      const selectedPrinter = printer || defaultPrinter;
      await submitJob(file.name, copies, pages, selectedPrinter, buf);
      addJob({
        id: crypto.randomUUID(),
        filename: file.name,
        copies,
        pages,
        printer: selectedPrinter,
        status: "pending",
        submittedBy: deviceId,
        submittedAt: Date.now(),
        fileSize: file.size,
      });
      setFile(null);
    } catch (e) {
      setError(String(e));
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="bg-gray-900 rounded-xl p-4">
      <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-3">
        New Print Job
      </h2>

      {/* Drop zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        onClick={() => inputRef.current?.click()}
        className={`border-2 border-dashed rounded-lg px-4 py-6 text-center cursor-pointer transition-colors mb-3 ${
          dragging
            ? "border-blue-500 bg-blue-500/10"
            : file
            ? "border-green-600 bg-green-500/5"
            : "border-gray-700 hover:border-gray-600"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".pdf"
          className="hidden"
          onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
        />
        {file ? (
          <div className="flex items-center justify-center gap-2">
            <FileText size={18} className="text-green-400" />
            <div className="text-left">
              <p className="text-sm font-medium text-green-300">{file.name}</p>
              <p className="text-xs text-gray-500">{fmtSize(file.size)}</p>
            </div>
            <button
              onClick={(e) => { e.stopPropagation(); setFile(null); }}
              className="ml-2 text-gray-500 hover:text-red-400"
            >
              <X size={14} />
            </button>
          </div>
        ) : (
          <>
            <Upload size={24} className="mx-auto text-gray-600 mb-2" />
            <p className="text-sm text-gray-500">Drop a PDF here or click to browse</p>
          </>
        )}
      </div>

      {/* Options */}
      <div className="grid grid-cols-3 gap-2 mb-3">
        <div>
          <label className="text-xs text-gray-500 block mb-1">Copies</label>
          <input
            type="number"
            min={1}
            max={99}
            value={copies}
            onChange={(e) => setCopies(Math.max(1, parseInt(e.target.value) || 1))}
            className="w-full bg-gray-800 border border-gray-700 rounded px-2 py-1.5 text-sm"
          />
        </div>
        <div>
          <label className="text-xs text-gray-500 block mb-1">Pages</label>
          <input
            type="text"
            value={pages}
            onChange={(e) => setPages(e.target.value)}
            placeholder="all or 1-3"
            className="w-full bg-gray-800 border border-gray-700 rounded px-2 py-1.5 text-sm"
          />
        </div>
        <div>
          <label className="text-xs text-gray-500 block mb-1">Printer</label>
          <select
            value={printer || defaultPrinter}
            onChange={(e) => setPrinter(e.target.value)}
            className="w-full bg-gray-800 border border-gray-700 rounded px-2 py-1.5 text-sm"
          >
            {printers.length === 0 ? (
              <option value="">Auto</option>
            ) : (
              printers.map((p) => (
                <option key={p.name} value={p.name}>{p.name}</option>
              ))
            )}
          </select>
        </div>
      </div>

      {error && (
        <p className="text-xs text-red-400 mb-2">{error}</p>
      )}

      <button
        onClick={handleSubmit}
        disabled={!file || !isConnected || sending}
        className="w-full flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
      >
        <Send size={14} />
        {sending ? "Sending…" : "Send to Print"}
      </button>

      {!isConnected && (
        <p className="text-xs text-gray-600 mt-2 text-center">Connect to Master PC first</p>
      )}
    </div>
  );
}
