import {
  Award,
  Check,
  Copy,
  History,
  IdCard,
  Trophy,
  UserCheck,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  fetchLeaderboard,
  fetchRecentMatches,
  renamePlayerWithIdCard,
} from '../firebase';
import { MAPS, getRankInfo } from '../game/config';
import type { MapId, MatchRecord, PlayerProfile } from '../game/types';

interface StatsModalProps {
  profile: PlayerProfile;
  initialTab: 'profile' | 'leaderboard' | 'history';
  onProfileUpdate: (next: PlayerProfile) => void;
  onClose: () => void;
}

export function StatsModal({
  profile,
  initialTab,
  onProfileUpdate,
  onClose,
}: StatsModalProps) {
  const [tab, setTab] = useState<'profile' | 'leaderboard' | 'history'>(initialTab);
  const [leaders, setLeaders] = useState<PlayerProfile[]>([]);
  const [matches, setMatches] = useState<MatchRecord[]>([]);
  const [loading, setLoading] = useState(false);

  // Copy Player ID feedback
  const [copiedId, setCopiedId] = useState(false);

  // Rename with one-time ID Card state
  const [newName, setNewName] = useState('');
  const [renaming, setRenaming] = useState(false);
  const [renameMsg, setRenameMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (tab === 'profile') return;
    let active = true;
    if (profile.isGuest) {
      setLeaders([profile]);
      setMatches([]);
      return;
    }
    setLoading(true);
    const load = async () => {
      try {
        if (tab === 'leaderboard') {
          const data = await fetchLeaderboard();
          if (active) setLeaders(data.length > 0 ? data : [profile]);
        } else {
          const data = await fetchRecentMatches(profile.uid);
          if (active) setMatches(data);
        }
      } catch (err) {
        console.error(err);
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [tab, profile]);

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(profile.playerId);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setRenaming(true);
    setRenameMsg(null);
    try {
      const updated = await renamePlayerWithIdCard(profile, newName);
      onProfileUpdate(updated);
      setNewName('');
      setRenameMsg({
        type: 'ok',
        text: `تم تغيير اسمك إلى "${updated.callsign}" باستخدام بطاقة تغيير الاسم (ID Card).`,
      });
    } catch (err) {
      setRenameMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'تعذر تغيير الاسم.',
      });
    } finally {
      setRenaming(false);
    }
  };

  const rank = getRankInfo(profile.xp);

  const getMapLabel = (mapId?: string) => {
    if (!mapId) return 'إرانغل';
    if (mapId in MAPS) return MAPS[mapId as MapId].arabicName;
    return mapId;
  };

  return (
    <div
      data-ui-interactive="true"
      className="fixed inset-0 z-50 bg-black/78 flex items-center justify-center p-3"
    >
      <div className="tac-clip w-full max-w-2xl max-h-[92vh] flex flex-col bg-[#11171e] border border-[#f5a623]/70 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-2.5 bg-[#0c1015] border-b border-[#2c3742] shrink-0">
          <div className="flex items-center gap-2.5">
            <Award className="w-5 h-5 text-[#f5a623]" />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-black text-base text-[#f4efe4]">{profile.callsign}</span>
                <span className="px-1.5 py-0.5 text-[10px] font-tactical bg-[#1a2430] border border-[#324152] text-[#ffd166]">
                  ID: {profile.playerId}
                </span>
              </div>
              <div className="text-[11px] font-bold" style={{ color: rank.color }}>
                المستوى {profile.level} · {rank.name}
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center bg-[#1c242d] hover:bg-[#2a3542] text-[#cbd5e1] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Career Summary */}
        <div className="grid grid-cols-5 gap-2 px-4 py-2 bg-[#151c24] border-b border-[#242e38] text-center shrink-0">
          <div>
            <div className="text-[10px] text-[#94a3b8]">المباريات</div>
            <div className="font-tactical font-bold text-base text-[#f4efe4]">{profile.matches}</div>
          </div>
          <div>
            <div className="text-[10px] text-[#94a3b8]">الانتصارات</div>
            <div className="font-tactical font-bold text-base text-[#ffd166]">{profile.wins}</div>
          </div>
          <div>
            <div className="text-[10px] text-[#94a3b8]">القتلى</div>
            <div className="font-tactical font-bold text-base text-[#f87171]">{profile.kills}</div>
          </div>
          <div>
            <div className="text-[10px] text-[#94a3b8]">XP</div>
            <div className="font-tactical font-bold text-base text-[#38bdf8]">{profile.xp}</div>
          </div>
          <div>
            <div className="text-[10px] text-[#94a3b8]">بطاقات ID</div>
            <div className="font-tactical font-bold text-base text-[#4ade80]">{profile.renameCards}</div>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-[#2c3742] shrink-0">
          <button
            onClick={() => setTab('profile')}
            className={`flex-1 py-2 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${
              tab === 'profile'
                ? 'bg-[#f5a623]/15 text-[#ffd166] border-b-2 border-[#f5a623]'
                : 'text-[#94a3b8] hover:text-[#f4efe4]'
            }`}
          >
            <IdCard className="w-3.5 h-3.5" /> الملف والآي دي
          </button>
          <button
            onClick={() => setTab('leaderboard')}
            className={`flex-1 py-2 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${
              tab === 'leaderboard'
                ? 'bg-[#f5a623]/15 text-[#ffd166] border-b-2 border-[#f5a623]'
                : 'text-[#94a3b8] hover:text-[#f4efe4]'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" /> المتصدرون
          </button>
          <button
            onClick={() => setTab('history')}
            className={`flex-1 py-2 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${
              tab === 'history'
                ? 'bg-[#f5a623]/15 text-[#ffd166] border-b-2 border-[#f5a623]'
                : 'text-[#94a3b8] hover:text-[#f4efe4]'
            }`}
          >
            <History className="w-3.5 h-3.5" /> سجل المباريات
          </button>
        </div>

        {/* Body */}
        <div className="p-4 overflow-y-auto flex-1">
          {tab === 'profile' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* Unique Player ID Card */}
              <div className="bg-[#161e26] border border-[#2c3742] p-3.5 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs font-bold text-[#ffd166] mb-1">
                    <UserCheck className="w-4 h-4" /> معرف اللاعب الرقمي (Player ID)
                  </div>
                  <p className="text-[11px] text-[#94a3b8] leading-relaxed">
                    هذا رقم الآي دي الدائم الخاص بحسابك. شاركه مع أصدقائك أو للتحقق في البطولات والأكواد.
                  </p>
                </div>
                <div className="flex items-center justify-between gap-2 bg-[#0b1015] border border-[#324152] px-3 py-2">
                  <span className="font-tactical font-bold text-lg tracking-wider text-[#f4efe4]">
                    {profile.playerId}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopyId()}
                    className="flex items-center gap-1 px-2.5 py-1 bg-[#f5a623]/18 hover:bg-[#f5a623]/30 border border-[#f5a623]/60 text-[11px] font-bold text-[#ffd166] cursor-pointer"
                  >
                    {copiedId ? (
                      <>
                        <Check className="w-3.5 h-3.5" /> تم النسخ
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" /> نسخ ID
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* One-Time ID Rename Card Form */}
              <form
                onSubmit={handleRenameSubmit}
                className="bg-[#161e26] border border-[#f5a623]/40 p-3.5 flex flex-col gap-2.5"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#f4efe4]">
                    <IdCard className="w-4 h-4 text-[#4ade80]" /> بطاقة تغيير الاسم (ID Card)
                  </div>
                  <span
                    className={`px-2 py-0.5 text-[10px] font-tactical font-bold border ${
                      profile.renameCards > 0
                        ? 'bg-[#122b1e] border-[#22c55e]/60 text-[#86efac]'
                        : 'bg-[#2a1616] border-[#ef4444]/60 text-[#fca5a5]'
                    }`}
                  >
                    المتبقي: {profile.renameCards}
                  </span>
                </div>
                <p className="text-[11px] text-[#94a3b8] leading-relaxed">
                  يحصل كل حساب على بطاقة ID <strong className="text-[#ffd166]">مرة واحدة فقط</strong> لتغيير الاسم. بعد استخدامها لا يمكن تغيير الاسم إلا بكود ترويجي خاص.
                </p>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    disabled={profile.renameCards < 1 || renaming}
                    maxLength={20}
                    placeholder={
                      profile.renameCards > 0 ? 'اكتب الاسم الجديد...' : 'نفدت بطاقة تغيير الاسم'
                    }
                    className="flex-1 min-w-0 px-2.5 py-2 bg-[#0b1015] border border-[#2c3742] focus:border-[#f5a623] outline-none text-xs font-bold text-[#f4efe4] disabled:opacity-50"
                  />
                  <button
                    type="submit"
                    disabled={profile.renameCards < 1 || renaming || newName.trim().length < 2}
                    className="tac-clip-sm px-3.5 py-2 bg-[#f5a623] hover:bg-[#ffd166] disabled:opacity-45 text-[#0d1115] font-black text-xs cursor-pointer shrink-0"
                  >
                    {renaming ? 'جاري...' : 'استخدام'}
                  </button>
                </div>

                {renameMsg && (
                  <div
                    className={`text-[11px] px-2.5 py-1.5 border ${
                      renameMsg.type === 'ok'
                        ? 'bg-[#122b1e] border-[#22c55e]/55 text-[#86efac]'
                        : 'bg-[#2a1616] border-[#ef4444]/55 text-[#fca5a5]'
                    }`}
                  >
                    {renameMsg.text}
                  </div>
                )}
              </form>
            </div>
          ) : loading ? (
            <div className="py-10 text-center text-sm text-[#94a3b8]">جاري تحميل البيانات...</div>
          ) : tab === 'leaderboard' ? (
            <div className="flex flex-col gap-1.5">
              {profile.isGuest && (
                <div className="mb-2 px-3 py-2 text-[11px] bg-[#1e2630] border border-[#f5a623]/40 text-[#ffd166]">
                  أنت تلعب بحساب ضيف محلي. سجّل الدخول بـ Google لحفظ تقدمك والمنافسة في الترتيب العالمي!
                </div>
              )}
              {leaders.map((p, idx) => (
                <div
                  key={p.uid}
                  className={`flex items-center justify-between px-3 py-2 border ${
                    p.uid === profile.uid
                      ? 'bg-[#2a2012] border-[#f5a623]'
                      : 'bg-[#161e26] border-[#26313c]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="font-tactical font-bold text-sm text-[#f5a623] w-5">
                      #{idx + 1}
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-[#f4efe4]">{p.callsign}</span>
                        <span className="text-[10px] font-tactical text-[#64748b]">
                          {p.playerId}
                        </span>
                      </div>
                      <div className="text-[10px] text-[#94a3b8]">
                        {getRankInfo(p.xp).name} · فوز {p.wins}
                      </div>
                    </div>
                  </div>
                  <div className="text-left font-tactical">
                    <div className="text-sm font-bold text-[#ffd166]">{p.xp} XP</div>
                    <div className="text-[10px] text-[#94a3b8]">{p.kills} قتل</div>
                  </div>
                </div>
              ))}
            </div>
          ) : matches.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#94a3b8]">
              لا توجد مباريات محفوظة بعد. ابدأ أول جولة الآن!
            </div>
          ) : (
            <div className="flex flex-col gap-1.5">
              {matches.map((m, idx) => (
                <div
                  key={m.id ?? idx}
                  className="flex items-center justify-between px-3 py-2 bg-[#161e26] border border-[#26313c]"
                >
                  <div>
                    <div className="text-xs font-extrabold text-[#f4efe4]">
                      {m.placement === 1
                        ? 'المركز #1 (نصر ساحق!)'
                        : `المركز #${m.placement} من ${m.totalPlayers}`}
                    </div>
                    <div className="text-[10px] text-[#94a3b8]">
                      {getMapLabel(m.mapId)} ·{' '}
                      {m.mode === 'online'
                        ? 'أونلاين'
                        : m.mode === 'wow'
                        ? 'خريطة WOW'
                        : 'أوفلاين (بوتات)'}{' '}
                      · البقاء {m.survivedSec}ث
                    </div>
                  </div>
                  <div className="text-left font-tactical text-xs">
                    <div className="text-[#f87171] font-bold">{m.kills} قتل</div>
                    <div className="text-[#38bdf8]">+{m.xpEarned} XP</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
