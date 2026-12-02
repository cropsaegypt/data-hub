'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import {
  Lock, Folder as FolderIcon, FileText, Download, Eye, ShieldCheck,
  RefreshCw, Key, AlertCircle, HardDrive, ExternalLink, Upload, CheckCircle2
} from 'lucide-react';
import { CropsaLogo } from '../../../components/CropsaLogo';
import { API_BASE, getToken, setToken, setCurrentUser } from '../../../lib/api';

export default function SharedViewPage() {
  const params = useParams();
  const token = params?.token as string;

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  const [sharePassword, setSharePassword] = useState('');
  const [loginUser, setLoginUser] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [previewFile, setPreviewFile] = useState<any>(null);

  // External Upload-Only State
  const [extFile, setExtFile] = useState<File | null>(null);
  const [extUploading, setExtUploading] = useState(false);
  const [extProgress, setExtProgress] = useState(0);
  const [extSpeed, setExtSpeed] = useState('');
  const [extEta, setExtEta] = useState('');
  const [extSuccess, setExtSuccess] = useState('');
  const [extError, setExtError] = useState('');

  const handleExternalUpload = (file: File) => {
    setExtUploading(true);
    setExtProgress(0);
    setExtSpeed('');
    setExtEta('');
    setExtSuccess('');
    setExtError('');

    const fd = new FormData();
    fd.append('file', file);
    const xhr = new XMLHttpRequest();
    const startTime = Date.now();
    xhr.open('POST', `${API_BASE}/share/${token}/upload`);

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable) {
        setExtProgress(Math.round((ev.loaded / ev.total) * 100));
        const elapsed = Math.max((Date.now() - startTime) / 1000, 0.1);
        const bps = ev.loaded / elapsed;
        const mbps = bps / (1024 * 1024);
        setExtSpeed(mbps >= 1 ? `${mbps.toFixed(1)} MB/s` : `${(bps / 1024).toFixed(0)} KB/s`);
        const eta = Math.ceil((ev.total - ev.loaded) / Math.max(bps, 1));
        setExtEta(eta > 60 ? `${Math.ceil(eta / 60)} دقيقة` : `${eta} ثانية`);
      }
    };

    xhr.onload = () => {
      setExtUploading(false);
      if (xhr.status >= 200 && xhr.status < 300) {
        setExtProgress(100);
        setExtSuccess(`تم إرسال "${file.name}" وحفظه بنجاح!`);
        setExtFile(null);
      } else {
        try {
          const j = JSON.parse(xhr.responseText);
          setExtError(j.detail || 'فشل رفع الملف');
        } catch {
          setExtError('تعذر رفع الملف');
        }
      }
    };
    xhr.onerror = () => {
      setExtUploading(false);
      setExtError('تعذر الاتصال بالخادم');
    };
    xhr.send(fd);
  };

  const fetchShared = async (pwd?: string) => {
    setLoading(true);
    setError('');
    try {
      const headers: Record<string, string> = {};
      const jwt = getToken();
      if (jwt) headers['Authorization'] = `Bearer ${jwt}`;

      const qs = pwd ? `?password=${encodeURIComponent(pwd)}` : '';
      const res = await fetch(`${API_BASE}/share/${token}${qs}`, { headers });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.detail || 'تعذر فتح رابط المشاركة');
      }
      setData(json);
    } catch (err: any) {
      setError(err.message || 'خطأ في فتح الرابط');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) fetchShared();
  }, [token]);

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchShared(sharePassword);
  };

  const handleAuthLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: loginUser, password: loginPass })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.detail || 'بيانات الدخول غير صحيحة');
      setToken(json.access_token);
      setCurrentUser(json.user);
      fetchShared();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const formatBytes = (bytes: number) => {
    if (!bytes) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
  };

  const getFileUrl = (fileId: number, inline: boolean) => {
    const pwd = sharePassword ? `&password=${encodeURIComponent(sharePassword)}` : '';
    const jwt = getToken() ? `&auth_token=${encodeURIComponent(getToken()!)}` : '';
    return `${API_BASE}/share/${token}/file/${fileId}?inline=${inline}${pwd}${jwt}`;
  };

  if (!loading && data?.share_mode === 'upload_only') {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6 text-slate-800" dir="rtl">
        <div className="max-w-lg w-full bg-white rounded-3xl border border-slate-200 shadow-xl p-8 space-y-6">
          <div className="text-center space-y-2">
            <div className="w-14 h-14 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto border border-emerald-100">
              <Upload className="w-7 h-7" />
            </div>
            <h1 className="text-xl font-extrabold text-slate-900">إرسال ملف إلى: {data.folder?.name}</h1>
            <p className="text-xs text-slate-500">هذه الصفحة مخصصة لاستلام الملفات فقط — اسحب الملف أو اختره من جهازك</p>
          </div>

          {extSuccess && (
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-800 text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
              <span>{extSuccess}</span>
            </div>
          )}

          {extError && (
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-rose-800 text-xs font-bold flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-rose-600 flex-shrink-0" />
              <span>{extError}</span>
            </div>
          )}

          <label
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (e.dataTransfer?.files?.[0]) {
                setExtFile(e.dataTransfer.files[0]);
                handleExternalUpload(e.dataTransfer.files[0]);
              }
            }}
            className="block border-2 border-dashed border-slate-300 hover:border-emerald-500 bg-slate-50/70 hover:bg-emerald-50/30 rounded-2xl p-10 text-center cursor-pointer transition-all space-y-3"
          >
            <input
              type="file"
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.[0]) {
                  setExtFile(e.target.files[0]);
                  handleExternalUpload(e.target.files[0]);
                }
              }}
            />
            <FolderIcon className="w-10 h-10 text-emerald-600 mx-auto" />
            <p className="text-sm font-bold text-slate-800">
              {extFile ? extFile.name : 'اسحب الملف وأفلته هنا أو اضغط للاختيار'}
            </p>
            <p className="text-[11px] text-slate-400">يدعم كافة الصور والمستندات والملفات المضغوطة</p>
          </label>

          {extUploading && (
            <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-2xl space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-emerald-900">
                <span>جاري الرفع... {extProgress}%</span>
                <span className="font-mono text-[11px] text-emerald-700">
                  {extSpeed} {extEta ? `• المتبقي: ${extEta}` : ''}
                </span>
              </div>
              <div className="w-full bg-emerald-100 h-2.5 rounded-full overflow-hidden">
                <div className="h-full bg-emerald-600 transition-all duration-200 rounded-full" style={{ width: `${Math.max(extProgress, 8)}%` }} />
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-emerald-50/40 text-slate-800 p-6 md:p-10" dir="rtl">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="bg-white/90 backdrop-blur-md border border-slate-200/80 rounded-3xl px-6 py-4 shadow-xs flex items-center justify-between">
          <CropsaLogo variant="horizontal" showSubtitle={true} />
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-full border border-emerald-200">
            <ShieldCheck className="w-4 h-4" />
            <span>مشاركة آمنة عبر كروبسا</span>
          </span>
        </div>

        {loading && (
          <div className="bg-white rounded-3xl border border-slate-200 p-16 text-center space-y-3">
            <RefreshCw className="w-8 h-8 text-emerald-600 animate-spin mx-auto" />
            <p className="text-sm font-semibold text-slate-600">جاري التحقق وفتح المحتوى المشارك...</p>
          </div>
        )}

        {!loading && error && (
          <div className="bg-white rounded-3xl border border-rose-200 p-8 text-center space-y-3 max-w-md mx-auto">
            <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
            <p className="text-sm font-bold text-rose-700">{error}</p>
            {data?.share_mode === 'password' && (
              <button onClick={() => setError('')} className="text-xs text-emerald-700 font-bold hover:underline cursor-pointer">
                المحاولة مرة أخرى
              </button>
            )}
          </div>
        )}

        {/* Password Lock Screen */}
        {!loading && data?.locked && data.share_mode === 'password' && (
          <div className="max-w-md mx-auto bg-white rounded-3xl border border-slate-200 shadow-xl p-8 space-y-5">
            <div className="w-12 h-12 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center mx-auto">
              <Key className="w-6 h-6" />
            </div>
            <div className="text-center space-y-1">
              <h2 className="text-lg font-bold text-slate-900">محتوى محمي بكلمة مرور</h2>
              <p className="text-xs text-slate-500">أدخل كلمة المرور المرفقة مع الرابط لفتح الملفات</p>
            </div>
            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              <input
                type="password"
                required
                value={sharePassword}
                onChange={(e) => setSharePassword(e.target.value)}
                placeholder="أدخل كلمة المرور..."
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <button type="submit" className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm rounded-xl shadow-sm cursor-pointer">
                فتح المحتوى
              </button>
            </form>
          </div>
        )}

        {/* Auth Login Screen */}
        {!loading && data?.locked && data.share_mode === 'auth' && (
          <div className="max-w-md mx-auto bg-white rounded-3xl border border-slate-200 shadow-xl p-8 space-y-5">
            <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto">
              <Lock className="w-6 h-6" />
            </div>
            <div className="text-center space-y-1">
              <h2 className="text-lg font-bold text-slate-900">يتطلب تسجيل الدخول</h2>
              <p className="text-xs text-slate-500">هذا المجلد متاح لأعضاء مركز بيانات كروبسا المسجلين فقط</p>
            </div>
            <form onSubmit={handleAuthLogin} className="space-y-4">
              <input
                type="text"
                required
                value={loginUser}
                onChange={(e) => setLoginUser(e.target.value)}
                placeholder="اسم المستخدم"
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm"
              />
              <input
                type="password"
                required
                value={loginPass}
                onChange={(e) => setLoginPass(e.target.value)}
                placeholder="كلمة المرور"
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm"
              />
              <button type="submit" className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm rounded-xl shadow-sm cursor-pointer">
                تسجيل الدخول وفتح الرابط
              </button>
            </form>
          </div>
        )}

        {/* Unlocked Folder */}
        {!loading && data && !data.locked && data.target_type === 'folder' && (
          <div className="space-y-6">
            <div className="bg-white rounded-3xl border border-slate-200 p-6 flex items-center justify-between shadow-xs">
              <div className="flex items-center gap-4">
                <div className="p-3.5 bg-emerald-50 text-emerald-700 rounded-2xl border border-emerald-100">
                  <FolderIcon className="w-7 h-7" />
                </div>
                <div>
                  <h1 className="text-xl font-extrabold text-slate-900">{data.folder?.name}</h1>
                  <p className="text-xs text-slate-500 mt-0.5">{data.folder?.department || 'قسم عام'} • {data.files?.length || 0} ملف</p>
                </div>
              </div>
            </div>

            {data.files?.length === 0 ? (
              <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center text-slate-400 text-sm">
                <HardDrive className="w-10 h-10 mx-auto mb-3 text-slate-300" />
                هذا المجلد فارغ حالياً
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {data.files.map((f: any) => (
                  <div key={f.id} className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs hover:shadow-md transition-all space-y-4">
                    <div className="flex items-start gap-3">
                      <div className="p-2.5 bg-emerald-50 text-emerald-700 rounded-xl">
                        <FileText className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="text-xs font-bold text-slate-900 line-clamp-2">{f.original_name}</h3>
                        <p className="text-[11px] text-slate-400 font-mono mt-1">{formatBytes(f.file_size)}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                      <button
                        onClick={() => setPreviewFile(f)}
                        className="flex-1 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>فتح ومعاينة</span>
                      </button>
                      <a
                        href={getFileUrl(f.id, false)}
                        className="py-2 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Unlocked Single File */}
        {!loading && data && !data.locked && data.target_type === 'file' && data.file && (
          <div className="bg-white rounded-3xl border border-slate-200 p-8 shadow-sm space-y-6">
            <div className="flex items-center justify-between flex-wrap gap-4">
              <div className="flex items-center gap-4">
                <div className="p-3.5 bg-emerald-50 text-emerald-700 rounded-2xl">
                  <FileText className="w-7 h-7" />
                </div>
                <div>
                  <h1 className="text-lg font-extrabold text-slate-900">{data.file.original_name}</h1>
                  <p className="text-xs text-slate-400 font-mono mt-0.5">{formatBytes(data.file.file_size)}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPreviewFile(data.file)}
                  className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer"
                >
                  <Eye className="w-4 h-4" />
                  <span>فتح مباشر</span>
                </button>
                <a
                  href={getFileUrl(data.file.id, false)}
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  <span>تحميل الملف</span>
                </a>
              </div>
            </div>
          </div>
        )}

        {/* Inline File Preview Modal */}
        {previewFile && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl shadow-2xl max-w-4xl w-full p-6 space-y-4 max-h-[90vh] flex flex-col">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="font-bold text-slate-900 text-sm truncate">{previewFile.original_name}</h3>
                <button onClick={() => setPreviewFile(null)} className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer">✕</button>
              </div>
              <div className="flex-1 overflow-auto min-h-[350px] bg-slate-50 rounded-2xl border border-slate-200 flex items-center justify-center p-2">
                {(previewFile.mime_type || '').startsWith('image/') ? (
                  <img src={getFileUrl(previewFile.id, true)} alt={previewFile.original_name} className="max-h-[65vh] rounded-xl object-contain" />
                ) : (previewFile.mime_type || '').startsWith('video/') ? (
                  <video src={getFileUrl(previewFile.id, true)} controls className="max-h-[65vh] rounded-xl w-full" />
                ) : (previewFile.mime_type || '').includes('pdf') ? (
                  <iframe src={getFileUrl(previewFile.id, true)} className="w-full h-[65vh] rounded-xl border-0" />
                ) : (
                  <div className="text-center space-y-3 p-8">
                    <FileText className="w-12 h-12 text-slate-400 mx-auto" />
                    <p className="text-xs text-slate-500">يمكنك فتح الملف في نافذة جديدة أو تحميله مباشرة</p>
                    <a href={getFileUrl(previewFile.id, true)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold">
                      <ExternalLink className="w-3.5 h-3.5" /> فتح في المتصفح
                    </a>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
