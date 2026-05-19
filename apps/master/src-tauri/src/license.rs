use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::path::PathBuf;
use std::time::{SystemTime, UNIX_EPOCH};

// Salt used during hashing — never the key itself
const SALT: &[u8] = b"AP_2024_xK9mP_pr1nt_s3c";

// SHA-256(SALT || lowercase(key)) and the corresponding duration in days.
// These are the only values stored in the binary — original keys are not present.
const VALID_HASHES: &[(&str, u32)] = &[
    ("ddf8f7be8534465a055e660f389b05065b147f185a38a7e76c7997957beb47d0", 5),
    ("4f2c338290ac58576e5d81fae6e7162a5320f941e2605f72a0805f969fd8209c", 30),
];

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct License {
    pub key_hash: String,
    pub activated_at: u64,
    pub duration_days: u32,
}

#[derive(Debug, Serialize)]
pub struct LicenseStatus {
    pub active: bool,
    pub days_remaining: i64,
    pub duration_days: u32,
    pub plan: String,
}

fn now_secs() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs()
}

fn hash_key(key: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(SALT);
    hasher.update(key.trim().to_lowercase().as_bytes());
    format!("{:x}", hasher.finalize())
}

/// Returns Some(duration_days) if the key is known, None otherwise.
pub fn validate_key(key: &str) -> Option<u32> {
    let h = hash_key(key);
    VALID_HASHES
        .iter()
        .find(|(known_hash, _)| *known_hash == h.as_str())
        .map(|(_, days)| *days)
}

pub fn license_path(app_data_dir: &PathBuf) -> PathBuf {
    app_data_dir.join("license.json")
}

pub fn load_license(app_data_dir: &PathBuf) -> Option<License> {
    let path = license_path(app_data_dir);
    let data = std::fs::read_to_string(path).ok()?;
    serde_json::from_str(&data).ok()
}

pub fn save_license(app_data_dir: &PathBuf, license: &License) -> Result<(), String> {
    std::fs::create_dir_all(app_data_dir).map_err(|e| e.to_string())?;
    let path = license_path(app_data_dir);
    let data = serde_json::to_string(license).map_err(|e| e.to_string())?;
    std::fs::write(path, data).map_err(|e| e.to_string())
}

pub fn get_status(license: &License) -> LicenseStatus {
    let expiry = license.activated_at + (license.duration_days as u64 * 86_400);
    let now = now_secs();
    let days_remaining = ((expiry as i64) - (now as i64)) / 86_400;
    let active = now < expiry;
    let plan = if license.duration_days <= 5 {
        "Trial (5 days)".into()
    } else {
        "Monthly (30 days)".into()
    };
    LicenseStatus { active, days_remaining, duration_days: license.duration_days, plan }
}

pub fn activate(app_data_dir: &PathBuf, key: &str) -> Result<LicenseStatus, String> {
    let duration_days = validate_key(key).ok_or_else(|| "Invalid license key".to_string())?;
    let license = License {
        key_hash: hash_key(key),
        activated_at: now_secs(),
        duration_days,
    };
    save_license(app_data_dir, &license)?;
    Ok(get_status(&license))
}
