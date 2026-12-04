import { useRef, useState } from "react";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  File,
  FileImage,
  FileVideo,
  FileArchive,
  FileText,
  FolderOpen,
  Wifi,
  Globe,
  QrCode,
  Copy,
  Check,
  Trash2,
  Zap,
  ShieldCheck,
  Settings,
  History,
  Smartphone,
  Plus,
  Upload,
} from "lucide-react";

type TransferFile = {
  id: string;
  file: File;
};

function formatBytes(bytes: number) {
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const index = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, index)).toFixed(2)} ${units[index]}`;
}

function getFileIcon(file: File) {
  if (file.type.startsWith("image/")) return <FileImage />;
  if (file.type.startsWith("video/")) return <FileVideo />;
  if (file.type === "application/pdf" || file.type.startsWith("text/")) return <FileText />;
  if (file.name.endsWith(".zip") || file.name.endsWith(".rar") || file.name.endsWith(".7z")) return <FileArchive />;
  return <File />;
}

function App() {
  const [activeTab, setActiveTab] = useState<"send" | "receive">("send");
  const [files, setFiles] = useState<TransferFile[]>([]);
  const [roomCode, setRoomCode] = useState("");
  const [myCode] = useState(() => String(Math.floor(100000 + Math.random() * 900000)));
  const [copied, setCopied] = useState(false);
  const [connectionMode, setConnectionMode] = useState<"wifi" | "internet">("internet");
  const fileInput = useRef<HTMLInputElement>(null);

  function addFiles(selected: FileList | null) {
    if (!selected) return;

    const newFiles = Array.from(selected).map(file => ({
      id: `${Date.now()}-${Math.random()}`,
      file
    }));

    setFiles(previous => [...previous, ...newFiles]);
  }

  function removeFile(id: string) {
    setFiles(previous => previous.filter(item => item.id !== id));
  }

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(myCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  const totalSize = files.reduce((total, item) => total + item.file.size, 0);

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-icon"><Zap size={23} fill="currentColor" /></div>
          <div>
            <div className="brand-name">File<span>Yar</span></div>
            <div className="brand-caption">انتقال سریع فایل</div>
          </div>
        </div>

        <button className="icon-button" aria-label="تنظیمات">
          <Settings size={20} />
        </button>
      </header>

      <section className="welcome-section">
        <div className="welcome-badge">
          <span className="online-dot" />
          انتقال سریع و مستقیم
        </div>
        <h1>فایل‌هات رو<br /><span>سریع منتقل کن!</span></h1>
        <p>بدون دردسر، بدون دیتابیس و با اتصال مستقیم بین دستگاه‌ها.</p>
      </section>

      <section className="connection-card">
        <div className="connection-heading">
          <div>
            <span className="small-label">روش اتصال</span>
            <h2>انتخاب شبکه</h2>
          </div>
          <div className="connection-status">
            <span className="online-dot" />
            آماده
          </div>
        </div>

        <div className="connection-options">
          <button
            className={`connection-option ${connectionMode === "wifi" ? "selected" : ""}`}
            onClick={() => setConnectionMode("wifi")}
          >
            <Wifi size={21} />
            <span>Wi-Fi محلی</span>
            <small>شبکه مشترک</small>
          </button>

          <button
            className={`connection-option ${connectionMode === "internet" ? "selected" : ""}`}
            onClick={() => setConnectionMode("internet")}
          >
            <Globe size={21} />
            <span>اینترنت</span>
            <small>از هر جای دنیا</small>
          </button>
        </div>
      </section>

      <section className="transfer-card">
        <div className="tab-switch">
          <button
            className={activeTab === "send" ? "active" : ""}
            onClick={() => setActiveTab("send")}
          >
            <ArrowUpFromLine size={18} />
            ارسال فایل
          </button>
          <button
            className={activeTab === "receive" ? "active" : ""}
            onClick={() => setActiveTab("receive")}
          >
            <ArrowDownToLine size={18} />
            دریافت فایل
          </button>
        </div>

        {activeTab === "send" ? (
          <div className="send-content">
            <div
              className="drop-zone"
              onClick={() => fileInput.current?.click()}
              onDragOver={event => event.preventDefault()}
              onDrop={event => {
                event.preventDefault();
                addFiles(event.dataTransfer.files);
              }}
              role="button"
              tabIndex={0}
              onKeyDown={event => {
                if (event.key === "Enter" || event.key === " ") {
                  fileInput.current?.click();
                }
              }}
            >
              <input
                ref={fileInput}
                type="file"
                multiple
                hidden
                onChange={event => {
                  addFiles(event.target.files);
                  event.target.value = "";
                }}
              />
              <div className="upload-icon"><Upload size={27} /></div>
              <h3>فایل‌ها رو انتخاب کن</h3>
              <p>برای انتخاب فایل ضربه بزن یا فایل رو اینجا رها کن</p>
              <button className="choose-button" type="button">
                <Plus size={17} />
                انتخاب فایل
              </button>
            </div>

            {files.length > 0 && (
              <div className="selected-files">
                <div className="file-list-heading">
                  <strong>فایل‌های انتخاب‌شده</strong>
                  <span>{files.length} فایل · {formatBytes(totalSize)}</span>
                </div>

                {files.map(item => (
                  <div className="file-row" key={item.id}>
                    <div className="file-type-icon">{getFileIcon(item.file)}</div>
                    <div className="file-details">
                      <strong>{item.file.name}</strong>
                      <small>{formatBytes(item.file.size)}</small>
                    </div>
                    <button
                      className="remove-button"
                      onClick={() => removeFile(item.id)}
                      aria-label="حذف فایل"
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                ))}

                <button className="send-button" disabled>
                  <ArrowUpFromLine size={19} />
                  ارسال فایل‌ها
                  <span>به‌زودی</span>
                </button>
              </div>
            )}

            {files.length === 0 && (
              <div className="empty-hint">
                <ShieldCheck size={17} />
                فایل‌های انتخابی فقط در این مرحله نمایش داده می‌شوند.
              </div>
            )}
          </div>
        ) : (
          <div className="receive-content">
            <div className="receive-illustration">
              <div className="phone-circle"><Smartphone size={37} /></div>
              <div className="receive-arrow"><ArrowDownToLine size={22} /></div>
            </div>

            <h3>آماده دریافت فایل هستی؟</h3>
            <p>کد اتصال گوشی فرستنده رو وارد کن.</p>

            <label className="code-label" htmlFor="room-code">کد اتصال ۶ رقمی</label>
            <input
              id="room-code"
              className="code-input"
              inputMode="numeric"
              maxLength={6}
              placeholder="۰۰۰۰۰۰"
              value={roomCode}
              onChange={event => setRoomCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
            />

            <button className="receive-button" disabled={roomCode.length !== 6}>
              <ArrowDownToLine size={19} />
              اتصال و دریافت
              <span>به‌زودی</span>
            </button>
          </div>
        )}
      </section>

      <section className="my-code-card">
        <div className="my-code-info">
          <div className="code-icon"><QrCode size={22} /></div>
          <div>
            <small>کد نمایشی دستگاه شما</small>
            <strong>{myCode}</strong>
          </div>
        </div>
        <button className="copy-button" onClick={copyCode}>
          {copied ? <Check size={17} /> : <Copy size={17} />}
          {copied ? "کپی شد" : "کپی"}
        </button>
      </section>

      <section className="features-grid">
        <div className="feature-item">
          <Zap size={20} />
          <strong>سرعت بالا</strong>
          <small>انتقال مستقیم</small>
        </div>
        <div className="feature-item">
          <ShieldCheck size={20} />
          <strong>امنیت</strong>
          <small>اتصال کنترل‌شده</small>
        </div>
        <div className="feature-item">
          <History size={20} />
          <strong>بدون دیتابیس</strong>
          <small>بدون ثبت دائمی</small>
        </div>
      </section>

      <footer className="bottom-note">
        <FolderOpen size={16} />
        FileYar · نسخه 1.0.0
      </footer>
    </main>
  );
}

export default App;

