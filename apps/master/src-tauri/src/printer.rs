use std::path::Path;
use crate::models::{PrinterInfo, PrinterStatus};

/// List printers available on the current OS.
pub fn list_printers() -> Vec<PrinterInfo> {
    #[cfg(target_os = "windows")]
    { return list_printers_windows(); }

    #[cfg(any(target_os = "macos", target_os = "linux"))]
    { return list_printers_unix(); }

    #[cfg(not(any(target_os = "windows", target_os = "macos", target_os = "linux")))]
    { vec![] }
}

/// Print a PDF file on the given printer. Blocks until the print command launches.
pub fn print_file(file_path: &Path, printer_name: &str, copies: u32, pages: &str) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    return print_windows(file_path, printer_name, copies, pages);

    #[cfg(any(target_os = "macos", target_os = "linux"))]
    { return print_unix(file_path, printer_name, copies, pages); }

    #[cfg(not(any(target_os = "windows", target_os = "macos", target_os = "linux")))]
    { Err("Unsupported platform".into()) }
}

// ── Unix (macOS + Linux via CUPS) ────────────────────────────────────────────

#[cfg(any(target_os = "macos", target_os = "linux"))]
fn list_printers_unix() -> Vec<PrinterInfo> {
    use std::process::Command;

    // Detect default printer (lpstat -d outputs "system default destination: NAME")
    let default_printer = Command::new("lpstat")
        .args(["-d"])
        .output()
        .ok()
        .and_then(|o| {
            let s = String::from_utf8_lossy(&o.stdout).to_string();
            // Line looks like: "system default destination: HP_LaserJet"
            if s.contains("no system default") || s.trim().is_empty() {
                return None;
            }
            s.split_whitespace().last().map(str::to_string)
        })
        .unwrap_or_default();

    let output = Command::new("lpstat").args(["-p"]).output();
    let Ok(out) = output else { return vec![] };

    // If no output at all, CUPS has no printers configured
    if out.stdout.is_empty() {
        return vec![];
    }

    let text = String::from_utf8_lossy(&out.stdout);
    text.lines()
        .filter_map(|line| {
            // "printer NAME is idle."  or  "printer NAME is processing"
            let parts: Vec<&str> = line.split_whitespace().collect();
            if parts.len() < 4 || parts[0] != "printer" {
                return None;
            }
            let name = parts[1].to_string();
            let status = match parts[3] {
                "idle" => PrinterStatus::Online,
                "processing" | "busy" => PrinterStatus::Busy,
                "disabled" => PrinterStatus::Offline,
                _ => PrinterStatus::Offline,
            };
            Some(PrinterInfo {
                is_default: name == default_printer,
                name,
                status,
            })
        })
        .collect()
}

#[cfg(any(target_os = "macos", target_os = "linux"))]
fn print_unix(file_path: &Path, printer_name: &str, copies: u32, pages: &str) -> Result<(), String> {
    use std::process::Command;
    let mut cmd = Command::new("lp");
    // Only pass -d if a specific printer was requested
    if !printer_name.is_empty() && printer_name != "Auto" {
        cmd.arg("-d").arg(printer_name);
    }
    cmd.arg("-n").arg(copies.to_string());
    if pages != "all" {
        cmd.arg("-P").arg(pages);
    }
    cmd.arg(file_path);
    let status = cmd.status().map_err(|e| e.to_string())?;
    if status.success() {
        Ok(())
    } else {
        Err(format!("lp exited with code {:?}", status.code()))
    }
}

// ── Windows ──────────────────────────────────────────────────────────────────

#[cfg(target_os = "windows")]
fn list_printers_windows() -> Vec<PrinterInfo> {
    use std::process::Command;
    // Use PowerShell to query printers
    let output = Command::new("powershell")
        .args(["-NoProfile", "-Command", "Get-Printer | Select-Object -Property Name,PrinterStatus | ConvertTo-Json"])
        .output();
    let Ok(out) = output else { return vec![] };
    let text = String::from_utf8_lossy(&out.stdout);

    #[derive(serde::Deserialize)]
    struct WinPrinter {
        #[serde(rename = "Name")]
        name: String,
        #[serde(rename = "PrinterStatus")]
        printer_status: u32,
    }

    let printers: Vec<WinPrinter> = serde_json::from_str(&text).unwrap_or_default();
    printers
        .into_iter()
        .map(|p| PrinterInfo {
            status: match p.printer_status {
                0 => PrinterStatus::Online,
                3 => PrinterStatus::Offline,
                _ => PrinterStatus::Error,
            },
            is_default: false, // TODO: detect via registry
            name: p.name,
        })
        .collect()
}

#[cfg(target_os = "windows")]
fn print_windows(file_path: &Path, printer_name: &str, copies: u32, _pages: &str) -> Result<(), String> {
    use std::process::Command;
    // SumatraPDF silent print is the most reliable cross-version approach
    // Falls back to ShellExecute Print verb if SumatraPDF is not available
    let sumatra = which_sumatra();
    if let Some(exe) = sumatra {
        let mut cmd = Command::new(exe);
        cmd.args(["-print-to", printer_name, "-print-settings", &format!("{}copies", copies)]);
        cmd.arg(file_path);
        let status = cmd.status().map_err(|e| e.to_string())?;
        if status.success() { return Ok(()); }
    }
    // Fallback: PowerShell Start-Process -Verb Print
    let path_str = file_path.to_str().ok_or("invalid path")?;
    let script = format!(
        "Start-Process -FilePath '{}' -Verb Print -Wait",
        path_str.replace('\'', "''")
    );
    let status = Command::new("powershell")
        .args(["-NoProfile", "-Command", &script])
        .status()
        .map_err(|e| e.to_string())?;
    if status.success() { Ok(()) } else { Err("Print command failed".into()) }
}

#[cfg(target_os = "windows")]
fn which_sumatra() -> Option<String> {
    let candidates = [
        r"C:\Program Files\SumatraPDF\SumatraPDF.exe",
        r"C:\Program Files (x86)\SumatraPDF\SumatraPDF.exe",
    ];
    candidates.iter().find(|p| Path::new(p).exists()).map(|s| s.to_string())
}
