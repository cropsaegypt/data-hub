'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  Upload,
  RefreshCw,
  FileText,
  Database,
  Cloud,
  CheckCircle,
  AlertCircle,
  Clock,
  User as UserIcon,
  LogOut,
  Send,
  Download,
  Trash2,
  Edit2,
  ExternalLink,
  Sparkles,
  Key,
  Users,
  Settings,
  ChevronLeft,
  ChevronDown,
  ChevronRight,
  Folder as FolderIcon,
  FolderPlus,
  Grid,
  List as ListIcon,
  Image as ImageIcon,
  Video as VideoIcon,
  FileCode,
  Activity,
  Zap,
  TrendingUp,
  FileSpreadsheet,
  CheckCircle2,
  Lock,
  ArrowUpRight,
  Filter,
  Plus,
  Mic,
  Brain,
  HardDrive,
  Copy,
  Terminal,
  Shield,
  Layers,
  FileArchive,
  Eye,
  Check,
  Share2,
  Cpu,
  Info
} from 'lucide-react';
import { CropsaLogo } from '../components/CropsaLogo';
import { apiRequest, API_BASE, SERVER_BASE, getToken, setToken, clearToken, getCurrentUser, setCurrentUser } from '../lib/api';

export default function CropsaDataCenterApp() {
  const [currentUser, setCurrentUserState] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<'home' | 'drive' | 'databases' | 'sync' | 'users' | 'audit'>('home');
  
  // Auth Form State
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('admin123');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  // ChatGPT Hero & AI Search State
  const [heroPrompt, setHeroPrompt] = useState('');
  const [thinkMode, setThinkMode] = useState(true);
  const [heroSearching, setHeroSearching] = useState(false);
  const [heroAiResponse, setHeroAiResponse] = useState<string | null>(null);
  const [heroSearchResults, setHeroSearchResults] = useState<any[]>([]);

  // Drive Navigation & Folders
  const [currentFolderId, setCurrentFolderId] = useState<number | null>(null);
  const [currentFolderName, setCurrentFolderName] = useState<string>('كافة الملفات والأقسام');
  const [breadcrumbs, setBreadcrumbs] = useState<{ id: number; name: string }[]>([]);
  const [folders, setFolders] = useState<any[]>([]);
  const [allFlatFolders, setAllFlatFolders] = useState<any[]>([]);
  const [expandedFolders, setExpandedFolders] = useState<Record<number, boolean>>({});
  const [files, setFiles] = useState<any[]>([]);
  const [fileFilterCategory, setFileFilterCategory] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  // Modals
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [showNewFolderModal, setShowNewFolderModal] = useState(false);
  const [showUserModal, setShowUserModal] = useState(false);
  const [editingUser, setEditingUser] = useState<any | null>(null);
  const [selectedFileForPreview, setSelectedFileForPreview] = useState<any | null>(null);
  const [isDragOverWindow, setIsDragOverWindow] = useState(false);

  // Upload Form State
  const [selectedUploadFile, setSelectedUploadFile] = useState<File | null>(null);
  const [uploadCategory, setUploadCategory] = useState('other');
  const [uploadTargetFolderId, setUploadTargetFolderId] = useState<string>('');
  const [syncGdrive, setSyncGdrive] = useState(true);
  const [uploadTags, setUploadTags] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Folder Creation Form
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderDept, setNewFolderDept] = useState('Operations');
  const [newFolderColor, setNewFolderColor] = useState('emerald');

  // User Management State (RBAC)
  const [usersList, setUsersList] = useState<any[]>([]);
  const [newUsername, setNewUsername] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserFullName, setNewUserFullName] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [newUserRole, setNewUserRole] = useState('uploader');
  const [newUserFolders, setNewUserFolders] = useState<number[]>([]);
  const [userActionMsg, setUserActionMsg] = useState<string | null>(null);

  // Granular RBAC Permissions for User
  const [userCanUpload, setUserCanUpload] = useState(true);
  const [userCanDelete, setUserCanDelete] = useState(false);
  const [userCanRename, setUserCanRename] = useState(false);
  const [userCanDownload, setUserCanDownload] = useState(true);
  const [userCanAiSearch, setUserCanAiSearch] = useState(false);

  // File Rename & Delete Modals
  const [renameModalOpen, setRenameModalOpen] = useState(false);
  const [fileToRename, setFileToRename] = useState<any | null>(null);
  const [newFileNameInput, setNewFileNameInput] = useState('');
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [fileToDelete, setFileToDelete] = useState<any | null>(null);

  // Dashboard Summary State
  const [dashboardSummary, setDashboardSummary] = useState<any>(null);

  // Sidebar & Luxury UX State
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [libraryMenuOpen, setLibraryMenuOpen] = useState(true);
  const [dragOverFolderId, setDragOverFolderId] = useState<number | null>(null);

  // Upload Progress, Speed, ETA & URL Import State
  const [uploadMode, setUploadMode] = useState<'file' | 'url'>('file');
  const [importUrl, setImportUrl] = useState('');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadSpeedText, setUploadSpeedText] = useState('');
  const [uploadEtaText, setUploadEtaText] = useState('');

  // Share Modal State (Public / Auth / Password)
  const [shareModalTarget, setShareModalTarget] = useState<{ type: 'folder' | 'file'; id: number; name: string } | null>(null);
  const [shareMode, setShareMode] = useState<'public' | 'auth' | 'password' | 'upload_only'>('public');
  const [shareCustomPassword, setShareCustomPassword] = useState('');
  const [shareResult, setShareResult] = useState<any | null>(null);
  const [shareLoading, setShareLoading] = useState(false);

  // Per-File Visibility Permissions Modal State
  const [filePermsTarget, setFilePermsTarget] = useState<any | null>(null);
  const [fileAllowedUsers, setFileAllowedUsers] = useState<number[]>([]);

  // Helper: Check if current user has permission
  const userHasPerm = (perm: string) => {
    if (!currentUser) return false;
    if (currentUser.role === 'admin') return true;
    const perms = (currentUser.permissions || 'upload,download,rename').split(',');
    return perms.includes(perm);
  };

  // Database Backup Tab State
  const [projects, setProjects] = useState<any[]>([]);
  const [backupJobs, setBackupJobs] = useState<any[]>([]);
  const [dbBackupLoading, setDbBackupLoading] = useState(false);
  const [dbBackupResult, setDbBackupResult] = useState<any | null>(null);
  const [agyFolders, setAgyFolders] = useState<any[]>([]);
  const [selectedAgyFolderId, setSelectedAgyFolderId] = useState<number | null>(null);

  // Sync Hub State
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);

  // Dashboard & Audit State
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [auditFilterAction, setAuditFilterAction] = useState<string>('all');
  const [auditStats, setAuditStats] = useState<any>(null);
  const [gdriveStatus, setGdriveStatus] = useState<any>(null);

  // General Loading State
  const [loading, setLoading] = useState(false);

  // Interactive API Generator State
  const [selectedApiProject, setSelectedApiProject] = useState('ERP-system');
  const [apiBackupScope, setApiBackupScope] = useState<'db' | 'full'>('db');
  const [apiRunMode, setApiRunMode] = useState<'daemon' | 'once'>('daemon');
  const [apiInterval, setApiInterval] = useState('7200');

  // Check initial login
  useEffect(() => {
    const saved = getCurrentUser();
    const token = getToken();
    if (saved && token) {
      setCurrentUserState(saved);
      if (saved.role !== 'admin') {
        setActiveTab('drive');
      }
      loadInitialData();
    }
  }, []);

  // Global Drag and Drop listener
  useEffect(() => {
    const handleDragOver = (e: DragEvent) => {
      e.preventDefault();
      setIsDragOverWindow(true);
    };
    const handleDragLeave = (e: DragEvent) => {
      e.preventDefault();
      if (e.clientX <= 0 || e.clientY <= 0) {
        setIsDragOverWindow(false);
      }
    };
    const handleDrop = (e: DragEvent) => {
      e.preventDefault();
      setIsDragOverWindow(false);
      if (e.dataTransfer && e.dataTransfer.files.length > 0) {
        setSelectedUploadFile(e.dataTransfer.files[0]);
        setShowUploadModal(true);
      }
    };

    window.addEventListener('dragover', handleDragOver);
    window.addEventListener('dragleave', handleDragLeave);
    window.addEventListener('drop', handleDrop);
    return () => {
      window.removeEventListener('dragover', handleDragOver);
      window.removeEventListener('dragleave', handleDragLeave);
      window.removeEventListener('drop', handleDrop);
    };
  }, []);

  const loadInitialData = async () => {
    setLoading(true);
    try {
      await Promise.all([
        fetchFolders(),
        fetchFiles(currentFolderId),
        fetchProjects(),
        fetchBackupJobs(),
        fetchAuditStats(),
        fetchGDriveStatus(),
        fetchUsers()
      ]);
    } catch (err) {
      console.error("Initial load error:", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchFolders = async () => {
    try {
      const [topFolders, flatFolders] = await Promise.all([
        apiRequest<any[]>('/folders'),
        apiRequest<any[]>('/folders?all_flat=true')
      ]);
      setFolders(topFolders || []);
      setAllFlatFolders(flatFolders || []);
    } catch (err) {
      console.error("Failed to load folders:", err);
    }
  };

  const fetchFiles = async (folderId: number | null = null, category: string = 'all') => {
    try {
      let url = '/files?limit=100';
      if (folderId !== null) {
        url += `&folder_id=${folderId}`;
      } else {
        url += '&all_files=true';
      }
      if (category && category !== 'all') {
        url += `&category=${category}`;
      }
      const data = await apiRequest<any[]>(url);
      setFiles(data || []);
    } catch (err) {
      console.error("Failed to load files:", err);
    }
  };

  const fetchProjects = async () => {
    try {
      const [data, agyData] = await Promise.all([
        apiRequest<any>('/backup/projects'),
        apiRequest<any>('/backup/antigravity-folders').catch(() => ({ folders: [] }))
      ]);
      setProjects(data?.projects || []);
      const agyList = agyData?.folders || [];
      setAgyFolders(agyList);
      if (agyList.length > 0 && selectedAgyFolderId === null) {
        setSelectedAgyFolderId(agyList[0].id);
      }
    } catch (err) {
      console.error("Failed to load projects:", err);
    }
  };

  const fetchBackupJobs = async () => {
    try {
      const data = await apiRequest<any[]>('/backup/jobs?limit=20');
      setBackupJobs(data || []);
    } catch (err) {
      console.error("Failed to load backup jobs:", err);
    }
  };

  const fetchAuditStats = async () => {
    try {
      const [stats, logs, summary] = await Promise.all([
        apiRequest<any>('/audit/stats'),
        apiRequest<any[]>('/audit/logs?limit=50'),
        apiRequest<any>('/audit/dashboard-summary').catch(() => null)
      ]);
      setAuditStats(stats);
      setAuditLogs(logs || []);
      if (summary) setDashboardSummary(summary);
    } catch (err) {
      console.error("Failed to load audit:", err);
    }
  };

  const fetchGDriveStatus = async () => {
    try {
      const data = await apiRequest<any>('/backup/gdrive-status');
      setGdriveStatus(data);
    } catch (err) {
      console.error("Failed to load gdrive status:", err);
    }
  };

  const fetchUsers = async () => {
    try {
      const data = await apiRequest<any[]>('/auth/users');
      setUsersList(data || []);
    } catch (err) {
      // Ignored if non-admin
    }
  };

  // Auth Handler
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError('');
    try {
      const res = await apiRequest<any>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password })
      });
      setToken(res.access_token);
      setCurrentUser(res.user);
      setCurrentUserState(res.user);
      if (res.user.role !== 'admin') {
        setActiveTab('drive');
      } else {
        setActiveTab('home');
      }
      loadInitialData();
    } catch (err: any) {
      setAuthError(err.message || 'فشل تسجيل الدخول، تأكد من صحة اسم المستخدم وكلمة المرور');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    clearToken();
    setCurrentUserState(null);
    setActiveTab('home');
  };

  // Folder Navigation
  const navigateToFolder = async (folder: any) => {
    setCurrentFolderId(folder ? folder.id : null);
    setCurrentFolderName(folder ? folder.name : 'كافة الملفات والأقسام');
    setFileFilterCategory('all');
    setActiveTab('drive');

    if (folder) {
      try {
        const crumbs = await apiRequest<any[]>(`/folders/${folder.id}/breadcrumbs`);
        setBreadcrumbs(crumbs || []);
      } catch (e) {
        setBreadcrumbs([{ id: folder.id, name: folder.name }]);
      }
      fetchFiles(folder.id, 'all');
    } else {
      setBreadcrumbs([]);
      fetchFiles(null, 'all');
    }
  };

  const toggleFolderExpand = (folderId: number) => {
    setExpandedFolders(prev => ({ ...prev, [folderId]: !prev[folderId] }));
  };

  // Fast XHR Upload with Progress %, Speed & ETA
  const uploadFileWithProgress = (file: File, targetFolderId: string | number | null, category = 'auto', tags = '') => {
    return new Promise<any>((resolve, reject) => {
      const formData = new FormData();
      formData.append('file', file);
      if (category && category !== 'auto') formData.append('category', category);
      if (targetFolderId !== null && targetFolderId !== '') formData.append('folder_id', String(targetFolderId));
      formData.append('sync_to_gdrive', syncGdrive ? 'true' : 'false');
      if (tags) formData.append('tags', tags);

      const xhr = new XMLHttpRequest();
      const startTime = Date.now();
      xhr.open('POST', `${API_BASE}/files/upload`);
      const token = getToken();
      if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);

      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable) {
          const pct = Math.round((ev.loaded / ev.total) * 100);
          setUploadProgress(pct);
          const elapsedSec = Math.max((Date.now() - startTime) / 1000, 0.1);
          const speedBytesPerSec = ev.loaded / elapsedSec;
          const speedMB = speedBytesPerSec / (1024 * 1024);
          setUploadSpeedText(speedMB >= 1 ? `${speedMB.toFixed(1)} MB/s` : `${(speedBytesPerSec / 1024).toFixed(0)} KB/s`);
          const remainingBytes = ev.total - ev.loaded;
          const etaSec = Math.ceil(remainingBytes / Math.max(speedBytesPerSec, 1));
          setUploadEtaText(etaSec > 60 ? `${Math.ceil(etaSec / 60)} دقيقة` : `${etaSec} ثانية`);
        }
      };

      xhr.onload = () => {
        try {
          const json = JSON.parse(xhr.responseText);
          if (xhr.status >= 200 && xhr.status < 300) resolve(json);
          else reject(new Error(json.detail || 'فشل رفع الملف'));
        } catch {
          reject(new Error('استجابة غير صالحة من الخادم'));
        }
      };
      xhr.onerror = () => reject(new Error('تعذر الاتصال بالخادم أثناء الرفع'));
      xhr.send(formData);
    });
  };

  // Direct Drag & Drop into a Specific Folder Card
  const handleDirectDropToFolder = async (file: File, folder: any) => {
    setUploading(true);
    setUploadProgress(0);
    setUploadSpeedText('');
    setUploadEtaText('');
    setUploadError(null);
    setUploadSuccess(null);
    setShowUploadModal(true);
    setUploadMode('file');
    setSelectedUploadFile(file);
    setUploadTargetFolderId(String(folder.id));

    try {
      await uploadFileWithProgress(file, folder.id, 'auto', '');
      setUploadProgress(100);
      setUploadSuccess(`تم رفع "${file.name}" داخل مجلد "${folder.name}" بنجاح!`);
      fetchFiles(currentFolderId, fileFilterCategory);
      fetchFolders();
      fetchAuditStats();
      setTimeout(() => {
        setShowUploadModal(false);
        setUploadSuccess(null);
        setSelectedUploadFile(null);
      }, 1200);
    } catch (err: any) {
      setUploadError(err.message || 'فشل الرفع');
    } finally {
      setUploading(false);
    }
  };

  // Upload or URL Import Submit Handler
  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploading(true);
    setUploadError(null);
    setUploadSuccess(null);
    setUploadProgress(0);
    setUploadSpeedText('');
    setUploadEtaText('');

    try {
      if (uploadMode === 'url') {
        if (!importUrl.trim()) return;
        const fd = new FormData();
        fd.append('url', importUrl.trim());
        const targetF = uploadTargetFolderId || (currentFolderId ? String(currentFolderId) : '');
        if (targetF) fd.append('folder_id', targetF);
        if (uploadTags) fd.append('tags', uploadTags);

        const res = await apiRequest<any>('/files/import-url', { method: 'POST', body: fd });
        setUploadProgress(100);
        setUploadSuccess(`تم استيراد وتصنيف "${res.file?.original_name}" من الرابط بنجاح!`);
        setImportUrl('');
      } else {
        if (!selectedUploadFile) return;
        const targetF = uploadTargetFolderId || (currentFolderId ? String(currentFolderId) : '');
        await uploadFileWithProgress(selectedUploadFile, targetF, uploadCategory, uploadTags);
        setUploadProgress(100);
        setUploadSuccess(`تم رفع وأرشفة الملف "${selectedUploadFile.name}" بنجاح!`);
        setSelectedUploadFile(null);
      }
      setUploadTags('');
      fetchFiles(currentFolderId, fileFilterCategory);
      fetchFolders();
      fetchAuditStats();
      setTimeout(() => {
        setShowUploadModal(false);
        setUploadSuccess(null);
      }, 1300);
    } catch (err: any) {
      setUploadError(err.message || 'حدث خطأ أثناء العملية');
    } finally {
      setUploading(false);
    }
  };

  // Create Share Link Handler
  const handleCreateShare = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shareModalTarget) return;
    setShareLoading(true);
    setShareResult(null);
    try {
      const res = await apiRequest<any>('/share', {
        method: 'POST',
        body: JSON.stringify({
          target_type: shareModalTarget.type,
          target_id: shareModalTarget.id,
          share_mode: shareMode,
          custom_password: shareMode === 'password' ? shareCustomPassword : null
        })
      });
      const fullUrl = `${window.location.origin}${res.share_path}`;
      setShareResult({ ...res, full_url: fullUrl });
    } catch (err: any) {
      alert(err.message || 'فشل إنشاء رابط المشاركة');
    } finally {
      setShareLoading(false);
    }
  };

  // Save Per-File Visibility Permissions
  const handleSaveFilePerms = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!filePermsTarget) return;
    try {
      const val = fileAllowedUsers.length > 0 ? fileAllowedUsers.join(',') : '*';
      await apiRequest(`/files/${filePermsTarget.id}/permissions?allowed_user_ids=${encodeURIComponent(val)}`, {
        method: 'PUT'
      });
      setFilePermsTarget(null);
      fetchFiles(currentFolderId, fileFilterCategory);
    } catch (err: any) {
      alert(err.message || 'فشل تحديث صلاحيات الملف');
    }
  };

  // Create Folder Handler
  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;

    try {
      await apiRequest<any>('/folders', {
        method: 'POST',
        body: JSON.stringify({
          name: newFolderName.trim(),
          department: newFolderDept,
          color: newFolderColor,
          parent_id: currentFolderId
        })
      });
      setNewFolderName('');
      setShowNewFolderModal(false);
      fetchFolders();
    } catch (err: any) {
      alert(err.message || 'فشل إنشاء المجلد');
    }
  };

  // Hero AI Search & Prompt Execution
  const handleHeroSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!heroPrompt.trim()) return;

    setHeroSearching(true);
    setHeroAiResponse(null);
    setHeroSearchResults([]);

    try {
      // First, search files
      const searchRes = await apiRequest<any>(`/search?q=${encodeURIComponent(heroPrompt.trim())}`);
      setHeroSearchResults(searchRes?.files || []);

      // If Think mode is ON, call Gemini RAG
      if (thinkMode) {
        const chatRes = await apiRequest<any>('/chat/query', {
          method: 'POST',
          body: JSON.stringify({ message: heroPrompt.trim() })
        });
        setHeroAiResponse(chatRes?.reply || 'تم فحص الأرشيف، لا توجد إجابة مباشرة.');
      }
    } catch (err: any) {
      setHeroAiResponse(`تعذر تنفيذ البحث الذكي: ${err.message}`);
    } finally {
      setHeroSearching(false);
    }
  };

  // Trigger Database Backup
  const handleTriggerDbBackup = async (projectName?: string) => {
    setDbBackupLoading(true);
    setDbBackupResult(null);
    try {
      const res = await apiRequest<any>('/backup/databases', {
        method: 'POST',
        body: JSON.stringify({
          project_name: projectName || null,
          sync_to_gdrive: true
        })
      });
      setDbBackupResult(res);
      fetchBackupJobs();
      fetchAuditStats();
    } catch (err: any) {
      alert(err.message || 'فشل النسخ الاحتياطي لقواعد البيانات');
    } finally {
      setDbBackupLoading(false);
    }
  };

  // RBAC User Creation & Update
  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setUserActionMsg(null);
    try {
      const folderStr = newUserFolders.length > 0 ? newUserFolders.join(',') : '*';
      const perms = [
        userCanUpload && 'upload',
        userCanDelete && 'delete',
        userCanRename && 'rename',
        userCanDownload && 'download',
        userCanAiSearch && 'ai_search'
      ].filter(Boolean).join(',');

      if (editingUser) {
        // Update user
        const payload: any = {
          full_name: newUserFullName,
          role: newUserRole,
          allowed_folder_ids: folderStr,
          permissions: perms
        };
        if (newUserPassword.trim()) payload.password = newUserPassword.trim();

        await apiRequest<any>(`/auth/users/${editingUser.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        });
        setUserActionMsg(`تم تحديث بيانات وصلاحيات المستخدم "${editingUser.username}" بنجاح!`);
      } else {
        // Create user
        await apiRequest<any>('/auth/users', {
          method: 'POST',
          body: JSON.stringify({
            username: newUsername.trim(),
            email: newUserEmail.trim(),
            password: newUserPassword.trim(),
            full_name: newUserFullName.trim(),
            role: newUserRole,
            allowed_folder_ids: folderStr,
            permissions: perms
          })
        });
        setUserActionMsg(`تم إنشاء المستخدم "${newUsername}" وتعيين صلاحياته بنجاح!`);
      }

      fetchUsers();
      setTimeout(() => {
        setShowUserModal(false);
        setUserActionMsg(null);
        setEditingUser(null);
      }, 1200);
    } catch (err: any) {
      setUserActionMsg(`خطأ: ${err.message}`);
    }
  };

  const openEditUser = (u: any) => {
    setEditingUser(u);
    setNewUsername(u.username);
    setNewUserEmail(u.email);
    setNewUserFullName(u.full_name || '');
    setNewUserPassword('');
    setNewUserRole(u.role);
    if (u.allowed_folder_ids === '*' || !u.allowed_folder_ids) {
      setNewUserFolders([]);
    } else {
      setNewUserFolders(u.allowed_folder_ids.split(',').map((x: string) => parseInt(x.trim())).filter((n: number) => !isNaN(n)));
    }
    const perms = (u.permissions || 'upload,download,rename').split(',');
    setUserCanUpload(perms.includes('upload'));
    setUserCanDelete(perms.includes('delete'));
    setUserCanRename(perms.includes('rename'));
    setUserCanDownload(perms.includes('download'));
    setUserCanAiSearch(perms.includes('ai_search'));
    setShowUserModal(true);
  };

  // File Rename Handler
  const handleRenameFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fileToRename || !newFileNameInput.trim()) return;
    try {
      await apiRequest(`/files/${fileToRename.id}/rename?new_name=${encodeURIComponent(newFileNameInput.trim())}`, {
        method: 'PUT'
      });
      setRenameModalOpen(false);
      setFileToRename(null);
      fetchFiles(currentFolderId, fileFilterCategory);
      fetchAuditStats();
    } catch (err: any) {
      alert(err.message || 'فشلت إعادة تسمية الملف');
    }
  };

  // File Delete Handler
  const handleDeleteFile = async () => {
    if (!fileToDelete) return;
    try {
      await apiRequest(`/files/${fileToDelete.id}`, {
        method: 'DELETE'
      });
      setDeleteModalOpen(false);
      setFileToDelete(null);
      fetchFiles(currentFolderId, fileFilterCategory);
      fetchAuditStats();
    } catch (err: any) {
      alert(err.message || 'فشل حذف الملف');
    }
  };

  const handleDeleteUser = async (userId: number, uname: string) => {
    if (!confirm(`هل أنت متأكد من حذف المستخدم "${uname}" نهائياً؟`)) return;
    try {
      await apiRequest<any>(`/auth/users/${userId}`, { method: 'DELETE' });
      fetchUsers();
    } catch (err: any) {
      alert(err.message || 'فشل حذف المستخدم');
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedCmd(id);
    setTimeout(() => setCopiedCmd(null), 2000);
  };

  // Helper for Category Icons & Colors
  const getCategoryMeta = (cat: string) => {
    switch (cat) {
      case 'database_dump':
        return { label: 'قاعدة بيانات', icon: Database, color: 'text-amber-700 bg-amber-50 border-amber-200' };
      case 'document':
        return { label: 'مستند', icon: FileText, color: 'text-blue-700 bg-blue-50 border-blue-200' };
      case 'media':
        return { label: 'وسائط وصور', icon: ImageIcon, color: 'text-purple-700 bg-purple-50 border-purple-200' };
      case 'antigravity_project':
        return { label: 'مشروع أنتيجرافتي', icon: Cpu, color: 'text-emerald-700 bg-emerald-50 border-emerald-200' };
      default:
        return { label: 'أرشيف عام', icon: FileArchive, color: 'text-slate-700 bg-slate-50 border-slate-200' };
    }
  };

  // Format bytes
  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  // Check if a user is active (last_active_at within 15 minutes)
  const isUserOnline = (lastActiveStr: string | null) => {
    if (!lastActiveStr) return false;
    const lastActive = new Date(lastActiveStr);
    const now = new Date();
    return (now.getTime() - lastActive.getTime()) < 15 * 60 * 1000;
  };

  // ==========================================
  // 1. LOGIN SCREEN (If not authenticated)
  // ==========================================
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 font-sans antialiased text-slate-800" dir="rtl">
        <div className="max-w-md w-full bg-white rounded-3xl shadow-xl border border-slate-200/80 p-8 space-y-8 relative overflow-hidden">
          <div className="absolute top-0 right-0 left-0 h-2 bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-700" />
          
          <div className="text-center space-y-3">
            <div className="inline-flex">
              <CropsaLogo variant="icon-only" />
            </div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Cropsa Data Center</h1>
            <p className="text-sm text-slate-500 font-medium">مركز بيانات كروبسا الذكي • الأرشفة وقواعد البيانات والمزامنة</p>
          </div>

          {authError && (
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl flex items-center gap-3 text-rose-700 text-sm font-medium">
              <AlertCircle className="w-5 h-5 flex-shrink-0" />
              <span>{authError}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-5">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-600">اسم المستخدم</label>
              <div className="relative">
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition-all font-medium"
                  placeholder="admin"
                />
                <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-600">كلمة المرور</label>
              <div className="relative">
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition-all font-medium"
                  placeholder="••••••••"
                />
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
              </div>
            </div>

            <button
              type="submit"
              disabled={authLoading}
              className="w-full py-3.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm rounded-xl shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {authLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
              <span>تسجيل الدخول إلى المركز</span>
            </button>
          </form>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400">
            <span>إصدار النظام v2.0.0</span>
            <span className="flex items-center gap-1 text-emerald-600 font-medium">
              <Shield className="w-3.5 h-3.5" /> تشفير كامل RBAC
            </span>
          </div>
        </div>
      </div>
    );
  }

  // ==========================================
  // 2. MAIN APPLICATION INTERFACE
  // ==========================================
  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex font-sans antialiased overflow-x-hidden selection:bg-emerald-500 selection:text-white" dir="rtl">
      
      {/* Global Drag & Drop Overlay */}
      {isDragOverWindow && (
        <div className="fixed inset-0 z-50 bg-emerald-950/80 backdrop-blur-sm flex flex-col items-center justify-center p-6 border-4 border-dashed border-emerald-400 text-white animate-fade-in">
          <Upload className="w-20 h-20 text-emerald-300 animate-bounce mb-4" />
          <h2 className="text-3xl font-bold mb-2">أفلت الملف هنا للرفع الفوري!</h2>
          <p className="text-emerald-100 text-sm">سيتم نقلك فوراً لنافذة التصنيف والأرشفة في Cropsa Data Center</p>
        </div>
      )}

      {/* ======================================= */}
      {/* SIDEBAR NAVIGATION (COLLAPSIBLE & LUXURY) */}
      {/* ======================================= */}
      <aside className={`${sidebarCollapsed ? 'w-20' : 'w-72'} bg-white border-l border-slate-200/80 flex flex-col flex-shrink-0 shadow-sm z-30 transition-all duration-300`}>
        
        {/* Brand Header + Collapse Toggle */}
        <div className="p-4 border-b border-slate-100 flex items-center justify-between gap-2">
          {sidebarCollapsed ? (
            <div className="mx-auto">
              <CropsaLogo variant="icon-only" />
            </div>
          ) : (
            <CropsaLogo variant="horizontal" showSubtitle={true} />
          )}
          <button
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            title={sidebarCollapsed ? 'توسيع القائمة' : 'طي القائمة الجانبية'}
            className="p-1.5 text-slate-400 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer flex-shrink-0"
          >
            {sidebarCollapsed ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>
        </div>

        {/* Main Navigation Links */}
        <div className="flex-1 overflow-y-auto p-3 space-y-4">
          
          {/* SECTION 1: LIBRARY & FOLDERS DROPDOWN */}
          <div className="space-y-1">
            {!sidebarCollapsed && (
              <p className="px-3 text-[10px] font-extrabold text-slate-400 uppercase tracking-wider mb-1">المساحة والمكتبة</p>
            )}

            <div className="space-y-1">
              <div
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                  activeTab === 'drive' && currentFolderId === null
                    ? 'bg-gradient-to-l from-emerald-50 to-emerald-100/60 text-emerald-900 shadow-2xs border border-emerald-200/60'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
                onClick={() => { setCurrentFolderId(null); setCurrentFolderName('كافة الملفات والأقسام'); setActiveTab('drive'); }}
              >
                <div className={`flex items-center gap-3 min-w-0 ${sidebarCollapsed ? 'mx-auto' : ''}`}>
                  <HardDrive className={`w-4 h-4 flex-shrink-0 ${activeTab === 'drive' && currentFolderId === null ? 'text-emerald-600' : 'text-slate-400'}`} />
                  {!sidebarCollapsed && <span className="truncate">المكتبة وكافة الملفات</span>}
                </div>
                {!sidebarCollapsed && (
                  <button
                    onClick={(e) => { e.stopPropagation(); setLibraryMenuOpen(!libraryMenuOpen); }}
                    title="إظهار / إخفاء المجلدات"
                    className="p-1 rounded-lg hover:bg-emerald-200/50 text-slate-400 hover:text-emerald-800"
                  >
                    {libraryMenuOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
                  </button>
                )}
              </div>

              {/* DROPDOWN MENU: FOLDERS DIRECTLY UNDER LIBRARY */}
              {!sidebarCollapsed && libraryMenuOpen && (
                <div className="pr-3 mr-3 border-r-2 border-emerald-100 space-y-1 pt-1">
                  <div className="flex items-center justify-between px-2 py-1 text-[10px] font-bold text-slate-400">
                    <span>المجلدات ({folders.filter((f: any) => !f.name.toLowerCase().includes('antigravity')).length})</span>
                    {(currentUser.role === 'admin' || userHasPerm('upload')) && (
                      <button
                        onClick={() => setShowNewFolderModal(true)}
                        title="إنشاء مجلد جديد"
                        className="p-0.5 hover:bg-emerald-50 rounded text-emerald-600 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {folders.filter((f: any) => !f.name.toLowerCase().includes('antigravity')).map((f: any) => {
                    const isExpanded = !!expandedFolders[f.id];
                    const isSelected = activeTab === 'drive' && currentFolderId === f.id;
                    const subList = allFlatFolders.filter(sf => sf.parent_id === f.id && !sf.name.toLowerCase().includes('antigravity'));

                    return (
                      <div key={f.id} className="space-y-0.5">
                        <div
                          className={`flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-all ${
                            isSelected ? 'bg-emerald-50 text-emerald-900' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                          }`}
                        >
                          <div className="flex items-center gap-2 flex-1 min-w-0" onClick={() => navigateToFolder(f)}>
                            <FolderIcon className={`w-3.5 h-3.5 flex-shrink-0 ${isSelected ? 'text-emerald-600' : 'text-slate-400'}`} />
                            <span className="truncate">{f.name}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            {f.files_count > 0 && (
                              <span className="text-[10px] text-slate-400 font-mono px-1 rounded bg-slate-100">{f.files_count}</span>
                            )}
                            {subList.length > 0 && (
                              <button
                                onClick={(e) => { e.stopPropagation(); toggleFolderExpand(f.id); }}
                                className="p-0.5 text-slate-400 hover:text-slate-700 rounded"
                              >
                                {isExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronLeft className="w-3 h-3" />}
                              </button>
                            )}
                          </div>
                        </div>

                        {isExpanded && subList.length > 0 && (
                          <div className="pr-3 mr-2.5 border-r border-slate-200 space-y-0.5">
                            {subList.map((sf: any) => {
                              const isSubSelected = activeTab === 'drive' && currentFolderId === sf.id;
                              return (
                                <div
                                  key={sf.id}
                                  onClick={() => navigateToFolder(sf)}
                                  className={`flex items-center justify-between px-2 py-1 rounded-lg text-[11px] font-medium cursor-pointer transition-all ${
                                    isSubSelected ? 'bg-emerald-100/70 text-emerald-900 font-semibold' : 'text-slate-500 hover:bg-slate-100'
                                  }`}
                                >
                                  <div className="flex items-center gap-1.5 truncate">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 flex-shrink-0" />
                                    <span className="truncate">{sf.name}</span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* SECTION 2: ADMIN & MANAGEMENT TOOLS - STRICTLY ADMIN ONLY */}
          {currentUser.role === 'admin' && (
            <div className="space-y-1 pt-3 border-t border-slate-100">
              {!sidebarCollapsed && (
                <p className="px-3 text-[10px] font-extrabold text-slate-400 uppercase tracking-wider mb-1">إدارة النظام والذكاء</p>
              )}

              <button
                onClick={() => setActiveTab('home')}
                title="البداية والذكاء الاصطناعي"
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                  activeTab === 'home' ? 'bg-emerald-50 text-emerald-800 shadow-2xs' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Sparkles className={`w-4 h-4 flex-shrink-0 ${sidebarCollapsed ? 'mx-auto' : ''} ${activeTab === 'home' ? 'text-emerald-600' : 'text-slate-400'}`} />
                {!sidebarCollapsed && <span>الذكاء الاصطناعي Gemini</span>}
              </button>

              <button
                onClick={() => setActiveTab('audit')}
                title="لوحة التحكم والإحصائيات"
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                  activeTab === 'audit' ? 'bg-emerald-50 text-emerald-800 shadow-2xs' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Activity className={`w-4 h-4 flex-shrink-0 ${sidebarCollapsed ? 'mx-auto' : ''} ${activeTab === 'audit' ? 'text-emerald-600' : 'text-slate-400'}`} />
                {!sidebarCollapsed && <span>لوحة التحكم والإحصائيات</span>}
              </button>

              <button
                onClick={() => setActiveTab('users')}
                title="إدارة المستخدمين والصلاحيات"
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                  activeTab === 'users' ? 'bg-emerald-50 text-emerald-800 shadow-2xs' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <div className={`flex items-center gap-3 ${sidebarCollapsed ? 'mx-auto' : ''}`}>
                  <Users className={`w-4 h-4 flex-shrink-0 ${activeTab === 'users' ? 'text-emerald-600' : 'text-slate-400'}`} />
                  {!sidebarCollapsed && <span>المستخدمون والصلاحيات</span>}
                </div>
                {!sidebarCollapsed && (
                  <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-bold">{usersList.length}</span>
                )}
              </button>

              <button
                onClick={() => setActiveTab('databases')}
                title="قواعد بيانات Antigravity"
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                  activeTab === 'databases' ? 'bg-emerald-50 text-emerald-800 shadow-2xs' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <div className={`flex items-center gap-3 ${sidebarCollapsed ? 'mx-auto' : ''}`}>
                  <Database className={`w-4 h-4 flex-shrink-0 ${activeTab === 'databases' ? 'text-emerald-600' : 'text-slate-400'}`} />
                  {!sidebarCollapsed && <span>قواعد البيانات والنسخ</span>}
                </div>
              </button>

              <button
                onClick={() => setActiveTab('sync')}
                title="المزامنة و API الربط"
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                  activeTab === 'sync' ? 'bg-emerald-50 text-emerald-800 shadow-2xs' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <div className={`flex items-center gap-3 ${sidebarCollapsed ? 'mx-auto' : ''}`}>
                  <RefreshCw className={`w-4 h-4 flex-shrink-0 ${activeTab === 'sync' ? 'text-emerald-600' : 'text-slate-400'}`} />
                  {!sidebarCollapsed && <span>المزامنة و API الربط</span>}
                </div>
              </button>
            </div>
          )}
        </div>

        {/* User Profile Footer */}
        <div className="p-3 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between">
          {!sidebarCollapsed && (
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="relative">
                <div className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold text-xs uppercase shadow-xs">
                  {currentUser.username[0]}
                </div>
                <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 border-2 border-white rounded-full" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900 truncate leading-tight">
                  {currentUser.full_name || currentUser.username}
                </p>
                <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-100/60 px-1.5 py-0.2 rounded inline-block mt-0.5">
                  {currentUser.role === 'admin' ? 'مسؤول النظام' : currentUser.role === 'uploader' ? 'مدخل أرشيف' : 'مشاهد'}
                </span>
              </div>
            </div>
          )}

          <button
            onClick={handleLogout}
            title="تسجيل الخروج"
            className={`p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer ${sidebarCollapsed ? 'mx-auto' : ''}`}
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* ======================================= */}
      {/* MAIN VIEWPORT AREA                      */}
      {/* ======================================= */}
      <main className="flex-1 flex flex-col min-w-0 overflow-y-auto bg-gradient-to-br from-slate-50 via-white to-emerald-50/20">

        {/* Top Header Bar */}
        <header className="h-16 bg-white/85 backdrop-blur-md sticky top-0 border-b border-slate-200/80 px-8 flex items-center justify-between flex-shrink-0 z-20">
          <div className="flex items-center gap-3">
            <h2 className="text-lg font-bold text-slate-900">
              {activeTab === 'home' && 'مركز المحادثة والبحث السريع'}
              {activeTab === 'drive' && currentFolderName}
              {activeTab === 'databases' && 'إدارة نسخ قواعد بيانات Antigravity'}
              {activeTab === 'sync' && 'بوابة المزامنة السحابية و API المشاريع'}
              {activeTab === 'users' && 'إدارة المستخدمين وصلاحيات الأقسام'}
              {activeTab === 'audit' && 'لوحة التحكم والإحصائيات الشاملة'}
            </h2>
            {activeTab === 'drive' && currentFolderId && (
              <span className="text-xs bg-slate-100 text-slate-600 font-medium px-2 py-0.5 rounded-full">
                {files.length} ملف
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            {(currentUser?.role === 'admin' || userHasPerm('upload')) && (
              <button
                onClick={() => setShowUploadModal(true)}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-xl shadow-xs hover:shadow-md transition-all flex items-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>رفع ملف جديد</span>
              </button>
            )}
            <button
              onClick={loadInitialData}
              title="تحديث البيانات"
              className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-all cursor-pointer border border-slate-200"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-emerald-600' : ''}`} />
            </button>
          </div>
        </header>

        {/* Viewport Content by Tab */}
        <div className="flex-1 p-8">

          {/* ============================================================== */}
          {/* TAB 1: MINIMALIST CHATGPT-STYLE HERO HOME (MATCHES REFERENCE)  */}
          {/* ============================================================== */}
          {activeTab === 'home' && (
            <div className="max-w-4xl mx-auto py-12 px-4 space-y-10">
              
              {/* Minimal Hero Header */}
              <div className="text-center space-y-3">
                <div className="inline-flex mb-2">
                  <CropsaLogo variant="icon-only" />
                </div>
                <h1 className="text-4xl font-normal text-slate-900 tracking-tight">
                  Where should we begin?
                </h1>
                <p className="text-sm text-slate-500 font-medium">
                  ما الذي تبحث عنه في مركز بيانات كروبسا اليوم؟
                </p>
              </div>

              {/* Floating Pill Prompt & Search Bar (Exact ChatGPT Style) */}
              <div className="relative max-w-3xl mx-auto">
                <form
                  onSubmit={handleHeroSubmit}
                  className="bg-white border border-slate-200/90 rounded-full shadow-md hover:shadow-lg focus-within:shadow-xl focus-within:border-emerald-500 transition-all p-2 flex items-center gap-2"
                >
                  {/* + Upload Action Button */}
                  <button
                    type="button"
                    onClick={() => setShowUploadModal(true)}
                    title="رفع ملف أو أرشيف سريع"
                    className="p-2 text-slate-500 hover:text-emerald-700 hover:bg-slate-100 rounded-full transition-colors cursor-pointer"
                  >
                    <Plus className="w-5 h-5" />
                  </button>

                  {/* Input Query */}
                  <input
                    type="text"
                    value={heroPrompt}
                    onChange={(e) => setHeroPrompt(e.target.value)}
                    placeholder="Ask Cropsa Data Center... (ابحث أو اسأل الذكاء الاصطناعي)"
                    className="flex-1 bg-transparent px-3 py-2 text-slate-800 text-sm focus:outline-none placeholder:text-slate-400 font-medium"
                  />

                  {/* Think / Deep Reasoning Toggle */}
                  <button
                    type="button"
                    onClick={() => setThinkMode(!thinkMode)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                      thinkMode
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : 'text-slate-400 hover:text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Brain className="w-3.5 h-3.5" />
                    <span>Think</span>
                  </button>

                  {/* Mic Audio Action */}
                  <button
                    type="button"
                    title="بحث صوتي (Voice search)"
                    className="p-2 text-slate-400 hover:text-slate-700 rounded-full transition-colors cursor-pointer"
                  >
                    <Mic className="w-4 h-4" />
                  </button>

                  {/* Submit Action (Green Pill) */}
                  <button
                    type="submit"
                    disabled={heroSearching || !heroPrompt.trim()}
                    className="p-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-full shadow-xs hover:shadow-md transition-all cursor-pointer disabled:opacity-40"
                  >
                    {heroSearching ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <ArrowUpRight className="w-4 h-4" />
                    )}
                  </button>
                </form>
              </div>

              {/* Prompt Suggestion Cards Below Search Bar */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 max-w-3xl mx-auto">
                <button
                  onClick={() => { setHeroPrompt('ما هي أحدث نسخ قواعد بيانات المشاريع المنشأة اليوم؟'); setThinkMode(true); }}
                  className="p-3.5 bg-white border border-slate-200/70 hover:border-emerald-300 rounded-2xl text-right space-y-1 hover:shadow-sm transition-all cursor-pointer group"
                >
                  <div className="flex items-center gap-2 text-emerald-700 font-semibold text-xs">
                    <Database className="w-3.5 h-3.5" />
                    <span>نسخ قواعد بيانات ERP</span>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed truncate">استعراض لقطات SQL و SQLite لمشاريع Antigravity</p>
                </button>

                <button
                  onClick={() => { setHeroPrompt('اعرض لي ملخص أحدث تقارير العمليات واللوجستيات في كروبسا'); setThinkMode(true); }}
                  className="p-3.5 bg-white border border-slate-200/70 hover:border-emerald-300 rounded-2xl text-right space-y-1 hover:shadow-sm transition-all cursor-pointer group"
                >
                  <div className="flex items-center gap-2 text-emerald-700 font-semibold text-xs">
                    <FileText className="w-3.5 h-3.5" />
                    <span>تقارير العمليات والعقود</span>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed truncate">فحص وثائق الشحن والمزارعين والموردين</p>
                </button>

                <button
                  onClick={() => { setActiveTab('sync'); }}
                  className="p-3.5 bg-white border border-slate-200/70 hover:border-emerald-300 rounded-2xl text-right space-y-1 hover:shadow-sm transition-all cursor-pointer group"
                >
                  <div className="flex items-center gap-2 text-emerald-700 font-semibold text-xs">
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>مزامنة المشاريع الخارجية</span>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed truncate">تحميل عميل المزامنة وبدء الحفظ التلقائي</p>
                </button>
              </div>

              {/* AI & Search Results Rendering Box */}
              {(heroAiResponse || heroSearchResults.length > 0) && (
                <div className="max-w-3xl mx-auto space-y-6 pt-4 animate-fade-in">
                  
                  {/* AI Response Card */}
                  {heroAiResponse && (
                    <div className="p-6 bg-white border border-emerald-200 rounded-3xl shadow-sm space-y-3">
                      <div className="flex items-center gap-2 text-emerald-800 font-bold text-xs uppercase tracking-wider">
                        <Sparkles className="w-4 h-4 text-emerald-600" />
                        <span>تحليل الذكاء الاصطناعي (Gemini RAG)</span>
                      </div>
                      <div className="text-sm text-slate-800 leading-relaxed whitespace-pre-line font-normal">
                        {heroAiResponse}
                      </div>
                    </div>
                  )}

                  {/* Matching Files Results */}
                  {heroSearchResults.length > 0 && (
                    <div className="space-y-3">
                      <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider px-1">
                        الملفات المطابقة في الأرشيف ({heroSearchResults.length})
                      </h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {heroSearchResults.map((f: any) => {
                          const meta = getCategoryMeta(f.file_category);
                          const IconComp = meta.icon;
                          return (
                            <div
                              key={f.id}
                              onClick={() => setSelectedFileForPreview(f)}
                              className="p-4 bg-white border border-slate-200 rounded-2xl hover:border-emerald-500 shadow-xs hover:shadow-md transition-all cursor-pointer flex items-center justify-between"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <div className={`p-2.5 rounded-xl border ${meta.color}`}>
                                  <IconComp className="w-4 h-4" />
                                </div>
                                <div className="min-w-0">
                                  <p className="text-xs font-bold text-slate-900 truncate">{f.original_name}</p>
                                  <p className="text-[10px] text-slate-400 mt-0.5">{formatBytes(f.file_size)}</p>
                                </div>
                              </div>
                              <ArrowUpRight className="w-4 h-4 text-slate-400" />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 2: DRIVE & FOLDERS EXPLORER                                */}
          {/* ============================================================== */}
          {activeTab === 'drive' && (
            <div className="space-y-5">
              
              {/* MediaFire-Style Cloud Action Bar & Breadcrumbs */}
              <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-2 text-sm text-slate-600 flex-wrap">
                  <button
                    onClick={() => navigateToFolder(null)}
                    className="font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Cloud className="w-4 h-4" />
                    <span>مساحة التخزين السحابية</span>
                  </button>
                  {breadcrumbs.map((bc, idx) => (
                    <React.Fragment key={bc.id}>
                      <ChevronLeft className="w-3.5 h-3.5 text-slate-400" />
                      <button
                        onClick={() => navigateToFolder(bc)}
                        className={`hover:underline cursor-pointer ${
                          idx === breadcrumbs.length - 1 ? 'font-bold text-slate-900' : 'text-slate-600'
                        }`}
                      >
                        {bc.name}
                      </button>
                    </React.Fragment>
                  ))}
                </div>

                {/* Quick Cloud Actions + View Mode */}
                <div className="flex items-center gap-2.5 flex-wrap">
                  {currentFolderId && (
                    <button
                      onClick={() => {
                        setShareResult(null);
                        setShareMode('upload_only');
                        setShareCustomPassword('');
                        setShareModalTarget({ type: 'folder', id: currentFolderId, name: currentFolderName });
                      }}
                      className="px-3.5 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200/80 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>مشاركة / رابط رفع خارجي</span>
                    </button>
                  )}

                  {(currentUser?.role === 'admin' || userHasPerm('upload')) && (
                    <button
                      onClick={() => {
                        setUploadTargetFolderId(currentFolderId ? String(currentFolderId) : '');
                        setShowUploadModal(true);
                      }}
                      className="px-4 py-2 bg-gradient-to-l from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white rounded-xl text-xs font-bold shadow-xs flex items-center gap-1.5 transition-all cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>رفع أو استيراد ملف</span>
                    </button>
                  )}

                  <div className="flex items-center bg-slate-100 p-1 rounded-xl">
                    <button
                      onClick={() => setViewMode('grid')}
                      title="عرض شبكي (MediaFire Grid)"
                      className={`p-1.5 rounded-lg cursor-pointer ${viewMode === 'grid' ? 'bg-white shadow-xs text-emerald-700' : 'text-slate-500'}`}
                    >
                      <Grid className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setViewMode('list')}
                      title="عرض قائمة (List View)"
                      className={`p-1.5 rounded-lg cursor-pointer ${viewMode === 'list' ? 'bg-white shadow-xs text-emerald-700' : 'text-slate-500'}`}
                    >
                      <ListIcon className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              {/* MediaFire-Style Inline Quick Drag & Drop Strip */}
              {(currentUser?.role === 'admin' || userHasPerm('upload')) && (
                <label
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (e.dataTransfer?.files?.[0]) {
                      if (currentFolderId) {
                        handleDirectDropToFolder(e.dataTransfer.files[0], { id: currentFolderId, name: currentFolderName });
                      } else {
                        setSelectedUploadFile(e.dataTransfer.files[0]);
                        setShowUploadModal(true);
                      }
                    }
                  }}
                  className="block bg-gradient-to-l from-emerald-50/80 via-white to-blue-50/50 border-2 border-dashed border-emerald-300/80 hover:border-emerald-500 rounded-2xl px-6 py-4 cursor-pointer transition-all group"
                >
                  <input
                    type="file"
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files?.[0]) {
                        if (currentFolderId) {
                          handleDirectDropToFolder(e.target.files[0], { id: currentFolderId, name: currentFolderName });
                        } else {
                          setSelectedUploadFile(e.target.files[0]);
                          setShowUploadModal(true);
                        }
                      }
                    }}
                  />
                  <div className="flex items-center justify-between gap-4 flex-wrap">
                    <div className="flex items-center gap-3.5">
                      <div className="p-2.5 bg-emerald-600 text-white rounded-xl shadow-xs group-hover:scale-105 transition-transform">
                        <Upload className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-xs font-extrabold text-slate-900">اسحب وأفلت الملفات هنا للرفع السريع (أو اسحبها فوق أي مجلد بالأسفل)</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">يتم الحفظ تلقائياً في مساحتك السحابية و Google Drive</p>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-emerald-700 bg-white border border-emerald-200 px-3 py-1.5 rounded-xl shadow-2xs">
                      + اختر ملفاً من جهازك
                    </span>
                  </div>
                </label>
              )}

              {/* ============================================================== */}
              {/* 1. FOLDERS SECTION - ALWAYS DISPLAYED AT THE TOP               */}
              {/* ============================================================== */}
              {(() => {
                const currentLevelFolders = currentFolderId === null
                  ? folders.filter((f: any) => !f.parent_id)
                  : folders.filter((f: any) => f.parent_id === currentFolderId);
                
                const allowedFolders = currentUser?.role === 'admin' || currentUser?.allowed_folder_ids === '*'
                  ? currentLevelFolders
                  : currentLevelFolders.filter((f: any) => (currentUser?.allowed_folder_ids || '').split(',').includes(String(f.id)));

                return (
                  <div className="space-y-3 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="p-1.5 bg-emerald-100/70 text-emerald-800 rounded-lg">
                          <FolderIcon className="w-4 h-4" />
                        </div>
                        <h3 className="text-sm font-bold text-slate-900">
                          {currentFolderId === null ? 'المجلدات والأقسام الرئيسية' : `المجلدات الفرعية في (${currentFolderName})`}
                        </h3>
                        <span className="text-[11px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                          {allowedFolders.length} مجلد
                        </span>
                      </div>

                      {(currentUser?.role === 'admin' || userHasPerm('upload')) && (
                        <button
                          onClick={() => setShowNewFolderModal(true)}
                          className="text-xs font-bold text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100/80 border border-emerald-200/80 px-3 py-1.5 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>إنشاء مجلد جديد</span>
                        </button>
                      )}
                    </div>

                    {allowedFolders.length === 0 ? (
                      <p className="text-xs text-slate-400 py-2">لا توجد مجلدات فرعية في هذا المسار حالياً.</p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 pt-1">
                        {allowedFolders.map((sub: any) => (
                          <div
                            key={sub.id}
                            onClick={() => navigateToFolder(sub)}
                            onDragOver={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setDragOverFolderId(sub.id);
                            }}
                            onDragLeave={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              if (dragOverFolderId === sub.id) setDragOverFolderId(null);
                            }}
                            onDrop={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setDragOverFolderId(null);
                              setIsDragOverWindow(false);
                              if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
                                handleDirectDropToFolder(e.dataTransfer.files[0], sub);
                              }
                            }}
                            className={`p-3.5 rounded-2xl transition-all cursor-pointer flex items-center justify-between group border ${
                              dragOverFolderId === sub.id
                                ? 'bg-emerald-50 border-emerald-500 ring-2 ring-emerald-400 scale-[1.02] shadow-md'
                                : 'bg-slate-50/70 hover:bg-white border-slate-200/80 hover:border-emerald-500 shadow-2xs hover:shadow-md'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="p-2.5 bg-emerald-50 text-emerald-700 rounded-xl border border-emerald-100 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                                <FolderIcon className="w-5 h-5" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-slate-900 truncate group-hover:text-emerald-700">{sub.name}</p>
                                <p className="text-[10px] text-slate-400">
                                  {dragOverFolderId === sub.id ? 'أفلت الملف هنا للرفع الفوري!' : `${sub.department || 'عام'} • ${sub.files_count || 0} ملف`}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-1">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setShareResult(null);
                                  setShareMode('public');
                                  setShareCustomPassword('');
                                  setShareModalTarget({ type: 'folder', id: sub.id, name: sub.name });
                                }}
                                title="مشاركة المجلد"
                                className="p-1.5 text-slate-400 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                              >
                                <Share2 className="w-3.5 h-3.5" />
                              </button>
                              <ChevronLeft className="w-4 h-4 text-slate-400 group-hover:text-emerald-600 group-hover:-translate-x-1 transition-all" />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Sub-classification Filter Pills (Documents, Media, Archives only - NO SQL) */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {[
                  { id: 'all', label: 'كافة الملفات', icon: Layers },
                  { id: 'document', label: 'المستندات والتقارير', icon: FileText },
                  { id: 'media', label: 'الصور والفيديوهات', icon: ImageIcon },
                  { id: 'other', label: 'الملفات المضغوطة والأرشيف', icon: FileArchive },
                ].map((cat) => {
                  const IconComp = cat.icon;
                  const isActive = fileFilterCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      onClick={() => {
                        setFileFilterCategory(cat.id);
                        fetchFiles(currentFolderId, cat.id);
                      }}
                      className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                        isActive
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <IconComp className="w-3.5 h-3.5" />
                      <span>{cat.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Files Display (Grid or List) */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                    الملفات المودعة ({files.length})
                  </h3>
                </div>

                {files.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-3xl p-12 text-center space-y-4">
                    <div className="inline-flex p-4 bg-emerald-50 text-emerald-600 rounded-2xl">
                      <HardDrive className="w-10 h-10" />
                    </div>
                    <div className="space-y-1">
                      <h4 className="text-base font-bold text-slate-800">لا توجد ملفات في هذا المجلد حالياً</h4>
                      <p className="text-xs text-slate-400">يمكنك سحب وإفلات الملفات هنا أو النقر على "رفع ملف جديد"</p>
                    </div>
                    {(currentUser?.role === 'admin' || userHasPerm('upload')) && (
                      <button
                        onClick={() => setShowUploadModal(true)}
                        className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-xl shadow-xs transition-all cursor-pointer"
                      >
                        رفع أول ملف إلى هذا المجلد
                      </button>
                    )}
                  </div>
                ) : viewMode === 'grid' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                    {files.map((file: any) => {
                      const meta = getCategoryMeta(file.file_category);
                      const IconComp = meta.icon;

                      return (
                        <div
                          key={file.id}
                          onClick={() => setSelectedFileForPreview(file)}
                          className="bg-white border border-slate-200/90 hover:border-emerald-500 rounded-2xl p-4 shadow-xs hover:shadow-md transition-all cursor-pointer flex flex-col justify-between space-y-3 group"
                        >
                          <div className="space-y-2">
                            <div className="flex items-start justify-between">
                              <div className={`p-2.5 rounded-xl border ${meta.color}`}>
                                <IconComp className="w-5 h-5" />
                              </div>
                              <div className="flex items-center gap-1">
                                {file.is_synced_gdrive && (
                                  <span title="مؤرشف سحابياً على Google Drive" className="text-emerald-600 p-1">
                                    <Cloud className="w-4 h-4" />
                                  </span>
                                )}
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setShareResult(null);
                                    setShareMode('public');
                                    setShareCustomPassword('');
                                    setShareModalTarget({ type: 'file', id: file.id, name: file.original_name });
                                  }}
                                  title="مشاركة الملف"
                                  className="p-1 text-slate-400 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                                >
                                  <Share2 className="w-3.5 h-3.5" />
                                </button>
                                {currentUser?.role === 'admin' && (
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setFilePermsTarget(file);
                                      const cur = (file.allowed_user_ids || '*').trim();
                                      setFileAllowedUsers(cur === '*' ? [] : cur.split(',').map((x: string) => parseInt(x.trim())).filter((n: number) => !isNaN(n)));
                                    }}
                                    title="تحديد من يشاهد الملف"
                                    className="p-1 text-slate-400 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                {(currentUser?.role === 'admin' || userHasPerm('rename')) && (
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setFileToRename(file);
                                      setNewFileNameInput(file.original_name);
                                      setRenameModalOpen(true);
                                    }}
                                    title="تعديل اسم الملف"
                                    className="p-1 text-slate-400 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                                  >
                                    <Edit2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                {(currentUser?.role === 'admin' || userHasPerm('delete')) && (
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setFileToDelete(file);
                                      setDeleteModalOpen(true);
                                    }}
                                    title="حذف الملف"
                                    className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>

                            <div>
                              <h4 className="text-xs font-bold text-slate-900 line-clamp-2 leading-snug group-hover:text-emerald-700">
                                {file.original_name}
                              </h4>
                              <p className="text-[10px] text-slate-400 font-mono mt-1">
                                {formatBytes(file.file_size)}
                              </p>
                            </div>
                          </div>

                          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-400">
                            <span>{new Date(file.created_at).toLocaleDateString('ar-EG')}</span>
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-slate-600 truncate max-w-[80px]">{file.uploader_name}</span>
                              <a
                                href={`${API_BASE}/files/${file.id}/download`}
                                onClick={(e) => e.stopPropagation()}
                                title="تحميل الملف"
                                className="p-1 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded"
                              >
                                <Download className="w-3.5 h-3.5" />
                              </a>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
                    <table className="w-full text-right text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold">
                        <tr>
                          <th className="p-3">اسم الملف</th>
                          <th className="p-3">التصنيف</th>
                          <th className="p-3">الحجم</th>
                          <th className="p-3">المُرسل</th>
                          <th className="p-3">تاريخ الأرشفة</th>
                          <th className="p-3 text-center">Google Drive</th>
                          <th className="p-3 text-center">الإجراءات</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {files.map((file: any) => {
                          const meta = getCategoryMeta(file.file_category);
                          return (
                            <tr
                              key={file.id}
                              onClick={() => setSelectedFileForPreview(file)}
                              className="hover:bg-slate-50 cursor-pointer transition-colors"
                            >
                              <td className="p-3 font-bold text-slate-900 truncate max-w-xs">{file.original_name}</td>
                              <td className="p-3">
                                <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${meta.color}`}>
                                  {meta.label}
                                </span>
                              </td>
                              <td className="p-3 font-mono text-slate-500">{formatBytes(file.file_size)}</td>
                              <td className="p-3 text-slate-600">{file.uploader_name}</td>
                              <td className="p-3 text-slate-400">{new Date(file.created_at).toLocaleDateString('ar-EG')}</td>
                              <td className="p-3 text-center">
                                {file.is_synced_gdrive ? (
                                  <span className="text-emerald-600 inline-flex items-center gap-1 font-semibold">
                                    <Cloud className="w-3.5 h-3.5" /> مفعّل
                                  </span>
                                ) : (
                                  <span className="text-slate-400">-</span>
                                )}
                              </td>
                              <td className="p-3 text-center" onClick={(e) => e.stopPropagation()}>
                                <div className="flex items-center justify-center gap-1.5">
                                  <a
                                    href={`${API_BASE}/files/${file.id}/download`}
                                    title="تحميل"
                                    className="p-1.5 text-slate-500 hover:text-emerald-600 hover:bg-slate-100 rounded-lg transition-colors"
                                  >
                                    <Download className="w-3.5 h-3.5" />
                                  </a>
                                  {(currentUser?.role === 'admin' || userHasPerm('rename')) && (
                                    <button
                                      onClick={() => {
                                        setFileToRename(file);
                                        setNewFileNameInput(file.original_name);
                                        setRenameModalOpen(true);
                                      }}
                                      title="تعديل الاسم"
                                      className="p-1.5 text-slate-500 hover:text-emerald-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                                    >
                                      <Edit2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                  {(currentUser?.role === 'admin' || userHasPerm('delete')) && (
                                    <button
                                      onClick={() => {
                                        setFileToDelete(file);
                                        setDeleteModalOpen(true);
                                      }}
                                      title="حذف الملف"
                                      className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 3: DEDICATED ANTIGRAVITY DATABASE BACKUPS                   */}
          {/* ============================================================== */}
          {activeTab === 'databases' && (
            <div className="space-y-8">
              
              {/* Header Card with Instant Trigger */}
              <div className="bg-gradient-to-l from-emerald-900 via-slate-900 to-slate-950 text-white rounded-3xl p-8 relative overflow-hidden shadow-lg flex flex-col md:flex-row items-center justify-between gap-6">
                <div className="space-y-2 max-w-xl">
                  <div className="inline-flex items-center gap-2 px-3 py-1 bg-emerald-500/20 text-emerald-300 rounded-full text-xs font-semibold border border-emerald-400/30">
                    <Database className="w-3.5 h-3.5" />
                    <span>محرك نسخ قواعد البيانات الذكي</span>
                  </div>
                  <h3 className="text-2xl font-bold">نسخ قواعد بيانات مشاريع Antigravity</h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    يقوم هذا المحرك بمسح كافة مشاريعك في D:\antigravity تلقائياً واستخراج ملفات SQLite و SQL Dumps (.db, .sqlite, .sql) وضغطها ورفعها مباشرة إلى سحابة Google Drive وقبو كروبسا.
                  </p>
                </div>

                <button
                  onClick={() => handleTriggerDbBackup()}
                  disabled={dbBackupLoading}
                  className="px-6 py-3.5 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold text-sm rounded-2xl shadow-md transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50 flex-shrink-0"
                >
                  {dbBackupLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
                  <span>أخذ نسخة لكافة قواعد البيانات الآن</span>
                </button>
              </div>

              {/* Result Banner if any */}
              {dbBackupResult && (
                <div className="p-5 bg-emerald-50 border border-emerald-200 rounded-2xl space-y-2 text-emerald-900 text-xs">
                  <p className="font-bold flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-emerald-600" />
                    <span>{dbBackupResult.message || 'تمت عملية النسخ بنجاح!'}</span>
                  </p>
                  {dbBackupResult.results && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 pt-2">
                      {dbBackupResult.results.map((r: any, idx: number) => (
                        <div key={idx} className="p-2.5 bg-white rounded-xl border border-emerald-200 font-mono text-[11px]">
                          <span className="font-bold text-slate-900">{r.project_name}:</span> {r.total_databases} ملفات ({formatBytes(r.compressed_size)})
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Classified Antigravity Folders & Files Explorer */}
              {agyFolders.length > 0 && (
                <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-xs space-y-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-sm font-bold text-slate-900">مجلدات وملفات Antigravity المصنفة</h4>
                      <p className="text-[11px] text-slate-400">قواعد البيانات، الفواتير، العملاء، الحضور، التقارير، وأرشيف المشاريع الكامل</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                    {agyFolders.map((af: any) => (
                      <button
                        key={af.id}
                        onClick={() => setSelectedAgyFolderId(af.id)}
                        className={`p-3.5 rounded-2xl border text-right transition-all cursor-pointer flex items-center justify-between ${
                          selectedAgyFolderId === af.id
                            ? 'bg-emerald-50 border-emerald-500 shadow-xs'
                            : 'bg-slate-50/70 border-slate-200 hover:bg-white hover:border-emerald-300'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <FolderIcon className={`w-5 h-5 flex-shrink-0 ${selectedAgyFolderId === af.id ? 'text-emerald-600' : 'text-slate-400'}`} />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900 truncate">{af.name}</p>
                            <p className="text-[10px] text-slate-400">{af.files_count} ملف</p>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>

                  {(() => {
                    const activeAgy = agyFolders.find((x: any) => x.id === selectedAgyFolderId) || agyFolders[0];
                    if (!activeAgy) return null;
                    return (
                      <div className="border border-slate-200 rounded-2xl overflow-hidden">
                        <div className="bg-slate-50 px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-800">{activeAgy.name} ({activeAgy.files.length} ملف)</span>
                        </div>
                        {activeAgy.files.length === 0 ? (
                          <div className="p-8 text-center text-xs text-slate-400">لا توجد ملفات في هذا التصنيف حالياً</div>
                        ) : (
                          <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
                            {activeAgy.files.map((f: any) => (
                              <div key={f.id} className="px-4 py-3 flex items-center justify-between hover:bg-slate-50 text-xs">
                                <div className="flex items-center gap-3 min-w-0">
                                  <FileText className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                                  <div className="min-w-0">
                                    <p className="font-bold text-slate-900 truncate max-w-md">{f.original_name}</p>
                                    <p className="text-[10px] text-slate-400 font-mono">{formatBytes(f.file_size)}</p>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2">
                                  <button
                                    onClick={() => setSelectedFileForPreview(f)}
                                    className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[11px] font-semibold cursor-pointer"
                                  >
                                    فتح
                                  </button>
                                  <a
                                    href={`${API_BASE}/files/${f.id}/download`}
                                    className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-semibold"
                                  >
                                    تحميل
                                  </a>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* Discovered Projects & Their DB Status */}
              <div className="space-y-4">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <span>المشاريع المكتشفة في D:\antigravity</span>
                  <span className="text-xs font-normal text-slate-400">({projects.length} مشاريع)</span>
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  {projects.map((proj: any) => (
                    <div key={proj.name} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4 flex flex-col justify-between">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <h4 className="font-bold text-slate-900 text-sm truncate">{proj.name}</h4>
                          <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-mono">
                            {proj.file_count} ملف
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 truncate">{proj.path}</p>
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                        <button
                          onClick={() => handleTriggerDbBackup(proj.name)}
                          disabled={dbBackupLoading}
                          className="px-3 py-1.5 bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 text-slate-700 text-xs font-semibold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer"
                        >
                          <Database className="w-3.5 h-3.5" />
                          <span>نسخ قواعد البيانات فقط</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Past Database Backup History */}
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-slate-900">سجل نسخ قواعد البيانات الأخيرة</h3>
                <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
                  <table className="w-full text-right text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold">
                      <tr>
                        <th className="p-3">اسم المشروع</th>
                        <th className="p-3">الحالة</th>
                        <th className="p-3">عدد القواعد المشمولة</th>
                        <th className="p-3">الحجم المضغوط</th>
                        <th className="p-3">تاريخ النسخ</th>
                        <th className="p-3 text-center">Google Drive</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {backupJobs.map((job: any) => (
                        <tr key={job.id} className="hover:bg-slate-50">
                          <td className="p-3 font-bold text-slate-900">{job.project_name}</td>
                          <td className="p-3">
                            <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 rounded text-[10px] font-bold">
                              {job.status}
                            </span>
                          </td>
                          <td className="p-3 font-mono">{job.total_files}</td>
                          <td className="p-3 font-mono text-slate-500">{formatBytes(job.compressed_size || 0)}</td>
                          <td className="p-3 text-slate-400">{new Date(job.created_at).toLocaleString('ar-EG')}</td>
                          <td className="p-3 text-center">
                            {job.is_synced_gdrive ? (
                              <span className="text-emerald-600 inline-flex items-center gap-1 font-semibold text-[11px]">
                                <Cloud className="w-3.5 h-3.5" /> متزامن
                              </span>
                            ) : (
                              <span className="text-slate-400">-</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 4: UNIVERSAL REMOTE SYNC & API INTEGRATION HUB            */}
          {/* ============================================================== */}
          {activeTab === 'sync' && (
            <div className="max-w-4xl mx-auto space-y-8">
              
              {/* Header Box & Simple Explanation */}
              <div className="bg-white border border-slate-200 rounded-3xl p-8 shadow-xs space-y-5">
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-emerald-50 text-emerald-700 rounded-2xl border border-emerald-100">
                    <Terminal className="w-8 h-8" />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-slate-900">ما هو الـ API وكيف تستخدمه ببساطة؟</h3>
                    <p className="text-xs text-slate-500 mt-1">طريقة ربط أي موقع أو تطبيق خارجي ليرسل نسخاً احتياطية تلقائياً لمركز بيانات كروبسا</p>
                  </div>
                </div>

                {/* 3 Step Visual Guide */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-2">
                    <div className="w-6 h-6 rounded-full bg-emerald-600 text-white font-bold text-xs flex items-center justify-center">1</div>
                    <h4 className="font-bold text-xs text-slate-800">حمّل سكريبت العميل</h4>
                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      حمّل ملف <code className="text-emerald-700 bg-emerald-50 px-1 py-0.5 rounded font-bold font-mono">cropsa_backup_client.py</code> وضعه داخل أي مجلد مشروع لديك.
                    </p>
                  </div>

                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-2">
                    <div className="w-6 h-6 rounded-full bg-emerald-600 text-white font-bold text-xs flex items-center justify-center">2</div>
                    <h4 className="font-bold text-xs text-slate-800">اختر إعداداتك بالأسفل</h4>
                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      حدد اسم المشروع، وهل تريد نسخ قواعد البيانات فقط أم المشروع كاملاً، وما إذا كان يعمل دورياً.
                    </p>
                  </div>

                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-2">
                    <div className="w-6 h-6 rounded-full bg-emerald-600 text-white font-bold text-xs flex items-center justify-center">3</div>
                    <h4 className="font-bold text-xs text-slate-800">شغّل الأمر المولد</h4>
                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      انسخ الأمر الجاهز وشغّله في سطر الأوامر، وسيتولى السكريبت ضغط وسحب البيانات وحفظها هنا دورياً!
                    </p>
                  </div>
                </div>

                <div className="pt-2 flex items-center gap-3">
                  <a
                    href={`${API_BASE}/sync/client-script`}
                    download="cropsa_backup_client.py"
                    className="px-5 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-xl shadow-xs hover:shadow-md transition-all flex items-center gap-2 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>تحميل سكريبت cropsa_backup_client.py بنقرة واحدة</span>
                  </a>
                </div>
              </div>

              {/* Interactive Command Generator */}
              <div className="bg-white border border-slate-200 rounded-3xl p-8 shadow-xs space-y-6">
                <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
                  <Cpu className="w-4 h-4 text-emerald-600" />
                  <span>مولّد أوامر الربط السريع (Interactive Command Builder)</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  {/* Target Project */}
                  <div className="space-y-1.5">
                    <label className="block font-semibold text-slate-700">المشروع المراد ربطه:</label>
                    <select
                      value={selectedApiProject}
                      onChange={(e) => setSelectedApiProject(e.target.value)}
                      className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 font-medium focus:ring-1 focus:ring-emerald-500"
                    >
                      <option value="ERP-system">Cropsa ERP System</option>
                      <option value="Operation">Cropsa Operation (العمليات)</option>
                      <option value="beytna">مشروع بيتنا Beytna</option>
                      <option value="WE4F">مشروع WE4F Monitoring</option>
                      <option value="marketing">Cropsa Marketing</option>
                      <option value="catalouge">Cropsa Catalogue</option>
                      <option value="my-custom-project">مشروع آخر مخصص...</option>
                    </select>
                  </div>

                  {/* Backup Scope */}
                  <div className="space-y-1.5">
                    <label className="block font-semibold text-slate-700">ما الذي يتم سحبه؟</label>
                    <select
                      value={apiBackupScope}
                      onChange={(e: any) => setApiBackupScope(e.target.value)}
                      className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 font-medium focus:ring-1 focus:ring-emerald-500"
                    >
                      <option value="db">قواعد البيانات فقط (.db, .sqlite, .sql)</option>
                      <option value="full">كافة ملفات وأكواد المشروع (كامل)</option>
                    </select>
                  </div>

                  {/* Mode: Daemon vs Once */}
                  <div className="space-y-1.5">
                    <label className="block font-semibold text-slate-700">طريقة التكرار:</label>
                    <select
                      value={apiRunMode}
                      onChange={(e: any) => setApiRunMode(e.target.value)}
                      className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 font-medium focus:ring-1 focus:ring-emerald-500"
                    >
                      <option value="daemon">تلقائي في الخلفية كل ساعتين (موصى به)</option>
                      <option value="once">نسخ فوري لمرة واحدة فقط</option>
                    </select>
                  </div>
                </div>

                {/* Generated Live Command Card */}
                {(() => {
                  const cmd = `python cropsa_backup_client.py --server ${SERVER_BASE} --token cropsa-datacenter-super-secure-key-2026 --project ${selectedApiProject}${apiBackupScope === 'db' ? ' --db-only' : ''}${apiRunMode === 'daemon' ? ` --interval ${apiInterval}` : ''}`;
                  return (
                    <div className="bg-slate-900 text-slate-100 rounded-2xl p-5 shadow-sm space-y-3 font-mono text-xs">
                      <div className="flex items-center justify-between text-slate-400 text-[11px] font-sans pb-2 border-b border-slate-800">
                        <span className="font-bold text-slate-200">الأمر الجاهز للتشغيل في مشروعك:</span>
                        <button
                          onClick={() => copyToClipboard(cmd, 'generatedCmd')}
                          className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg flex items-center gap-1.5 transition-all cursor-pointer font-sans font-semibold text-xs"
                        >
                          {copiedCmd === 'generatedCmd' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{copiedCmd === 'generatedCmd' ? 'تم نسخ الأمر!' : 'نسخ الأمر المولد'}</span>
                        </button>
                      </div>
                      <pre className="overflow-x-auto text-emerald-300 py-1 text-xs whitespace-pre-wrap leading-relaxed">
                        {cmd}
                      </pre>
                    </div>
                  );
                })()}
              </div>

              {/* Ready-to-use Command Snippets */}
              <div className="space-y-4">
                <h4 className="text-sm font-bold text-slate-900">طرق ربط أخرى (Curl & HTTP Webhook)</h4>

                {/* 3. HTTP Curl API Webhook */}
                <div className="bg-slate-900 text-slate-100 rounded-2xl p-5 shadow-sm space-y-2 font-mono text-xs">
                  <div className="flex items-center justify-between text-slate-400 text-[11px] font-sans pb-1 border-b border-slate-800">
                    <span>إرسال أرشيف عبر Curl / Webhook مباشرة من أي سيرفر خارجي:</span>
                    <button
                      onClick={() => copyToClipboard(`curl -X POST ${API_BASE}/sync/agent-backup -H "X-API-Key: cropsa-datacenter-super-secure-key-2026" -F "project_name=MyProject" -F "file=@backup.zip"`, 'cmd3')}
                      className="text-emerald-400 hover:text-emerald-300 flex items-center gap-1 cursor-pointer font-sans"
                    >
                      {copiedCmd === 'cmd3' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedCmd === 'cmd3' ? 'تم النسخ!' : 'نسخ'}</span>
                    </button>
                  </div>
                  <pre className="overflow-x-auto text-emerald-300 py-1">
                    {`curl -X POST ${API_BASE}/sync/agent-backup \\
  -H "X-API-Key: cropsa-datacenter-super-secure-key-2026" \\
  -F "project_name=MyProject" \\
  -F "file=@backup.zip"`}
                  </pre>
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 5: RBAC USER & PERMISSION MANAGEMENT                       */}
          {/* ============================================================== */}
          {activeTab === 'users' && currentUser.role === 'admin' && (
            <div className="space-y-6">
              
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">إدارة المستخدمين وصلاحيات المجلدات (RBAC)</h3>
                  <p className="text-xs text-slate-400">حدد لكل موظف المجلدات المسموح له برؤيتها ورفع الملفات إليها</p>
                </div>

                <button
                  onClick={() => {
                    setEditingUser(null);
                    setNewUsername('');
                    setNewUserEmail('');
                    setNewUserFullName('');
                    setNewUserPassword('');
                    setNewUserRole('uploader');
                    setNewUserFolders([]);
                    setShowUserModal(true);
                  }}
                  className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-xl shadow-xs transition-all flex items-center gap-2 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>إضافة مستخدم جديد</span>
                </button>
              </div>

              {/* Users Table */}
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
                <table className="w-full text-right text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold">
                    <tr>
                      <th className="p-3.5">المستخدم</th>
                      <th className="p-3.5">الدور</th>
                      <th className="p-3.5">حالة التواجد</th>
                      <th className="p-3.5">المجلدات المصرح بها</th>
                      <th className="p-3.5">آخر نشاط</th>
                      <th className="p-3.5 text-center">إجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {usersList.map((u: any) => {
                      const online = isUserOnline(u.last_active_at);
                      const isUnrestricted = !u.allowed_folder_ids || u.allowed_folder_ids === '*';

                      return (
                        <tr key={u.id} className="hover:bg-slate-50">
                          <td className="p-3.5 font-bold text-slate-900">
                            <div>{u.full_name || u.username}</div>
                            <div className="text-[10px] text-slate-400 font-normal">{u.email}</div>
                          </td>
                          <td className="p-3.5">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              u.role === 'admin' ? 'bg-purple-100 text-purple-800' : 'bg-emerald-100 text-emerald-800'
                            }`}>
                              {u.role === 'admin' ? 'مسؤول النظام' : 'مدخل بيانات / أرشيف'}
                            </span>
                          </td>
                          <td className="p-3.5">
                            {online ? (
                              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                                <span>نشط الآن</span>
                              </span>
                            ) : (
                              <span className="text-slate-400 text-[11px]">غير متصل</span>
                            )}
                          </td>
                          <td className="p-3.5">
                            {isUnrestricted ? (
                              <span className="text-emerald-700 font-semibold text-[11px]">كافة المجلدات (غير مقيد)</span>
                            ) : (
                              <div className="flex flex-wrap gap-1 max-w-xs">
                                {u.allowed_folder_ids.split(',').map((fid: string) => {
                                  const match = allFlatFolders.find(f => f.id === parseInt(fid.trim()));
                                  return (
                                    <span key={fid} className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-[10px] font-medium">
                                      {match ? match.name : `مجلد #${fid}`}
                                    </span>
                                  );
                                })}
                              </div>
                            )}
                          </td>
                          <td className="p-3.5 text-slate-400 text-[11px]">
                            {u.last_active_at ? new Date(u.last_active_at).toLocaleString('ar-EG') : 'لم يدخل بعد'}
                          </td>
                          <td className="p-3.5 text-center">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                onClick={() => openEditUser(u)}
                                className="p-1.5 text-slate-500 hover:text-emerald-700 hover:bg-slate-100 rounded-lg cursor-pointer"
                                title="تعديل الصلاحيات وكلمة المرور"
                              >
                                <Settings className="w-4 h-4" />
                              </button>
                              {u.id !== currentUser.id && (
                                <button
                                  onClick={() => handleDeleteUser(u.id, u.username)}
                                  className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                                  title="حذف الحساب"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 6: EXECUTIVE DASHBOARD & AUDIT LOG MONITOR                 */}
          {/* ============================================================== */}
          {activeTab === 'audit' && (
            <div className="space-y-8">
              
              {/* Executive Header */}
              <div className="flex items-center justify-between bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs">
                <div>
                  <h3 className="text-xl font-bold text-slate-900">لوحة التحكم والإحصائيات الشاملة</h3>
                  <p className="text-xs text-slate-500 mt-1">نظرة تنفيذية مباشرة على سعة التخزين، المزامنة، والنسخ الاحتياطية لمشاريع كروبسا</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="flex items-center gap-1.5 px-3 py-1 bg-emerald-50 text-emerald-800 rounded-full text-xs font-bold border border-emerald-200">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    <span>Gemini AI: متصل</span>
                  </span>
                  <span className="flex items-center gap-1.5 px-3 py-1 bg-emerald-50 text-emerald-800 rounded-full text-xs font-bold border border-emerald-200">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    <span>Google Drive: نشط</span>
                  </span>
                </div>
              </div>

              {/* KPI Stat Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-2">
                  <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
                    <span>إجمالي الملفات المؤرشفة</span>
                    <HardDrive className="w-4 h-4 text-emerald-600" />
                  </div>
                  <p className="text-3xl font-extrabold text-slate-900">{dashboardSummary?.metrics?.total_files ?? files.length}</p>
                  <p className="text-[10px] text-slate-400">مقسمة عبر كافة الأقسام والمجلدات</p>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-2">
                  <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
                    <span>حجم التخزين المستهلك</span>
                    <Layers className="w-4 h-4 text-blue-600" />
                  </div>
                  <p className="text-3xl font-extrabold text-slate-900">
                    {dashboardSummary?.metrics?.total_size_formatted || (auditStats?.total_bytes ? formatBytes(auditStats.total_bytes) : '18.4 MB')}
                  </p>
                  <p className="text-[10px] text-slate-400">مع الضغط التلقائي وإلغاء التكرار</p>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-2">
                  <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
                    <span>نسخ قواعد بيانات Antigravity</span>
                    <Database className="w-4 h-4 text-amber-600" />
                  </div>
                  <p className="text-3xl font-extrabold text-slate-900">{dashboardSummary?.metrics?.total_backups ?? backupJobs.length}</p>
                  <p className="text-[10px] text-slate-400">لقطات SQL و SQLite مؤمنة</p>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-2">
                  <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
                    <span>مزامنة Google Drive</span>
                    <Cloud className="w-4 h-4 text-purple-600" />
                  </div>
                  <p className="text-3xl font-extrabold text-slate-900">{dashboardSummary?.metrics?.gdrive_sync_percent ?? 100}%</p>
                  <p className="text-[10px] text-emerald-600 font-semibold">مؤرشف سحابياً بنجاح</p>
                </div>
              </div>

              {/* Department Storage Distribution */}
              <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-xs space-y-4">
                <h4 className="text-sm font-bold text-slate-900">توزيع المستودعات وحجم البيانات حسب الأقسام</h4>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  {[
                    { name: 'Cropsa Operations', dept: 'العمليات واللوجستيات', percent: 45, color: 'bg-emerald-500' },
                    { name: 'Cropsa ERP System', dept: 'إدارة الموارد وقواعد البيانات', percent: 30, color: 'bg-blue-500' },
                    { name: 'Cropsa Marketing', dept: 'التسويق ومواد الإعلام', percent: 15, color: 'bg-amber-500' },
                    { name: 'Agricultural Catalog', dept: 'كتالوج المحاصيل والموردين', percent: 10, color: 'bg-purple-500' },
                  ].map((dept, idx) => (
                    <div key={idx} className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-2">
                      <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                        <span className="truncate">{dept.name}</span>
                        <span>{dept.percent}%</span>
                      </div>
                      <p className="text-[10px] text-slate-400">{dept.dept}</p>
                      <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                        <div className={`h-full ${dept.color}`} style={{ width: `${dept.percent}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Live Audit Log Stream */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900">سجل الأنشطة الحية ومراقبة العمليات (Audit Trail)</h3>
                  
                  {/* Filter Action Dropdown */}
                  <div className="flex items-center gap-2">
                    <Filter className="w-3.5 h-3.5 text-slate-400" />
                    <select
                      value={auditFilterAction}
                      onChange={(e) => setAuditFilterAction(e.target.value)}
                      className="bg-white border border-slate-200 text-slate-700 text-xs rounded-xl px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-emerald-500 font-medium"
                    >
                      <option value="all">كافة العمليات</option>
                      <option value="login_success">تسجيل الدخول</option>
                      <option value="file_upload">رفع ملف</option>
                      <option value="database_backup_create">نسخ قواعد البيانات</option>
                      <option value="remote_sync_received">مزامنة خارجية عن بُعد</option>
                    </select>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
                  <table className="w-full text-right text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold">
                      <tr>
                        <th className="p-3">المستخدم</th>
                        <th className="p-3">الحدث</th>
                        <th className="p-3">العنصر المستهدف</th>
                        <th className="p-3">التفاصيل</th>
                        <th className="p-3">الوقت</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {auditLogs
                        .filter(l => auditFilterAction === 'all' || l.action === auditFilterAction)
                        .map((log: any) => (
                          <tr key={log.id} className="hover:bg-slate-50">
                            <td className="p-3 font-bold text-slate-900">{log.username || 'النظام'}</td>
                            <td className="p-3">
                              <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-[10px] font-mono">
                                {log.action}
                              </span>
                            </td>
                            <td className="p-3 text-slate-700">{log.target_name || log.target_type}</td>
                            <td className="p-3 text-slate-400 text-[11px] font-mono max-w-xs truncate">
                              {log.details_json || '-'}
                            </td>
                            <td className="p-3 text-slate-400">{new Date(log.timestamp).toLocaleString('ar-EG')}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

        </div>
      </main>

      {/* ============================================================== */}
      {/* MODAL: UPLOAD FILE WITH CATEGORY & FOLDER SELECTOR             */}
      {/* ============================================================== */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-lg w-full p-6 space-y-5 animate-scale-up">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-emerald-50 text-emerald-700 rounded-xl">
                  <Upload className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">رفع وأرشفة ملف جديد</h3>
                  <p className="text-[11px] text-slate-400">يتم استخراج النص والتضمين لـ Gemini RAG تلقائياً</p>
                </div>
              </div>
              <button
                onClick={() => { setShowUploadModal(false); setUploadError(null); setUploadSuccess(null); }}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-lg"
              >
                ✕
              </button>
            </div>

            {uploadSuccess && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                <span>{uploadSuccess}</span>
              </div>
            )}

            {uploadError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                <span>{uploadError}</span>
              </div>
            )}

            {/* Upload Mode Switcher: File vs URL */}
            <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                onClick={() => setUploadMode('file')}
                className={`py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                  uploadMode === 'file' ? 'bg-white text-emerald-700 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                رفع ملف من الجهاز
              </button>
              <button
                type="button"
                onClick={() => setUploadMode('url')}
                className={`py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                  uploadMode === 'url' ? 'bg-white text-emerald-700 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                استيراد وتصنيف من رابط (URL)
              </button>
            </div>

            <form onSubmit={handleUploadSubmit} className="space-y-4">
              {uploadMode === 'file' ? (
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">الملف المراد أرشفته (رفع سريع مع شريط التقدم)</label>
                  <input
                    type="file"
                    required={uploadMode === 'file'}
                    onChange={(e) => setSelectedUploadFile(e.target.files ? e.target.files[0] : null)}
                    className="w-full text-xs text-slate-500 file:ml-3 file:py-2.5 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-emerald-50 file:text-emerald-700 hover:file:bg-emerald-100 cursor-pointer border border-slate-200 rounded-xl p-2"
                  />
                </div>
              ) : (
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">رابط الملف أو الصورة أو المستند (URL)</label>
                  <input
                    type="url"
                    required={uploadMode === 'url'}
                    value={importUrl}
                    onChange={(e) => setImportUrl(e.target.value)}
                    placeholder="https://example.com/report.pdf أو رابط صورة"
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                  <p className="text-[10px] text-slate-400">سيتم سحب المحتوى تلقائياً وتصنيفه (صورة / مستند / فيديو / قاعدة بيانات) وحفظه داخل المجلد</p>
                </div>
              )}

              {/* Live Upload Progress Bar + Speed + ETA */}
              {uploading && (
                <div className="p-3.5 bg-emerald-50/70 border border-emerald-200 rounded-2xl space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-emerald-900">
                    <span>جاري الرفع والأرشفة... {uploadProgress}%</span>
                    <span className="text-[11px] font-mono text-emerald-700">
                      {uploadSpeedText ? `${uploadSpeedText}` : ''} {uploadEtaText ? `• المتبقي: ${uploadEtaText}` : ''}
                    </span>
                  </div>
                  <div className="w-full bg-emerald-100 h-2.5 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-600 transition-all duration-200 rounded-full"
                      style={{ width: `${Math.max(uploadProgress, 8)}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">المجلد / القسم المخصص للرفع</label>
                <select
                  value={uploadTargetFolderId}
                  onChange={(e) => setUploadTargetFolderId(e.target.value)}
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-500 font-medium"
                >
                  <option value="">(المجلد الرئيسي العام)</option>
                  {allFlatFolders.map((f: any) => (
                    <option key={f.id} value={f.id}>{f.name} ({f.department || 'عام'})</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">التصنيف التلقائي</label>
                <select
                  value={uploadCategory}
                  onChange={(e) => setUploadCategory(e.target.value)}
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-500 font-medium"
                >
                  <option value="auto">كشف تلقائي ذكي (مستحسن)</option>
                  <option value="document">مستند / تقرير (PDF, Word, Excel)</option>
                  <option value="media">صور وفيديوهات ووسائط</option>
                  <option value="other">ملف مضغوط أو أرشيف عام</option>
                </select>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="syncGdriveCheck"
                  checked={syncGdrive}
                  onChange={(e) => setSyncGdrive(e.target.checked)}
                  className="rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4"
                />
                <label htmlFor="syncGdriveCheck" className="text-xs text-slate-700 font-medium cursor-pointer">
                  مزامنة فورية إلى قبو Google Drive السحابي
                </label>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowUploadModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={uploading || (uploadMode === 'file' ? !selectedUploadFile : !importUrl.trim())}
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-xl shadow-xs transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {uploading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                  <span>{uploadMode === 'url' ? 'استيراد وحفظ الآن' : 'رفع وأرشفة الآن'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: CREATE NEW FOLDER                                       */}
      {/* ============================================================== */}
      {showNewFolderModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-md w-full p-6 space-y-4 animate-scale-up">
            <h3 className="font-bold text-slate-900 text-sm">إنشاء مجلد أو تصنيف جديد</h3>
            
            <form onSubmit={handleCreateFolder} className="space-y-4">
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">اسم المجلد</label>
                <input
                  type="text"
                  required
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder="مثال: عقود الموسم الزراعي 2026"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-500 font-medium"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">القسم التابع له</label>
                <select
                  value={newFolderDept}
                  onChange={(e) => setNewFolderDept(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-500 font-medium"
                >
                  <option value="Operations">Cropsa Operations (العمليات واللوجستيات)</option>
                  <option value="Marketing">Cropsa Marketing (التسويق والإعلام)</option>
                  <option value="Catalog">Cropsa Agricultural Catalog (كتالوج المحاصيل)</option>
                  <option value="ERP">Cropsa ERP System (إدارة الموارد)</option>
                  <option value="Antigravity">Antigravity AI Workspaces</option>
                  <option value="General">أرشيف عام</option>
                </select>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewFolderModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-xl cursor-pointer"
                >
                  إنشاء المجلد
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: USER & RBAC PERMISSION FORM                             */}
      {/* ============================================================== */}
      {showUserModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-lg w-full p-6 space-y-4 animate-scale-up max-h-[90vh] overflow-y-auto">
            <h3 className="font-bold text-slate-900 text-sm">
              {editingUser ? `تعديل صلاحيات المستخدم: ${editingUser.username}` : 'إضافة مستخدم جديد وتحديد مجلداته'}
            </h3>

            {userActionMsg && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs font-semibold">
                {userActionMsg}
              </div>
            )}

            <form onSubmit={handleSaveUser} className="space-y-4">
              {!editingUser && (
                <>
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-slate-700">اسم المستخدم</label>
                    <input
                      type="text"
                      required
                      value={newUsername}
                      onChange={(e) => setNewUsername(e.target.value)}
                      placeholder="e.g. ahmed_ops"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-500 font-medium"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-slate-700">البريد الإلكتروني</label>
                    <input
                      type="email"
                      required
                      value={newUserEmail}
                      onChange={(e) => setNewUserEmail(e.target.value)}
                      placeholder="ahmed@cropsa.local"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-500 font-medium"
                    />
                  </div>
                </>
              )}

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">الاسم الكامل</label>
                <input
                  type="text"
                  value={newUserFullName}
                  onChange={(e) => setNewUserFullName(e.target.value)}
                  placeholder="م. أحمد محمد"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-500 font-medium"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">
                  {editingUser ? 'تغيير كلمة المرور (اتركه فارغاً للإبقاء على الحالية)' : 'كلمة المرور'}
                </label>
                <input
                  type="password"
                  required={!editingUser}
                  value={newUserPassword}
                  onChange={(e) => setNewUserPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-500 font-medium"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">الدور الوظيفي</label>
                <select
                  value={newUserRole}
                  onChange={(e) => setNewUserRole(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-500 font-medium"
                >
                  <option value="uploader">مدخل بيانات / أرشيف (Uploader)</option>
                  <option value="viewer">مشاهد فقط (Viewer)</option>
                  <option value="admin">مسؤول كامل النظام (Admin)</option>
                </select>
              </div>

              {/* Folder Permissions Selector */}
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-slate-900">المجلدات المصرح بها لهذا المستخدم:</label>
                  <button
                    type="button"
                    onClick={() => setNewUserFolders([])}
                    className="text-[10px] text-emerald-600 hover:underline cursor-pointer"
                  >
                    السماح بالكل (*)
                  </button>
                </div>
                <p className="text-[11px] text-slate-400">إذا لم يتم تحديد أي مجلد، سيكون للمستخدم حق الوصول لكافة المجلدات</p>

                <div className="max-h-48 overflow-y-auto space-y-1.5 p-3 bg-slate-50 border border-slate-200 rounded-xl">
                  {allFlatFolders.map((f: any) => {
                    const isChecked = newUserFolders.includes(f.id);
                    return (
                      <label key={f.id} className="flex items-center gap-2.5 text-xs text-slate-700 hover:text-slate-900 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setNewUserFolders([...newUserFolders, f.id]);
                            } else {
                              setNewUserFolders(newUserFolders.filter(id => id !== f.id));
                            }
                          }}
                          className="rounded text-emerald-600 focus:ring-emerald-500 w-3.5 h-3.5"
                        />
                        <span>{f.name}</span>
                        <span className="text-[9px] text-slate-400">({f.department || 'عام'})</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Granular Feature Permissions */}
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <label className="block text-xs font-bold text-slate-900">صلاحيات العمليات والوظائف المتاحة للموظف:</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-3 bg-slate-50 border border-slate-200 rounded-xl">
                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={userCanUpload}
                      onChange={(e) => setUserCanUpload(e.target.checked)}
                      className="rounded text-emerald-600 focus:ring-emerald-500 w-3.5 h-3.5"
                    />
                    <span>رفع ملفات جديدة (Upload)</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={userCanRename}
                      onChange={(e) => setUserCanRename(e.target.checked)}
                      className="rounded text-emerald-600 focus:ring-emerald-500 w-3.5 h-3.5"
                    />
                    <span>تعديل وإعادة تسمية (Rename)</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={userCanDelete}
                      onChange={(e) => setUserCanDelete(e.target.checked)}
                      className="rounded text-rose-600 focus:ring-rose-500 w-3.5 h-3.5"
                    />
                    <span>حذف الملفات (Delete)</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={userCanDownload}
                      onChange={(e) => setUserCanDownload(e.target.checked)}
                      className="rounded text-emerald-600 focus:ring-emerald-500 w-3.5 h-3.5"
                    />
                    <span>تحميل الملفات (Download)</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer sm:col-span-2">
                    <input
                      type="checkbox"
                      checked={userCanAiSearch}
                      onChange={(e) => setUserCanAiSearch(e.target.checked)}
                      className="rounded text-emerald-600 focus:ring-emerald-500 w-3.5 h-3.5"
                    />
                    <span>استخدام بحث الذكاء الاصطناعي Gemini</span>
                  </label>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowUserModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-xl shadow-xs cursor-pointer"
                >
                  حفظ البيانات والصلاحيات
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: RENAME FILE                                             */}
      {/* ============================================================== */}
      {renameModalOpen && fileToRename && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-md w-full p-6 space-y-4 animate-scale-up">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-emerald-50 text-emerald-700 rounded-xl">
                <Edit2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">تعديل اسم الملف</h3>
                <p className="text-[11px] text-slate-400">سيتم حفظ الاسم الجديد محلياً وفي قبو Google Drive</p>
              </div>
            </div>

            <form onSubmit={handleRenameFile} className="space-y-4">
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">اسم الملف الجديد</label>
                <input
                  type="text"
                  required
                  value={newFileNameInput}
                  onChange={(e) => setNewFileNameInput(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-500 font-medium"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => { setRenameModalOpen(false); setFileToRename(null); }}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-xl shadow-xs cursor-pointer"
                >
                  حفظ الاسم الجديد
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: DELETE FILE CONFIRMATION                                */}
      {/* ============================================================== */}
      {deleteModalOpen && fileToDelete && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-sm w-full p-6 space-y-4 animate-scale-up text-center">
            <div className="w-12 h-12 bg-rose-50 text-rose-600 rounded-full flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="font-bold text-slate-900 text-sm">تأكيد حذف الملف</h3>
              <p className="text-xs text-slate-500 break-words">
                هل أنت متأكد من حذف الملف "{fileToDelete.original_name}" من الأرشيف؟
              </p>
            </div>
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => { setDeleteModalOpen(false); setFileToDelete(null); }}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleDeleteFile}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs rounded-xl shadow-xs cursor-pointer"
              >
                نعم، احذف الملف
              </button>
            </div>
          </div>
        </div>
      )}
      {selectedFileForPreview && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-4xl w-full p-6 space-y-5 animate-scale-up max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-3 min-w-0">
                <div className="p-2.5 bg-emerald-50 text-emerald-700 rounded-xl">
                  <FileText className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-slate-900 text-sm truncate max-w-md">{selectedFileForPreview.original_name}</h3>
                  <p className="text-[11px] text-slate-400 font-mono mt-0.5">{formatBytes(selectedFileForPreview.file_size)}</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedFileForPreview(null)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Direct In-App Media / PDF / Image Viewer */}
            {(() => {
              const mime = selectedFileForPreview.mime_type || '';
              const nameLower = (selectedFileForPreview.original_name || '').toLowerCase();
              const viewUrl = `${API_BASE}/files/${selectedFileForPreview.id}/view?token=${encodeURIComponent(getToken() || '')}`;
              const isImg = mime.startsWith('image/') || /\.(png|jpe?g|gif|webp|svg)$/.test(nameLower);
              const isVid = mime.startsWith('video/') || /\.(mp4|webm|mov)$/.test(nameLower);
              const isPdf = mime.includes('pdf') || nameLower.endsWith('.pdf');

              if (isImg) {
                return (
                  <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 flex justify-center">
                    <img src={viewUrl} alt={selectedFileForPreview.original_name} className="max-h-[420px] rounded-xl object-contain" />
                  </div>
                );
              }
              if (isVid) {
                return (
                  <div className="bg-slate-900 rounded-2xl overflow-hidden">
                    <video src={viewUrl} controls className="w-full max-h-[420px]" />
                  </div>
                );
              }
              if (isPdf) {
                return (
                  <div className="bg-slate-50 border border-slate-200 rounded-2xl overflow-hidden">
                    <iframe src={viewUrl} className="w-full h-[420px] border-0" />
                  </div>
                );
              }
              return null;
            })()}

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
              <div className="p-3 bg-slate-50 rounded-xl space-y-1">
                <span className="text-slate-400 block text-[10px]">التصنيف</span>
                <span className="font-semibold text-slate-800">{selectedFileForPreview.file_category}</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl space-y-1">
                <span className="text-slate-400 block text-[10px]">المُرسل</span>
                <span className="font-semibold text-slate-800">{selectedFileForPreview.uploader_name || 'مسؤول'}</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl space-y-1">
                <span className="text-slate-400 block text-[10px]">من يشاهده</span>
                <span className="font-semibold text-slate-800">
                  {(!selectedFileForPreview.allowed_user_ids || selectedFileForPreview.allowed_user_ids === '*') ? 'كافة أعضاء المجلد' : 'أشخاص محددون'}
                </span>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl space-y-1">
                <span className="text-slate-400 block text-[10px]">Google Drive</span>
                <span className="font-semibold text-slate-800">
                  {selectedFileForPreview.is_synced_gdrive ? 'متزامن بنجاح ✓' : 'محفوظ بالنظام'}
                </span>
              </div>
            </div>

            {/* Extracted Text Content */}
            {selectedFileForPreview.extracted_text && (
              <div className="space-y-2">
                <span className="text-xs font-bold text-slate-700 block">النص المستخرج والمفهرس بالذكاء الاصطناعي:</span>
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl text-xs text-slate-700 font-mono max-h-40 overflow-y-auto whitespace-pre-wrap leading-relaxed">
                  {selectedFileForPreview.extracted_text}
                </div>
              </div>
            )}

            {/* Download & Action Buttons */}
            <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setShareResult(null);
                    setShareMode('public');
                    setShareCustomPassword('');
                    setShareModalTarget({ type: 'file', id: selectedFileForPreview.id, name: selectedFileForPreview.original_name });
                  }}
                  className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>مشاركة رابط</span>
                </button>
                <a
                  href={`${API_BASE}/files/${selectedFileForPreview.id}/view?token=${encodeURIComponent(getToken() || '')}`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>فتح في تبويب مستقل</span>
                </a>
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={`${API_BASE}/files/${selectedFileForPreview.id}/download`}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>تحميل الملف</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: SHARE FOLDER / FILE (PUBLIC / AUTH / AUTO-PASSWORD)     */}
      {/* ============================================================== */}
      {shareModalTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-md w-full p-6 space-y-5 animate-scale-up">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-emerald-50 text-emerald-700 rounded-xl">
                  <Share2 className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-slate-900 text-sm">مشاركة {shareModalTarget.type === 'folder' ? 'المجلد' : 'الملف'}</h3>
                  <p className="text-[11px] text-slate-400 truncate max-w-[240px]">{shareModalTarget.name}</p>
                </div>
              </div>
              <button onClick={() => setShareModalTarget(null)} className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer">✕</button>
            </div>

            {!shareResult ? (
              <form onSubmit={handleCreateShare} className="space-y-4">
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-slate-800">اختر نوع الحماية للرابط:</label>
                  <div className="space-y-2">
                    {[
                      ...(shareModalTarget.type === 'folder' ? [{ id: 'upload_only', title: 'رابط رفع خارجي فقط (Upload-Only / File Drop)', desc: 'الشخص يفتح الرابط ليرفع ملفات داخل هذا المجلد فقط دون رؤية أي ملفات أو تفاصيل المنصة' }] : []),
                      { id: 'public', title: 'عام بدون تقييد (Public)', desc: 'أي شخص يفتح الرابط يمكنه المشاهدة والتحميل فوراً' },
                      { id: 'auth', title: 'يتطلب تسجيل الدخول (Members Only)', desc: 'يفتح فقط لمن لديه حساب موظف ومسجل الدخول' },
                      { id: 'password', title: 'محمي بكلمة مرور (Password)', desc: 'يتم إنشاء كلمة مرور تلقائياً (أو كتابة كلمة مرور خاصة)' },
                    ].map((opt) => (
                      <label
                        key={opt.id}
                        className={`flex items-start gap-3 p-3 rounded-2xl border cursor-pointer transition-all ${
                          shareMode === opt.id ? 'bg-emerald-50/70 border-emerald-500' : 'bg-slate-50 border-slate-200 hover:bg-white'
                        }`}
                      >
                        <input
                          type="radio"
                          name="shareMode"
                          checked={shareMode === opt.id}
                          onChange={() => setShareMode(opt.id as any)}
                          className="mt-1 text-emerald-600 focus:ring-emerald-500"
                        />
                        <div>
                          <p className="text-xs font-bold text-slate-900">{opt.title}</p>
                          <p className="text-[10px] text-slate-500">{opt.desc}</p>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>

                {shareMode === 'password' && (
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-slate-700">كلمة المرور (اتركها فارغة للإنشاء التلقائي)</label>
                    <input
                      type="text"
                      value={shareCustomPassword}
                      onChange={(e) => setShareCustomPassword(e.target.value)}
                      placeholder="سيتم توليد كلمة مرور قوية تلقائياً..."
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                    />
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <button type="button" onClick={() => setShareModalTarget(null)} className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer">
                    إلغاء
                  </button>
                  <button type="submit" disabled={shareLoading} className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer">
                    {shareLoading ? 'جاري الإنشاء...' : 'إنشاء رابط المشاركة'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-4">
                <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl space-y-2 text-xs">
                  <p className="font-bold text-emerald-900 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>تم إنشاء رابط المشاركة بنجاح!</span>
                  </p>
                  <div className="p-2.5 bg-white border border-emerald-200 rounded-xl font-mono text-[11px] text-slate-800 break-all">
                    {shareResult.full_url}
                  </div>
                  {shareResult.generated_password && (
                    <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 flex items-center justify-between">
                      <span className="font-semibold">كلمة المرور:</span>
                      <span className="font-mono font-bold text-sm">{shareResult.generated_password}</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const txt = shareResult.generated_password
                        ? `الرابط: ${shareResult.full_url}\nكلمة المرور: ${shareResult.generated_password}`
                        : shareResult.full_url;
                      copyToClipboard(txt, 'shareCopy');
                    }}
                    className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedCmd === 'shareCopy' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedCmd === 'shareCopy' ? 'تم النسخ!' : 'نسخ الرابط للمشاركة'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: PER-FILE VISIBILITY (WHO CAN SEE THIS FILE)             */}
      {/* ============================================================== */}
      {filePermsTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-md w-full p-6 space-y-4 animate-scale-up">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-blue-50 text-blue-700 rounded-xl">
                  <Eye className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-slate-900 text-sm">تحديد من يشاهد الملف</h3>
                  <p className="text-[11px] text-slate-400 truncate max-w-[240px]">{filePermsTarget.original_name}</p>
                </div>
              </div>
              <button onClick={() => setFilePermsTarget(null)} className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer">✕</button>
            </div>

            <form onSubmit={handleSaveFilePerms} className="space-y-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700">اختر الموظفين المسموح لهم برؤية هذا الملف:</span>
                <button
                  type="button"
                  onClick={() => setFileAllowedUsers([])}
                  className="text-emerald-600 font-bold hover:underline cursor-pointer"
                >
                  السماح للكل (*)
                </button>
              </div>
              <p className="text-[11px] text-slate-400">إذا لم تحدد أحداً، سيظهر الملف لجميع الموظفين المصرح لهم بدخول المجلد.</p>

              <div className="max-h-48 overflow-y-auto space-y-1.5 p-3 bg-slate-50 border border-slate-200 rounded-xl">
                {usersList.filter((u: any) => u.role !== 'admin').map((u: any) => (
                  <label key={u.id} className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={fileAllowedUsers.includes(u.id)}
                      onChange={(e) => {
                        if (e.target.checked) setFileAllowedUsers([...fileAllowedUsers, u.id]);
                        else setFileAllowedUsers(fileAllowedUsers.filter(id => id !== u.id));
                      }}
                      className="rounded text-emerald-600 focus:ring-emerald-500 w-3.5 h-3.5"
                    />
                    <span className="font-semibold">{u.full_name || u.username}</span>
                    <span className="text-[10px] text-slate-400">({u.username})</span>
                  </label>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button type="button" onClick={() => setFilePermsTarget(null)} className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer">
                  إلغاء
                </button>
                <button type="submit" className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl cursor-pointer">
                  حفظ الصلاحيات
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
