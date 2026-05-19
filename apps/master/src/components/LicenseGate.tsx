import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { KeyRound, Printer, Loader2, AlertCircle, CheckCircle2 } from "lucide-react";

interface LicenseStatus {
  active: boolean;
  days_remaining: number;
  duration_days: number;
  plan: string;
}

interface Props {
  onActivated: (status: LicenseStatus) => void;
}

export function LicenseGate({ onActivated }: Props) {
  const [key, setKey] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleActivate(e: React.FormEvent) {
    e.preventDefault();
    if (!key.trim()) return;
    setLoading(true);
    setError("");
    setSuccess("");
    try {
      const status = await invoke<LicenseStatus>("activate_license", { key: key.trim() });
      setSuccess(`Activated! ${status.plan} — ${status.days_remaining + 1} days remaining.`);
      setTimeout(() => onActivated(status), 1200);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-950">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="flex flex-col items-center mb-8">
          <div className="w-16 h-16 bg-blue-600/20 rounded-2xl flex items-center justify-center mb-4">
            <Printer size={32} className="text-blue-400" />
          </div>
          <h1 className="text-2xl font-bold text-white">Anand Print</h1>
          <p className="text-gray-500 text-sm mt-1">Master — License Required</p>
        </div>

        {/* Card */}
        <div className="bg-gray-900 rounded-2xl p-6 border border-gray-800">
          <div className="flex items-center gap-2 mb-4">
            <KeyRound size={16} className="text-blue-400" />
            <h2 className="text-sm font-semibold text-gray-300">Enter License Key</h2>
          </div>

          <form onSubmit={handleActivate} className="space-y-3">
            <input
              type="text"
              value={key}
              onChange={(e) => setKey(e.target.value)}
              placeholder="Enter your license key"
              autoFocus
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              data-form-type="other"
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-blue-500 font-mono tracking-wide"
            />

            {error && (
              <div className="flex items-center gap-2 text-xs text-red-400 bg-red-500/10 rounded-lg px-3 py-2">
                <AlertCircle size={13} className="shrink-0" />
                {error}
              </div>
            )}

            {success && (
              <div className="flex items-center gap-2 text-xs text-green-400 bg-green-500/10 rounded-lg px-3 py-2">
                <CheckCircle2 size={13} className="shrink-0" />
                {success}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !key.trim()}
              className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-medium py-2.5 rounded-lg text-sm transition-colors"
            >
              {loading ? <Loader2 size={15} className="animate-spin" /> : <KeyRound size={15} />}
              {loading ? "Validating…" : "Activate"}
            </button>
          </form>

          {/* Plans info */}
          <div className="mt-5 pt-4 border-t border-gray-800 space-y-2">
            <p className="text-xs text-gray-600 font-medium uppercase tracking-wider">Available Plans</p>
            <div className="flex justify-between text-xs">
              <span className="text-gray-400">Trial</span>
              <span className="text-gray-500">5 days</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-gray-400">Monthly</span>
              <span className="text-gray-500">30 days</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
