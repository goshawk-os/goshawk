export type WorkspaceMode = 'troubleshoot' | 'rescue' | 'builder';
export type ThemeMode = 'dark' | 'light';

export interface GeminiModelInfo {
  id: string;
  label: string;
  tier: string;
  description: string;
}

export interface SystemOverview {
  os_name: string;
  hostname: string;
  kernel: string;
  arch: string;
  is_live_usb: boolean;
  desktop: string;
  session_type: string;
  mem_total_gb: number;
  mem_avail_gb: number;
  root_disk: string;
  failed_units: string[];
  installed_kernels: string[];
  kernel_module_mismatch: boolean;
  has_pkexec: boolean;
  has_timeshift: boolean;
  has_btrfs: boolean;
  apps_dir: string;
  rescue_mounted: boolean;
}

export interface AssistantStatus {
  version: string;
  api_key_configured: boolean;
  api_key_source: string;
  default_model: string;
  overview: SystemOverview;
}

export interface PartitionInfo {
  disk: string;
  name: string;
  path: string;
  size: string;
  fstype: string;
  label: string;
  uuid: string;
  mountpoints: string[];
  role_hint: 'efi_boot' | 'btrfs_root' | 'linux_root';
}

export interface DisksResponse {
  ok: boolean;
  table: string;
  partitions: PartitionInfo[];
}

export interface BuilderAppInfo {
  name: string;
  path: string;
  file_count: number;
  files: string[];
  launcher: string | null;
  updated_at: number;
}

export interface ToolEvent {
  id: string;
  name: string;
  args: Record<string, unknown>;
  summary: string;
  ok: boolean;
  output: unknown;
}

export interface PendingAction {
  id: string;
  session_id: string;
  call_id: string;
  tool_name: 'propose_shell_command' | 'propose_write_file' | 'propose_mount_rescue_target';
  description: string;
  command: string;
  path: string;
  content: string;
  root_device: string;
  boot_device: string;
  cwd: string;
  requires_admin: boolean;
  take_snapshot_first: boolean;
  make_executable: boolean;
  status: 'pending' | 'succeeded' | 'failed' | 'declined';
  exit_code: number | null;
  output: string;
  snapshot_taken: boolean;
}

export interface ChatMessage {
  id: string;
  session_id: string;
  role: 'user' | 'assistant';
  content: string;
  tool_events: ToolEvent[];
  pending_actions: PendingAction[];
  created_at: number;
}

export interface SessionInfo {
  id: string;
  title: string;
  mode: WorkspaceMode;
  model: string;
  created_at: number;
  updated_at: number;
}

export interface AuditEntry {
  id: string;
  session_id: string;
  action_type: string;
  summary: string;
  command_or_path: string;
  requires_admin: boolean;
  snapshot_taken: boolean;
  status: string;
  exit_code: number | null;
  output: string;
  created_at: number;
}
