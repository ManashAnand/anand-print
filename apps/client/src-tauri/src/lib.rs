use once_cell::sync::OnceCell;
use tauri::{AppHandle, Emitter};

static RUNTIME: OnceCell<tokio::runtime::Runtime> = OnceCell::new();

fn rt() -> &'static tokio::runtime::Runtime {
    RUNTIME.get_or_init(|| tokio::runtime::Runtime::new().unwrap())
}

/// Starts a UDP listener on port 9876. When a Master broadcast is received
/// (format: "ANAND_PRINT:<ip>:<port>"), emits "master_discovered" event to
/// the frontend with the full WebSocket URL.
#[tauri::command]
fn start_discovery(app: AppHandle) {
    rt().spawn(async move {
        use tokio::net::UdpSocket;
        let Ok(sock) = UdpSocket::bind("0.0.0.0:9876").await else {
            eprintln!("[discovery] failed to bind UDP port 9876");
            return;
        };
        let _ = sock.set_broadcast(true);
        let mut buf = [0u8; 256];
        loop {
            let Ok((len, _)) = sock.recv_from(&mut buf).await else { continue };
            let msg = String::from_utf8_lossy(&buf[..len]);
            if let Some(addr) = msg.strip_prefix("ANAND_PRINT:") {
                let ws_url = format!("ws://{}/ws", addr.trim());
                let _ = app.emit("master_discovered", &ws_url);
            }
        }
    });
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![start_discovery])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
