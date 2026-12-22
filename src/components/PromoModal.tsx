import { Gift, KeyRound, Pause, Play, Plus, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  createPromoCodeAdmin,
  deletePromoCodeAdmin,
  fetchAllPromoCodesAdmin,
  redeemPromoCode,
  togglePromoActiveAdmin,
} from '../firebase';
import { SKINS } from '../game/config';
import type { PlayerProfile, PromoCodeRecord, PromoRewardType, SkinId } from '../game/types';

interface PromoModalProps {
  profile: PlayerProfile;
  onProfileUpdate: (next: PlayerProfile) => void;
  onClose: () => void;
}

export function PromoModal({ profile, onProfileUpdate, onClose }: PromoModalProps) {
  const [tab, setTab] = useState<'redeem' | 'admin'>('redeem');

  // Player redeem state
  const [codeInput, setCodeInput] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [redeemMsg, setRedeemMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Admin creator state
  const [codes, setCodes] = useState<PromoCodeRecord[]>([]);
  const [newCode, setNewCode] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [rewardType, setRewardType] = useState<PromoRewardType>('coins');
  const [rewardAmount, setRewardAmount] = useState(500);
  const [rewardSkin, setRewardSkin] = useState<SkinId>('gold');
  const [maxUses, setMaxUses] = useState(50);
  const [creating, setCreating] = useState(false);
  const [adminMsg, setAdminMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadAdminCodes = async () => {
    if (!profile.isAdmin) return;
    try {
      const list = await fetchAllPromoCodesAdmin();
      setCodes(list);
    } catch {
      setAdminMsg({ type: 'err', text: 'تعذر تحميل قائمة الأكواد.' });
    }
  };

  useEffect(() => {
    if (tab === 'admin' && profile.isAdmin) {
      void loadAdminCodes();
    }
  }, [tab, profile.isAdmin]);

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!codeInput.trim()) return;
    setRedeeming(true);
    setRedeemMsg(null);
    try {
      const res = await redeemPromoCode(profile, codeInput);
      onProfileUpdate(res.profile);
      setRedeemMsg({ type: 'ok', text: res.message });
      setCodeInput('');
    } catch (err) {
      setRedeemMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'تعذر استرداد الكود.',
      });
    } finally {
      setRedeeming(false);
    }
  };

  const handleCreateCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setAdminMsg(null);
    try {
      const created = await createPromoCodeAdmin({
        code: newCode,
        title: newTitle || newCode,
        rewardType,
        rewardAmount: rewardType === 'skin' ? 0 : rewardAmount,
        rewardSkin: rewardType === 'skin' ? rewardSkin : undefined,
        maxUses,
      });
      setCodes((prev) => [created, ...prev]);
      setNewCode('');
      setNewTitle('');
      setAdminMsg({
        type: 'ok',
        text: `تم تفعيل الكود الحقيقي "${created.code}"! يمكن للاعبين استرداده الآن.`,
      });
    } catch (err) {
      setAdminMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'تعذر إنشاء الكود.',
      });
    } finally {
      setCreating(false);
    }
  };

  const handleToggle = async (c: PromoCodeRecord) => {
    await togglePromoActiveAdmin(c.code, !c.active);
    setCodes((prev) =>
      prev.map((item) => (item.code === c.code ? { ...item, active: !c.active } : item))
    );
  };

  const handleDelete = async (code: string) => {
    await deletePromoCodeAdmin(code);
    setCodes((prev) => prev.filter((item) => item.code !== code));
  };

  const rewardLabel = (c: PromoCodeRecord) => {
    if (c.rewardType === 'coins') return `${c.rewardAmount} عملة`;
    if (c.rewardType === 'xp') return `${c.rewardAmount} XP`;
    if (c.rewardType === 'renameCard') return `${c.rewardAmount} بطاقة ID`;
    return `زي: ${c.rewardSkin ? SKINS[c.rewardSkin]?.arabicName : ''}`;
  };

  return (
    <div
      data-ui-interactive="true"
      className="fixed inset-0 z-50 bg-black/78 flex items-center justify-center p-3"
    >
      <div className="tac-clip w-full max-w-2xl max-h-[92vh] flex flex-col bg-[#10161d] border border-[#f5a623]/70 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-2.5 bg-[#0b1015] border-b border-[#2c3742] shrink-0">
          <div className="flex items-center gap-2">
            <Gift className="w-5 h-5 text-[#f5a623]" />
            <div>
              <h2 className="font-black text-base text-[#f4efe4]">استرداد الأكواد الترويجية</h2>
              <p className="text-[11px] text-[#94a3b8]">
                أدخل كود الهدية لتحصل على عملات أو XP أو بطاقة تغيير اسم أو زي حصري
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center bg-[#1c242d] hover:bg-[#2a3542] text-[#cbd5e1] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs (Admin tab shown ONLY to verified owner) */}
        {profile.isAdmin && (
          <div className="flex border-b border-[#2c3742] shrink-0">
            <button
              type="button"
              onClick={() => setTab('redeem')}
              className={`flex-1 py-2 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${
                tab === 'redeem'
                  ? 'bg-[#f5a623]/15 text-[#ffd166] border-b-2 border-[#f5a623]'
                  : 'text-[#94a3b8] hover:text-[#f4efe4]'
              }`}
            >
              <Gift className="w-3.5 h-3.5" /> استرداد كود
            </button>
            <button
              type="button"
              onClick={() => setTab('admin')}
              className={`flex-1 py-2 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${
                tab === 'admin'
                  ? 'bg-[#38bdf8]/15 text-[#7dd3fc] border-b-2 border-[#38bdf8]'
                  : 'text-[#94a3b8] hover:text-[#f4efe4]'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" /> إدارة وإنشاء الأكواد (المالك)
            </button>
          </div>
        )}

        {/* Content */}
        <div className="p-4 overflow-y-auto flex-1">
          {tab === 'redeem' ? (
            <form onSubmit={handleRedeem} className="flex flex-col gap-3 max-w-md mx-auto py-3">
              {profile.isGuest && (
                <div className="px-3 py-2 text-xs bg-[#1e2630] border border-[#f5a623]/45 text-[#ffd166]">
                  سجّل الدخول بحساب Google أولاً لاسترداد الأكواد الحقيقية وحفظ المكافآت في حسابك.
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-[#cbd5e1] mb-1.5">
                  أدخل الكود الترويجي
                </label>
                <input
                  type="text"
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                  maxLength={24}
                  placeholder="مثال: STORM2026"
                  dir="ltr"
                  className="w-full px-3.5 py-2.5 bg-[#0b1015] border border-[#2c3742] focus:border-[#f5a623] outline-none font-tactical font-bold tracking-widest text-base text-center text-[#ffd166]"
                />
              </div>

              <button
                type="submit"
                disabled={redeeming || codeInput.trim().length < 3 || profile.isGuest}
                className="tac-clip-sm py-3 bg-[#f5a623] hover:bg-[#ffd166] disabled:opacity-45 text-[#0d1115] font-black text-sm cursor-pointer"
              >
                {redeeming ? 'جاري التحقق من الكود...' : 'استرداد المكافأة الآن'}
              </button>

              {redeemMsg && (
                <div
                  className={`px-3 py-2 text-xs font-bold border text-center ${
                    redeemMsg.type === 'ok'
                      ? 'bg-[#122b1e] border-[#22c55e]/60 text-[#86efac]'
                      : 'bg-[#2a1616] border-[#ef4444]/60 text-[#fca5a5]'
                  }`}
                >
                  {redeemMsg.text}
                </div>
              )}

              <div className="text-[11px] text-[#94a3b8] text-center">
                يُسمح لكل حساب باسترداد كل كود مرة واحدة فقط ويتم التحقق منه فورياً على الخادم.
              </div>
            </form>
          ) : (
            <div className="flex flex-col gap-3">
              {/* Create Promo Form */}
              <form
                onSubmit={handleCreateCode}
                className="bg-[#151d26] border border-[#38bdf8]/45 p-3 grid grid-cols-2 sm:grid-cols-3 gap-2"
              >
                <input
                  type="text"
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                  placeholder="الكود (مثل: VIP2026)"
                  dir="ltr"
                  required
                  className="px-2.5 py-1.5 bg-[#0b1015] border border-[#2c3742] font-tactical text-xs text-[#ffd166]"
                />
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="عنوان الهدية"
                  className="px-2.5 py-1.5 bg-[#0b1015] border border-[#2c3742] text-xs text-[#f4efe4]"
                />
                <select
                  value={rewardType}
                  onChange={(e) => setRewardType(e.target.value as PromoRewardType)}
                  className="px-2 py-1.5 bg-[#0b1015] border border-[#2c3742] text-xs text-[#f4efe4]"
                >
                  <option value="coins">عملات ذهبية</option>
                  <option value="xp">نقاط XP</option>
                  <option value="renameCard">بطاقة ID</option>
                  <option value="skin">زي حصري</option>
                </select>

                {rewardType === 'skin' ? (
                  <select
                    value={rewardSkin}
                    onChange={(e) => setRewardSkin(e.target.value as SkinId)}
                    className="px-2 py-1.5 bg-[#0b1015] border border-[#2c3742] text-xs text-[#f4efe4]"
                  >
                    <option value="arctic">جليدي (Frost Recon)</option>
                    <option value="gold">الكونكر الذهبي</option>
                  </select>
                ) : (
                  <input
                    type="number"
                    min={1}
                    max={50000}
                    value={rewardAmount}
                    onChange={(e) => setRewardAmount(Number(e.target.value))}
                    placeholder="القيمة"
                    className="px-2.5 py-1.5 bg-[#0b1015] border border-[#2c3742] font-tactical text-xs text-[#f4efe4]"
                  />
                )}

                <input
                  type="number"
                  min={1}
                  max={100000}
                  value={maxUses}
                  onChange={(e) => setMaxUses(Number(e.target.value))}
                  placeholder="أقصى عدد استخدام"
                  className="px-2.5 py-1.5 bg-[#0b1015] border border-[#2c3742] font-tactical text-xs text-[#f4efe4]"
                />

                <button
                  type="submit"
                  disabled={creating}
                  className="tac-clip-sm flex items-center justify-center gap-1 py-1.5 bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#0d1115] font-black text-xs cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> {creating ? 'جاري...' : 'إنشاء كود'}
                </button>
              </form>

              {adminMsg && (
                <div
                  className={`px-3 py-1.5 text-xs border ${
                    adminMsg.type === 'ok'
                      ? 'bg-[#122b1e] border-[#22c55e]/55 text-[#86efac]'
                      : 'bg-[#2a1616] border-[#ef4444]/55 text-[#fca5a5]'
                  }`}
                >
                  {adminMsg.text}
                </div>
              )}

              {/* Existing Codes Table */}
              <div className="flex flex-col gap-1.5 max-h-52 overflow-y-auto">
                {codes.length === 0 ? (
                  <div className="py-6 text-center text-xs text-[#94a3b8]">
                    لا توجد أكواد منشأة بعد. أنشئ أول كود بالأعلى!
                  </div>
                ) : (
                  codes.map((c) => (
                    <div
                      key={c.code}
                      className="flex items-center justify-between px-3 py-2 bg-[#161e26] border border-[#26313c] text-xs"
                    >
                      <div className="flex items-center gap-3">
                        <span className="font-tactical font-bold text-[#ffd166]" dir="ltr">
                          {c.code}
                        </span>
                        <span className="text-[#cbd5e1]">{rewardLabel(c)}</span>
                        <span className="font-tactical text-[11px] text-[#94a3b8]">
                          {c.usedCount}/{c.maxUses}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 text-[10px] font-bold ${
                            c.active
                              ? 'bg-[#122b1e] text-[#86efac]'
                              : 'bg-[#2a1616] text-[#fca5a5]'
                          }`}
                        >
                          {c.active ? 'مفعّل' : 'موقوف'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void handleToggle(c)}
                          className="p-1.5 bg-[#0b1015] border border-[#2c3742] text-[#cbd5e1] cursor-pointer"
                          title={c.active ? 'إيقاف' : 'تفعيل'}
                        >
                          {c.active ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(c.code)}
                          className="p-1.5 bg-[#261414] border border-[#7f1d1d] text-[#fca5a5] cursor-pointer"
                          title="حذف"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
