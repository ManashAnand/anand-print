import { FileText, RotateCcw, X } from "lucide-react";
import { invoke } from "@tauri-apps/api/core";
import { useStore } from "../store/useStore";
import { JobStatus } from "../types";

const STATUS_STYLES: Record<JobStatus, string> = {
  pending: "bg-yellow-500/20 text-yellow-300",
  printing: "bg-blue-500/20 text-blue-300 animate-pulse",
  completed: "bg-green-500/20 text-green-300",
  failed: "bg-red-500/20 text-red-300",
  cancelled: "bg-gray-500/20 text-gray-400",
};

function fmt(ms: number) {
  return new Date(ms).toLocaleTimeString();
}

function fmtSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function PrintQueue() {
  const jobs = useStore((s) => s.jobs);
  const retryJob = useStore((s) => s.retryJob);

  async function handleRetry(id: string) {
    retryJob(id);
    await invoke("retry_job", { jobId: id }).catch(console.error);
  }

  async function handleCancel(id: string) {
    await invoke("cancel_job", { jobId: id }).catch(console.error);
  }

  return (
    <div className="bg-gray-900 rounded-xl p-4 flex-1 overflow-hidden flex flex-col">
      <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-3">
        Print Queue ({jobs.filter((j) => j.status === "pending" || j.status === "printing").length} active)
      </h2>
      <div className="overflow-y-auto flex-1 space-y-2 pr-1">
        {jobs.length === 0 ? (
          <p className="text-gray-600 text-sm">Queue is empty</p>
        ) : (
          jobs.map((job) => (
            <div key={job.id} className="bg-gray-800 rounded-lg px-3 py-2.5">
              <div className="flex items-start gap-2">
                <FileText size={15} className="text-gray-400 mt-0.5 shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{job.filename}</p>
                  <p className="text-xs text-gray-500">
                    {job.submittedBy} · {job.copies}x · pages: {job.pages} · {fmtSize(job.fileSize)}
                  </p>
                  {job.errorMessage && (
                    <p className="text-xs text-red-400 mt-0.5">{job.errorMessage}</p>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_STYLES[job.status]}`}>
                    {job.status}
                  </span>
                  {job.status === "failed" && (
                    <button
                      onClick={() => handleRetry(job.id)}
                      className="p-1 text-gray-400 hover:text-blue-400 transition-colors"
                      title="Retry"
                    >
                      <RotateCcw size={13} />
                    </button>
                  )}
                  {(job.status === "pending") && (
                    <button
                      onClick={() => handleCancel(job.id)}
                      className="p-1 text-gray-400 hover:text-red-400 transition-colors"
                      title="Cancel"
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>
              </div>
              <p className="text-xs text-gray-600 mt-1 ml-5">{fmt(job.submittedAt)}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
