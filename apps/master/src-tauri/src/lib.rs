mod license;
mod models;
mod printer;
mod queue;
mod server;

use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::Arc;
use tokio::sync::{broadcast, Mutex};
use tauri::{AppHandle, Emitter, Manager, State};
use once_cell::sync::OnceCell;

use license::LicenseStatus;
use models::PrinterInfo;
use queue::PrintQueue;
use server::{AppEvent, AppState};

struct ServerHandle(Arc<Mutex<Option<tokio::task::JoinHandle<()>>>>);
struct BroadcastHandle(Arc<Mutex<Option<tokio::task::JoinHandle<()>>>>);
struct AppDataDir(PathBuf);
struct SharedState(AppState);

static RUNTIME: OnceCell<tokio::runtime::Runtime> = OnceCell::new();

fn rt() -> &'static tokio::runtime::Runtime {
    RUNTIME.get_or_init(|| tokio::runtime::Runtime::new().unwrap())
}

#[tauri::command]
fn get_license_status(data_dir: State<'_, AppDataDir>) -> LicenseStatus {
    license::load_license(&data_dir.0)
        .map(|l| license::get_status(&l))
        .unwrap_or(LicenseStatus {
            active: false,
            days_remaining: 0,
            duration_days: 0,
            plan: "Unlicensed".into(),
        })
}

#[tauri::command]
fn activate_license(key: String, data_dir: State<'_, AppDataDir>) -> Result<LicenseStatus, String> {
    license::activate(&data_dir.0, &key)
}

#[tauri::command]
fn get_printers() -> Vec<PrinterInfo> {
    printer::list_printers()
}

#[tauri::command]
fn get_local_ip() -> String {
    local_ip_address::local_ip()
        .map(|ip| ip.to_string())
        .unwrap_or_else(|_| "127.0.0.1".into())
}

#[tauri::command]
async fn start_server(
    port: u16,
    state: State<'_, SharedState>,
    handle: State<'_, ServerHandle>,
    bcast: State<'_, BroadcastHandle>,
    app: AppHandle,
) -> Result<(), String> {
    let mut lock = handle.0.lock().await;
    if lock.is_some() {
        return Err("Server already running".into());
    }

    let app_state = state.0.clone();
    let mut rx = app_state.events.subscribe();

    // Forward Rust events -> Tauri frontend events
    let app_clone = app.clone();
    tokio::spawn(async move {
        while let Ok(event) = rx.recv().await {
            match event {
                AppEvent::DeviceConnected(d) => {
                    let _ = app_clone.emit("device_connected", &d);
                }
                AppEvent::DeviceDisconnected(id) => {
                    let _ = app_clone.emit("device_disconnected", &id);
                }
                AppEvent::JobAdded(job) => {
                    let _ = app_clone.emit("job_added", &job);
                }
                AppEvent::JobStatus { id, status, error } => {
                    let _ = app_clone.emit("job_status", serde_json::json!({
                        "id": id,
                        "status": status,
                        "error": error,
                    }));
                }
                AppEvent::Log(msg) => {
                    let _ = app_clone.emit("server_log", &msg);
                }
            }
        }
    });

    let server_state = app_state.clone();
    let handle_task = rt().spawn(server::run_server(port, server_state));
    *lock = Some(handle_task);

    // Start UDP broadcaster so clients can auto-discover this master
    let ip = local_ip_address::local_ip()
        .map(|ip| ip.to_string())
        .unwrap_or_else(|_| "127.0.0.1".into());
    let bcast_msg = format!("ANAND_PRINT:{}:{}", ip, port);
    let bcast_task = rt().spawn(async move {
        use tokio::net::UdpSocket;
        let Ok(sock) = UdpSocket::bind("0.0.0.0:0").await else { return };
        let _ = sock.set_broadcast(true);
        loop {
            let _ = sock.send_to(bcast_msg.as_bytes(), "255.255.255.255:9876").await;
            tokio::time::sleep(tokio::time::Duration::from_secs(2)).await;
        }
    });
    *bcast.0.lock().await = Some(bcast_task);

    Ok(())
}

#[tauri::command]
async fn stop_server(
    handle: State<'_, ServerHandle>,
    bcast: State<'_, BroadcastHandle>,
) -> Result<(), String> {
    if let Some(h) = handle.0.lock().await.take() {
        h.abort();
    }
    if let Some(b) = bcast.0.lock().await.take() {
        b.abort();
    }
    Ok(())
}

#[tauri::command]
async fn cancel_job(job_id: String, state: State<'_, SharedState>) -> Result<(), String> {
    state.0.queue.cancel(&job_id);
    Ok(())
}

#[tauri::command]
async fn retry_job(job_id: String, state: State<'_, SharedState>) -> Result<(), String> {
    state.0.queue.retry(&job_id);
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let (tx, _) = broadcast::channel::<AppEvent>(256);
    let app_state = AppState {
        queue: PrintQueue::new(),
        events: tx,
        sessions: Arc::new(Mutex::new(HashMap::new())),
    };

    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .manage(SharedState(app_state))
        .manage(ServerHandle(Arc::new(Mutex::new(None))))
        .manage(BroadcastHandle(Arc::new(Mutex::new(None))))
        .setup(|app| {
            let data_dir = app.path().app_data_dir()
                .unwrap_or_else(|_| PathBuf::from("."));
            app.manage(AppDataDir(data_dir));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_license_status,
            activate_license,
            get_printers,
            get_local_ip,
            start_server,
            stop_server,
            cancel_job,
            retry_job,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
