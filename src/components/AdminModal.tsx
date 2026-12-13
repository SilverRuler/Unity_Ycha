import React, { useEffect, useState } from 'react';
import { Lock, LogOut, Megaphone, Plus, ShieldCheck, Sparkles, Trash2, X } from 'lucide-react';
import type { YchaNotice } from '@/types';

interface AdminModalProps {
  open: boolean;
  onClose: () => void;
  isAdmin: boolean;
  members: string[];
  notices: YchaNotice[];
  onAuthChange: (loggedIn: boolean) => void;
  onRefreshState: () => Promise<void>;
  onToast: (msg: string, kind?: 'ok' | 'err') => void;
}

export function getStoredAdminCreds(): { adminId: string; adminPw: string } {
  if (typeof window === 'undefined') return { adminId: '', adminPw: '' };
  const adminId = sessionStorage.getItem('aial_admin_id') || localStorage.getItem('aial_admin_id') || '';
  const adminPw = sessionStorage.getItem('aial_admin_pw') || localStorage.getItem('aial_admin_pw') || '';
  return { adminId, adminPw };
}

export const AdminModal: React.FC<AdminModalProps> = ({
  open,
  onClose,
  isAdmin,
  members,
  notices,
  onAuthChange,
  onRefreshState,
  onToast,
}) => {
  const [adminId, setAdminId] = useState('');
  const [adminPw, setAdminPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  // Notice form
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeBody, setNoticeBody] = useState('');
  const [noticePinned, setNoticePinned] = useState(true);

  // Grant points form
  const [targetMember, setTargetMember] = useState(members[0] || '옥형');
  const [pointsDelta, setPointsDelta] = useState('100');

  useEffect(() => {
    if (open) {
      setAdminId('');
      setAdminPw('');
      setErr('');
    }
  }, [open]);

  if (!open) return null;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = adminId.trim();
    const pw = adminPw.trim();
    if (!id || !pw) return;
    setBusy(true);
    setErr('');
    try {
      const resp = await fetch('/api/admin/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-id': id,
          'x-admin-pw': pw,
        },
        body: JSON.stringify({ adminId: id, adminPw: pw }),
      });
      const json = await resp.json().catch(() => ({}));
      if (resp.ok && json.success) {
        sessionStorage.setItem('aial_is_admin', 'true');
        sessionStorage.setItem('aial_admin_id', id);
        sessionStorage.setItem('aial_admin_pw', pw);
        localStorage.setItem('aial_is_admin', 'true');
        localStorage.setItem('aial_admin_id', id);
        localStorage.setItem('aial_admin_pw', pw);
        onAuthChange(true);
        onToast('관리자 모드가 활성화되었습니다.');
      } else {
        setErr(json.message || '관리자 아이디 또는 비밀번호가 올바르지 않습니다.');
      }
    } catch {
      setErr('서버 인증 요청 중 오류가 발생했습니다.');
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = () => {
    ['aial_is_admin', 'aial_admin_id', 'aial_admin_pw'].forEach((k) => {
      sessionStorage.removeItem(k);
      localStorage.removeItem(k);
    });
    onAuthChange(false);
    onToast('관리자 로그아웃 되었습니다.');
  };

  const callAdmin = async (payload: Record<string, unknown>) => {
    const creds = getStoredAdminCreds();
    setBusy(true);
    try {
      const resp = await fetch('/api/ycha/admin', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-id': creds.adminId,
          'x-admin-pw': creds.adminPw,
        },
        body: JSON.stringify({ ...payload, ...creds }),
      });
      const json = await resp.json().catch(() => ({}));
      if (!resp.ok || !json.success) {
        onToast(json.message || '관리자 작업 실패', 'err');
        return false;
      }
      if (json.message) onToast(json.message, 'ok');
      await onRefreshState();
      return true;
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className={`w-full ${isAdmin ? 'max-w-xl' : 'max-w-sm'} max-h-[88vh] overflow-y-auto rounded-3xl border border-amber-400/35 bg-[#0b1020] p-5 shadow-2xl`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300">
              {isAdmin ? <ShieldCheck className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
            </div>
            <div>
              <h2 className="text-base font-black text-white">
                {isAdmin ? 'Y챠 관리자 콘솔' : '관리자 로그인'}
              </h2>
              <p className="text-[11px] text-slate-400">
                {isAdmin ? '공지사항 관리 및 멤버 Y포인트를 조정할 수 있습니다.' : '기존 AIAL 관리자 계정으로 로그인하세요.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/10 bg-slate-900 p-1.5 text-slate-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!isAdmin ? (
          <form onSubmit={handleLogin} className="mt-4 space-y-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-300">아이디</label>
              <input
                type="text"
                value={adminId}
                onChange={(e) => setAdminId(e.target.value)}
                placeholder="관리자 아이디"
                autoFocus
                className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-amber-400"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-300">비밀번호</label>
              <input
                type="password"
                value={adminPw}
                onChange={(e) => setAdminPw(e.target.value)}
                placeholder="비밀번호"
                className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-amber-400"
              />
            </div>
            {err && <p className="text-xs font-bold text-rose-400">{err}</p>}
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 py-2.5 text-xs font-black text-slate-950 hover:brightness-110 disabled:opacity-50"
            >
              {busy ? '인증 중...' : '로그인'}
            </button>
          </form>
        ) : (
          <div className="mt-4 space-y-5 text-xs">
            {/* Notice Manager */}
            <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-black text-cyan-300">
                <Megaphone className="h-4 w-4" /> Y챠 공지사항 등록/관리
              </div>
              <input
                value={noticeTitle}
                onChange={(e) => setNoticeTitle(e.target.value)}
                placeholder="공지 제목 (예: Y챠 신규 카드 시즌 오픈!)"
                className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
              />
              <textarea
                rows={3}
                value={noticeBody}
                onChange={(e) => setNoticeBody(e.target.value)}
                placeholder="공지 내용을 입력하세요..."
                className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
              />
              <div className="flex items-center justify-between">
                <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={noticePinned}
                    onChange={(e) => setNoticePinned(e.target.checked)}
                    className="rounded accent-cyan-400"
                  />
                  상단 고정 공지
                </label>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    const ok = await callAdmin({
                      action: 'add_notice',
                      title: noticeTitle,
                      body: noticeBody,
                      pinned: noticePinned,
                    });
                    if (ok) {
                      setNoticeTitle('');
                      setNoticeBody('');
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded-xl bg-cyan-500 px-3.5 py-2 font-black text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" /> 공지 등록
                </button>
              </div>

              {notices.length > 0 && (
                <div className="mt-2 space-y-1.5 border-t border-white/10 pt-2">
                  {notices.map((n) => (
                    <div key={n.id} className="flex items-center justify-between gap-2 rounded-xl bg-black/35 px-3 py-2">
                      <span className="truncate font-bold text-slate-200">
                        {n.pinned ? '📌 ' : ''}
                        {n.title}
                      </span>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void callAdmin({ action: 'delete_notice', id: n.id })}
                        className="shrink-0 rounded-lg bg-rose-500/20 p-1 text-rose-300 hover:bg-rose-500/40"
                        title="공지 삭제"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Grant Y Points */}
            <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-black text-amber-300">
                <Sparkles className="h-4 w-4" /> 멤버 Y포인트 지급 / 차감
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={targetMember}
                  onChange={(e) => setTargetMember(e.target.value)}
                  className="rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-xs font-bold text-white"
                >
                  {members.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  value={pointsDelta}
                  onChange={(e) => setPointsDelta(e.target.value)}
                  className="w-28 rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-xs font-bold text-white"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void callAdmin({
                      action: 'grant_points',
                      targetMember,
                      delta: Number(pointsDelta) || 0,
                    })
                  }
                  className="rounded-xl bg-amber-400 px-3.5 py-2 font-black text-slate-950 hover:bg-amber-300 disabled:opacity-50"
                >
                  포인트 적용
                </button>
              </div>
            </div>

            <div className="flex justify-between items-center border-t border-white/10 pt-3">
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 font-bold text-rose-300 hover:bg-rose-500/25"
              >
                <LogOut className="h-3.5 w-3.5" /> 관리자 로그아웃
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-slate-800 px-4 py-1.5 font-bold text-slate-200 hover:bg-slate-700"
              >
                닫기
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
