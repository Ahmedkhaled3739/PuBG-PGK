import {
  Award,
  Coins,
  Compass,
  Crosshair,
  Gift,
  Globe,
  IdCard,
  Lock,
  LogOut,
  Maximize2,
  Play,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Swords,
  Trophy,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GameHud } from './components/GameHud';
import { MapSelectModal } from './components/MapSelectModal';
import { PromoModal } from './components/PromoModal';
import { StatsModal } from './components/StatsModal';
import { TacticalLogo } from './components/TacticalLogo';
import { WowModal } from './components/WowModal';
import {
  createGuestProfile,
  createPlayerProfile,
  ensurePrivateUserDoc,
  fetchPlayerProfile,
  loadGuestProfile,
  recordMatchResult,
  sanitizeCallsign,
  signInWithGoogle,
  signOutAccount,
  subscribeAuth,
  updatePlayerCustomization,
} from './firebase';
import { gameAudio } from './game/audio';
import { MAPS, SKIN_LIST, WEAPON_LIST, getRankInfo } from './game/config';
import { GameEngine } from './game/GameEngine';
import { OnlineClient } from './game/net';
import type {
  BotDifficulty,
  GameMode,
  HudSnapshot,
  MapId,
  MatchResultSummary,
  OnlineRoomInfo,
  PlayerProfile,
  ScreenState,
  SkinId,
  WeaponId,
  WowMapRecord,
} from './game/types';

function requestLandscapeFullscreen() {
  try {
    const el = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    if (!document.fullscreenElement) {
      if (el.requestFullscreen) {
        void el.requestFullscreen().catch(() => {});
      } else if (el.webkitRequestFullscreen) {
        void el.webkitRequestFullscreen();
      }
    }
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (mode: string) => Promise<void>;
    };
    orientation?.lock?.('landscape').catch(() => {});
  } catch {
    // ignore unsupported fullscreen/orientation locks
  }
}

function AppInner() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const onlineRef = useRef<OnlineClient>(new OnlineClient());
  const profileRef = useRef<PlayerProfile | null>(null);
  const modeRef = useRef<GameMode>('offline');
  const difficultyRef = useRef<BotDifficulty>('normal');

  const [screen, setScreen] = useState<ScreenState>('login');
  const [authLoading, setAuthLoading] = useState(true);
  const [pendingGoogleUid, setPendingGoogleUid] = useState<string | null>(null);
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  // Mobile portrait detection for landscape enforcement
  const [isMobilePortrait, setIsMobilePortrait] = useState(false);

  // Account setup form
  const [setupName, setSetupName] = useState('صقر_العرب');
  const [setupSkin, setSetupSkin] = useState<SkinId>('desert');
  const [setupWeapon, setSetupWeapon] = useState<WeaponId>('m416');
  const [setupSaving, setSetupSaving] = useState(false);

  // Lobby state
  const [gameMode, setGameMode] = useState<GameMode>('offline');
  const [selectedMapId, setSelectedMapId] = useState<MapId>('erangel');
  const [activeWowMap, setActiveWowMap] = useState<WowMapRecord | null>(null);
  const [difficulty, setDifficulty] = useState<BotDifficulty>('normal');
  const [muted, setMuted] = useState(false);

  // Modals
  const [statsModal, setStatsModal] = useState<'profile' | 'leaderboard' | 'history' | null>(null);
  const [mapModalOpen, setMapModalOpen] = useState(false);
  const [wowModalOpen, setWowModalOpen] = useState(false);
  const [promoModalOpen, setPromoModalOpen] = useState(false);

  // Online Room state
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [onlineRoom, setOnlineRoom] = useState<OnlineRoomInfo | null>(null);
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [onlineBusy, setOnlineBusy] = useState(false);

  // Live Gameplay HUD & Results
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [matchResult, setMatchResult] = useState<MatchResultSummary | null>(null);

  profileRef.current = profile;
  modeRef.current = gameMode;
  difficultyRef.current = difficulty;

  // Monitor viewport orientation for phone portrait rotation prompt
  useEffect(() => {
    const check = () => {
      setIsMobilePortrait(window.innerWidth < 700 && window.innerHeight > window.innerWidth * 1.05);
    };
    check();
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);
    return () => {
      window.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', check);
    };
  }, []);

  const handleMatchEnd = useCallback(async (summary: MatchResultSummary) => {
    setMatchResult(summary);
    setScreen('results');
    const cur = profileRef.current;
    if (cur) {
      try {
        const updated = await recordMatchResult(cur, summary);
        setProfile(updated);
      } catch (err) {
        console.error('Failed to save match result:', err);
      }
    }
  }, []);

  // Initialize isolated Three.js engine ONCE
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new GameEngine(container, {
      onHudUpdate: (snap) => setHud(snap),
      onMatchEnd: (summary) => void handleMatchEnd(summary),
      onPauseChange: () => {},
      onOnlinePlayerState: (st) => {
        onlineRef.current.send({ type: 'player:state', ...st });
      },
      onOnlineShoot: (targetId, headshot) => {
        onlineRef.current.send({ type: 'player:shoot', targetId, headshot });
      },
      onOnlineHeal: () => {
        onlineRef.current.send({ type: 'player:heal' });
      },
      onOnlinePickup: (lootId) => {
        onlineRef.current.send({ type: 'loot:pickup', lootId });
      },
    });
    engineRef.current = engine;

    return () => {
      onlineRef.current.disconnect();
      engine.dispose();
      engineRef.current = null;
    };
  }, [handleMatchEnd]);

  // Keep engine camera mode synced with active screen
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (screen === 'login' || screen === 'setup') {
      engine.setShowcaseMode('showcase');
    } else if (screen === 'lobby' || screen === 'results') {
      engine.setShowcaseMode('lobby');
    }
  }, [screen]);

  // Update live 3D environment behind the lobby operator whenever map changes
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || screen === 'playing') return;
    if (activeWowMap) {
      engine.setMap(activeWowMap.biome, activeWowMap.obstacles, activeWowMap.name);
    } else {
      engine.setMap(selectedMapId);
    }
  }, [selectedMapId, activeWowMap, screen]);

  // Sync player appearance into live 3D showcase
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (screen === 'setup') {
      engine.setPlayerIdentity(setupName || 'مقاتل', setupSkin, setupWeapon);
    } else if (profile) {
      engine.setPlayerIdentity(profile.callsign, profile.skinId, profile.preferredWeapon);
    }
  }, [profile, screen, setupName, setupSkin, setupWeapon]);

  // Subscribe to Firebase Auth state
  useEffect(() => {
    const unsub = subscribeAuth(async (user) => {
      setAuthError(null);
      if (user) {
        try {
          await ensurePrivateUserDoc(user);
          const existing = await fetchPlayerProfile(user.uid);
          if (existing) {
            setProfile(existing);
            setPendingGoogleUid(null);
            setScreen('lobby');
          } else {
            const suggested = sanitizeCallsign(user.displayName || 'مقاتل_01');
            setSetupName(suggested);
            setPendingGoogleUid(user.uid);
            setScreen('setup');
          }
        } catch (err) {
          console.error(err);
          setAuthError('تم تسجيل الدخول، لكن تعذر تحميل الملف السحابي.');
        } finally {
          setAuthLoading(false);
        }
      } else {
        const guest = loadGuestProfile();
        if (guest && !profileRef.current) {
          setProfile(guest);
        }
        setAuthLoading(false);
      }
    });
    return unsub;
  }, []);

  const anyModalOpen = Boolean(statsModal || mapModalOpen || wowModalOpen || promoModalOpen);

  // Keyboard shortcuts for Lobby Start
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement ||
        anyModalOpen
      ) {
        return;
      }
      if (screen === 'lobby' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        if (gameMode === 'offline') {
          startOfflineNow();
        } else if (gameMode === 'wow' && activeWowMap) {
          startWowMatch(activeWowMap);
        } else if (onlineRoom && onlineRoom.phase === 'waiting') {
          onlineRef.current.startRoom();
        } else {
          void handleOnlineAction('room:quick');
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const handleGoogleSignIn = async () => {
    gameAudio.unlock();
    requestLandscapeFullscreen();
    setAuthError(null);
    setAuthLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(
        err instanceof Error && err.message.includes('popup-closed')
          ? 'تم إغلاق نافذة تسجيل الدخول.'
          : 'تعذر تسجيل الدخول بحساب Google. يمكنك الدخول سريعاً كضيف أوفلاين.'
      );
      setAuthLoading(false);
    }
  };

  const handleStartGuestSetup = () => {
    gameAudio.unlock();
    requestLandscapeFullscreen();
    const existing = loadGuestProfile();
    if (existing) {
      setProfile(existing);
      setPendingGoogleUid(null);
      setScreen('lobby');
      return;
    }
    setPendingGoogleUid(null);
    setSetupName('صقر_الصحراء');
    setScreen('setup');
  };

  const handleFinishSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    gameAudio.unlock();
    const safeName = sanitizeCallsign(setupName);
    setSetupSaving(true);
    setAuthError(null);
    try {
      if (pendingGoogleUid) {
        const created = await createPlayerProfile(
          pendingGoogleUid,
          safeName,
          setupSkin,
          setupWeapon
        );
        setProfile(created);
        setPendingGoogleUid(null);
      } else {
        const guest = createGuestProfile(safeName, setupSkin, setupWeapon);
        setProfile(guest);
      }
      setScreen('lobby');
    } catch (err) {
      console.error(err);
      setAuthError('تعذر حفظ الملف الشخصي. حاول مرة أخرى.');
    } finally {
      setSetupSaving(false);
    }
  };

  const isSkinUnlocked = (skinId: SkinId) => {
    const spec = SKIN_LIST.find((s) => s.id === skinId);
    if (!spec?.exclusive) return true;
    return Boolean(profile?.unlockedSkins?.includes(skinId));
  };

  const handleChangeSkin = async (skinId: SkinId) => {
    if (!profile) return;
    if (!isSkinUnlocked(skinId)) {
      setPromoModalOpen(true);
      return;
    }
    gameAudio.unlock();
    gameAudio.playPickup();
    setProfile({ ...profile, skinId });
    try {
      const updated = await updatePlayerCustomization(profile, { skinId });
      setProfile(updated);
    } catch (err) {
      console.error(err);
    }
  };

  const handleChangeWeapon = async (preferredWeapon: WeaponId) => {
    if (!profile) return;
    gameAudio.unlock();
    gameAudio.playReload();
    setProfile({ ...profile, preferredWeapon });
    try {
      const updated = await updatePlayerCustomization(profile, { preferredWeapon });
      setProfile(updated);
    } catch (err) {
      console.error(err);
    }
  };

  const handleSignOut = async () => {
    onlineRef.current.disconnect();
    setOnlineRoom(null);
    if (profile && !profile.isGuest) {
      try {
        await signOutAccount();
      } catch (err) {
        console.error(err);
      }
    }
    setProfile(null);
    setPendingGoogleUid(null);
    setScreen('login');
  };

  const startOfflineNow = () => {
    if (!profile || !engineRef.current) return;
    requestLandscapeFullscreen();
    onlineRef.current.disconnect();
    setOnlineRoom(null);
    setActiveWowMap(null);
    engineRef.current.setOnlineMeta(null, 'idle', 0);
    engineRef.current.setMap(selectedMapId);
    engineRef.current.setPlayerIdentity(
      profile.callsign,
      profile.skinId,
      profile.preferredWeapon
    );
    setMatchResult(null);
    setScreen('playing');
    engineRef.current.startOfflineMatch(difficultyRef.current, 'offline');
  };

  const startWowMatch = (map: WowMapRecord) => {
    if (!profile || !engineRef.current) return;
    requestLandscapeFullscreen();
    onlineRef.current.disconnect();
    setOnlineRoom(null);
    setActiveWowMap(map);
    setGameMode('wow');
    engineRef.current.setOnlineMeta(null, 'idle', 0);
    engineRef.current.setMap(map.biome, map.obstacles, map.name);
    engineRef.current.setPlayerIdentity(
      profile.callsign,
      profile.skinId,
      profile.preferredWeapon
    );
    setMatchResult(null);
    setScreen('playing');
    const botCount = Math.min(18, Math.max(6, map.maxPlayers - 1));
    engineRef.current.startOfflineMatch(difficultyRef.current, 'wow', botCount);
  };

  const handleOnlineAction = async (
    action: 'room:quick' | 'room:create' | 'room:join'
  ) => {
    if (!profile || !engineRef.current) return;
    if (action === 'room:join' && roomCodeInput.trim().length < 3) {
      setOnlineError('أدخل كود الغرفة الصحيح.');
      return;
    }
    requestLandscapeFullscreen();
    gameAudio.unlock();
    setOnlineError(null);
    setOnlineBusy(true);
    engineRef.current.setOnlineMeta(null, 'connecting', 0);

    try {
      await onlineRef.current.connect({
        onJoined: (_playerId, room) => {
          setOnlineRoom(room);
          setOnlineBusy(false);
          engineRef.current?.setOnlineMeta(room.code, 'waiting', room.humanCount);
        },
        onRoomState: (room) => {
          setOnlineRoom(room);
          engineRef.current?.setOnlineMeta(
            room.code,
            room.phase === 'playing' ? 'active' : 'waiting',
            room.humanCount
          );
        },
        onRoomError: (msg) => {
          setOnlineError(msg);
          setOnlineBusy(false);
          engineRef.current?.setOnlineMeta(null, 'error', 0);
        },
        onMatchStart: ({ room, zone, loot, actors }) => {
          setOnlineRoom(room);
          setActiveWowMap(null);
          setMatchResult(null);
          setScreen('playing');
          engineRef.current?.setPlayerIdentity(
            profile.callsign,
            profile.skinId,
            profile.preferredWeapon
          );
          engineRef.current?.startOnlineMatch(
            profile.uid,
            room.mapId,
            zone,
            loot,
            actors
          );
        },
        onSnapshot: (zone, actors) => {
          engineRef.current?.syncOnlineActors(actors, zone);
        },
        onHit: ({ damage, headshot, killed }) => {
          engineRef.current?.applyOnlineHitConfirm(damage, headshot, killed);
        },
        onHurt: ({ hp, armor, fromX, fromZ }) => {
          engineRef.current?.applyOnlineHurt(hp, armor, fromX, fromZ);
        },
        onKill: ({ victimId, entry, placement }) => {
          engineRef.current?.applyOnlineKill(victimId, entry, placement);
        },
        onLootPicked: (lootId) => {
          engineRef.current?.applyOnlineLootPicked(lootId);
        },
        onMatchEnd: ({ winnerId }) => {
          engineRef.current?.applyOnlineMatchEnd(winnerId);
        },
        onClose: () => {
          setOnlineBusy(false);
        },
      });

      onlineRef.current.joinOrCreate(
        action,
        {
          playerId: profile.uid,
          name: profile.callsign,
          skinId: profile.skinId,
          weaponId: profile.preferredWeapon,
          mapId: selectedMapId,
        },
        roomCodeInput
      );
    } catch {
      setOnlineError('تعذر الاتصال بخادم الأونلاين الآن. جرّب وضع الأوفلاين ضد البوتات.');
      setOnlineBusy(false);
      engineRef.current.setOnlineMeta(null, 'error', 0);
    }
  };

  const handleToggleMute = () => {
    const next = gameAudio.toggleMute();
    setMuted(next);
  };

  const rank = profile ? getRankInfo(profile.xp) : null;
  const activeMapSpec = MAPS[activeWowMap ? activeWowMap.biome : selectedMapId];

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0d1115]" dir="rtl">
      {/* Isolated Full-Viewport WebGL Canvas Container */}
      <div
        ref={mountRef}
        className="fixed inset-0 w-full h-full z-0"
        style={{ touchAction: 'none' }}
      />

      {/* === MOBILE PORTRAIT ROTATION OVERLAY (Force Landscape like PUBG Mobile) === */}
      {isMobilePortrait && (
        <div
          data-ui-interactive="true"
          className="fixed inset-0 z-[100] bg-[#0b1015]/96 flex flex-col items-center justify-center p-6 text-center gap-4"
        >
          <div className="w-16 h-16 border-2 border-[#f5a623] bg-[#161e26] flex items-center justify-center">
            <Smartphone className="w-9 h-9 text-[#f5a623] -rotate-90" />
          </div>
          <h2 className="text-xl font-black text-[#f4efe4]">أدِر هاتفك للوضع الأفقي</h2>
          <p className="text-xs text-[#94a3b8] max-w-xs leading-relaxed">
            تم تصميم لعبة STORM DROP لتعمل بالعرض مثل ببجي موبايل للحصول على أفضل مجال رؤية وتحكم قتالي.
          </p>
          <button
            type="button"
            onClick={requestLandscapeFullscreen}
            className="tac-clip-sm flex items-center gap-2 px-5 py-2.5 bg-[#f5a623] text-[#0d1115] font-black text-sm cursor-pointer"
          >
            <Maximize2 className="w-4 h-4" /> تفعيل ملء الشاشة بالعرض
          </button>
        </div>
      )}

      {/* === SCREEN 1: PUBG-STYLE START / LOGIN SCREEN === */}
      {screen === 'login' && (
        <div className="fixed inset-0 z-10 flex flex-col justify-between p-5 sm:p-8 pointer-events-none">
          <div
            className="fixed inset-0 pointer-events-none"
            style={{
              background:
                'linear-gradient(250deg, rgba(11,16,22,0.88) 0%, rgba(11,16,22,0.42) 44%, rgba(11,16,22,0.08) 78%)',
            }}
          />

          <div className="relative z-10 flex items-center justify-between">
            <TacticalLogo />
            <div className="flex items-center gap-2 pointer-events-auto">
              <button
                data-ui-interactive="true"
                onClick={requestLandscapeFullscreen}
                className="w-9 h-9 flex items-center justify-center bg-[#10151b]/88 border border-[#2c3742] hover:border-[#f5a623] text-[#f4efe4] cursor-pointer"
                title="ملء الشاشة بالعرض"
              >
                <Maximize2 className="w-4 h-4" />
              </button>
              <button
                data-ui-interactive="true"
                onClick={handleToggleMute}
                className="w-9 h-9 flex items-center justify-center bg-[#10151b]/88 border border-[#2c3742] hover:border-[#f5a623] text-[#f4efe4] cursor-pointer"
                title="كتم / تشغيل الصوت"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="relative z-10 flex flex-col items-start max-w-md gap-3.5">
            <p className="text-xs sm:text-sm font-bold text-[#e5dccb] leading-relaxed">
              معارك باتل رويال ثلاثية الأبعاد واقعية بالعرض: اختر من خرائط إرانغل وميرامار وسانوك وليفيك وفيكندي، العب خرائط WOW أو واجه بوتات تكتيكية متطورة.
            </p>

            {authError && (
              <div className="pointer-events-auto w-full flex items-center gap-2 px-3 py-2 bg-[#2b1414]/95 border border-[#ef4444]/70 text-xs text-[#fca5a5]">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{authError}</span>
              </div>
            )}

            <div className="pointer-events-auto flex flex-row gap-2.5 w-full">
              <button
                data-ui-interactive="true"
                disabled={authLoading}
                onClick={handleGoogleSignIn}
                className="tac-clip flex-1 flex items-center justify-center gap-2 px-5 py-3 bg-[#f5a623] hover:bg-[#ffd166] disabled:opacity-60 text-[#0d1115] font-black text-xs sm:text-sm shadow-xl cursor-pointer transition-colors"
              >
                <Globe className="w-4 h-4" />
                <span>{authLoading ? 'جاري التحقق...' : 'دخول / إنشاء حساب Google'}</span>
              </button>

              <button
                data-ui-interactive="true"
                onClick={handleStartGuestSetup}
                className="tac-clip flex items-center justify-center gap-2 px-4 py-3 bg-[#121820]/92 hover:bg-[#1c2530] border border-[#f5a623]/65 text-[#f4efe4] font-extrabold text-xs sm:text-sm cursor-pointer transition-colors"
              >
                <UserPlus className="w-4 h-4 text-[#f5a623]" />
                <span>ضيف أوفلاين</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* === SCREEN 2: CREATE ACCOUNT / CALLSIGN & OPERATOR SETUP === */}
      {screen === 'setup' && (
        <div className="fixed inset-0 z-10 flex items-center justify-end p-4 sm:p-8 pointer-events-none">
          <form
            data-ui-interactive="true"
            onSubmit={handleFinishSetup}
            className="pointer-events-auto tac-clip w-full max-w-sm max-h-[92vh] overflow-y-auto bg-[#10161d]/94 border border-[#f5a623]/70 p-5 shadow-2xl flex flex-col gap-3"
          >
            <div>
              <h2 className="text-lg font-black text-[#f5a623]">
                {pendingGoogleUid ? 'إعداد حسابك القتالي' : 'إنشاء ملف مقاتل محلي'}
              </h2>
              <p className="text-[11px] text-[#94a3b8] mt-0.5">
                تحصل تلقائياً على رقم ID فريد وبطاقة تغيير اسم واحدة مجاناً.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#cbd5e1] mb-1">
                اسم اللاعب (Callsign)
              </label>
              <input
                type="text"
                value={setupName}
                onChange={(e) => setSetupName(e.target.value)}
                maxLength={20}
                required
                placeholder="مثال: صقر_الصحراء"
                className="w-full px-3 py-2 bg-[#0b1015] border border-[#2c3742] focus:border-[#f5a623] outline-none text-sm font-bold text-[#f4efe4]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#cbd5e1] mb-1">
                البدلة القتالية
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {SKIN_LIST.filter((s) => !s.exclusive).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSetupSkin(s.id)}
                    className={`p-1.5 border text-center cursor-pointer ${
                      setupSkin === s.id
                        ? 'border-[#f5a623] bg-[#f5a623]/18'
                        : 'border-[#2c3742] bg-[#0d1218]'
                    }`}
                  >
                    <span
                      className="block w-4 h-4 mx-auto rounded-xs mb-1 border border-white/25"
                      style={{ backgroundColor: s.swatch }}
                    />
                    <span className="text-[10px] font-bold text-[#e2e8f0] block truncate">
                      {s.arabicName.split(' ')[0]}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#cbd5e1] mb-1">
                السلاح الأساسي
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {WEAPON_LIST.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => setSetupWeapon(w.id)}
                    className={`px-2 py-1.5 border text-right cursor-pointer ${
                      setupWeapon === w.id
                        ? 'border-[#f5a623] bg-[#f5a623]/18 text-[#ffd166]'
                        : 'border-[#2c3742] bg-[#0d1218] text-[#cbd5e1]'
                    }`}
                  >
                    <div className="font-tactical font-bold text-xs">{w.name}</div>
                    <div className="text-[10px] opacity-80">{w.category}</div>
                  </button>
                ))}
              </div>
            </div>

            {authError && (
              <div className="text-xs text-[#fca5a5] bg-[#2a1414] border border-[#ef4444]/60 px-3 py-1.5">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={setupSaving}
              className="tac-clip-sm py-2.5 bg-[#f5a623] hover:bg-[#ffd166] text-[#0d1115] font-black text-sm cursor-pointer disabled:opacity-60"
            >
              {setupSaving ? 'جاري الحفظ...' : 'دخول إلى اللوبي الرئيسي'}
            </button>

            <button
              type="button"
              onClick={() => setScreen('login')}
              className="text-xs text-[#94a3b8] hover:text-[#f4efe4] cursor-pointer"
            >
              رجوع
            </button>
          </form>
        </div>
      )}

      {/* === SCREEN 3: AUTHENTIC PUBG MOBILE LANDSCAPE LOBBY === */}
      {screen === 'lobby' && profile && rank && (
        <div className="fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-4 pointer-events-none">
          {/* Top Bar */}
          <div className="flex items-start justify-between gap-2">
            {/* Player Profile & Numeric ID Card (Top-Right RTL) */}
            <button
              type="button"
              data-ui-interactive="true"
              onClick={() => setStatsModal('profile')}
              className="pointer-events-auto tac-clip-sm bg-[#10161d]/92 hover:bg-[#17202b] border border-[#f5a623]/60 px-3 py-1.5 flex items-center gap-2.5 shadow-xl cursor-pointer text-right"
            >
              <div
                className="w-9 h-9 rounded-xs border-2 flex items-center justify-center font-tactical font-bold text-sm text-[#0d1115] shrink-0"
                style={{ backgroundColor: rank.color, borderColor: '#f4efe4' }}
              >
                {profile.level}
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="font-black text-xs sm:text-sm text-[#f4efe4]">
                    {profile.callsign}
                  </span>
                  <span className="px-1 py-0.5 text-[9px] font-tactical bg-[#1a2430] text-[#ffd166] border border-[#324152]">
                    {profile.playerId}
                  </span>
                </div>
                <div className="flex items-center gap-2.5 text-[10px] font-bold">
                  <span style={{ color: rank.color }}>{rank.name}</span>
                  <span className="flex items-center gap-0.5 text-[#ffd166] font-tactical">
                    <Coins className="w-3 h-3" /> {profile.coins}
                  </span>
                  <span className="flex items-center gap-0.5 text-[#86efac] font-tactical">
                    <IdCard className="w-3 h-3" /> {profile.renameCards}
                  </span>
                </div>
              </div>
            </button>

            {/* Top-Left Utility Buttons */}
            <div className="pointer-events-auto flex items-center gap-1.5 flex-wrap justify-end">
              <div className="hidden lg:block ml-1">
                <TacticalLogo compact />
              </div>
              <button
                data-ui-interactive="true"
                onClick={() => setWowModalOpen(true)}
                className="tac-clip-sm flex items-center gap-1 px-2.5 py-1.5 bg-[#122634]/94 hover:bg-[#193548] border border-[#38bdf8]/70 text-[11px] font-extrabold text-[#7dd3fc] cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>خرائط WOW</span>
              </button>
              <button
                data-ui-interactive="true"
                onClick={() => setPromoModalOpen(true)}
                className="tac-clip-sm flex items-center gap-1 px-2.5 py-1.5 bg-[#261d10]/94 hover:bg-[#382a16] border border-[#f5a623]/70 text-[11px] font-extrabold text-[#ffd166] cursor-pointer"
              >
                <Gift className="w-3.5 h-3.5" />
                <span>الأكواد</span>
              </button>
              <button
                data-ui-interactive="true"
                onClick={() => setStatsModal('leaderboard')}
                className="tac-clip-sm flex items-center gap-1 px-2.5 py-1.5 bg-[#10161d]/90 border border-[#2c3742] hover:border-[#f5a623] text-[11px] font-bold text-[#f4efe4] cursor-pointer"
              >
                <Trophy className="w-3.5 h-3.5 text-[#f5a623]" />
                <span className="hidden sm:inline">المتصدرون</span>
              </button>
              <button
                data-ui-interactive="true"
                onClick={requestLandscapeFullscreen}
                title="ملء الشاشة بالعرض"
                className="w-8 h-8 flex items-center justify-center bg-[#10161d]/90 border border-[#2c3742] hover:border-[#f5a623] text-[#f4efe4] cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
              <button
                data-ui-interactive="true"
                onClick={handleToggleMute}
                className="w-8 h-8 flex items-center justify-center bg-[#10161d]/90 border border-[#2c3742] hover:border-[#f5a623] text-[#f4efe4] cursor-pointer"
              >
                {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>
              <button
                data-ui-interactive="true"
                onClick={handleSignOut}
                title="تسجيل الخروج"
                className="w-8 h-8 flex items-center justify-center bg-[#10161d]/90 border border-[#2c3742] hover:border-[#ef4444] text-[#fca5a5] cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Center stays 100% open for the realistic 3D operator + live selected map! */}
          {onlineRoom && gameMode === 'online' && (
            <div
              data-ui-interactive="true"
              className="pointer-events-auto self-start tac-clip-sm bg-[#0f1f2b]/95 border border-[#38bdf8] px-3.5 py-2 flex flex-wrap items-center gap-2.5 text-xs"
            >
              <span className="font-tactical font-bold text-[#7dd3fc]">
                غرفة: {onlineRoom.code}
              </span>
              <span className="flex items-center gap-1 text-[#e2e8f0] font-bold">
                <Users className="w-3.5 h-3.5 text-[#38bdf8]" /> {onlineRoom.humanCount} لاعب
              </span>
              <button
                onClick={() => onlineRef.current.startRoom()}
                className="tac-clip-sm px-3 py-1 bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#0d1115] font-black cursor-pointer"
              >
                بدء المعركة
              </button>
            </div>
          )}

          {/* Bottom Landscape Perimeter: Right = Map Tile + START Button, Left = Compact Loadout Strip */}
          <div className="flex items-end justify-between gap-3">
            {/* PUBG Mobile Iconic Bottom-Right Stack: Map Tile directly above Gold START */}
            <div
              data-ui-interactive="true"
              className="pointer-events-auto flex flex-col gap-1.5 w-[200px] sm:w-[235px] shrink-0"
            >
              {/* Select Map Card */}
              <button
                type="button"
                onClick={() => setMapModalOpen(true)}
                className="tac-clip-sm relative h-14 px-3 flex items-center justify-between border border-[#f5a623]/70 overflow-hidden cursor-pointer text-right shadow-xl"
                style={{
                  background: `linear-gradient(120deg, rgba(12,17,23,0.92) 0%, ${activeMapSpec.terrainBase}d8 100%)`,
                }}
              >
                <div className="relative z-10">
                  <div className="text-[9px] font-bold text-[#ffd166] flex items-center gap-1">
                    <Compass className="w-3 h-3" />
                    {activeWowMap ? 'خريطة WOW' : activeMapSpec.sizeLabel}
                  </div>
                  <div className="font-black text-sm text-white leading-tight truncate max-w-[140px]">
                    {activeWowMap ? activeWowMap.name : activeMapSpec.arabicName}
                  </div>
                </div>
                <span className="relative z-10 text-[10px] font-bold px-2 py-0.5 bg-[#0c1117]/85 border border-white/25 text-[#e2e8f0]">
                  تغيير
                </span>
              </button>

              {/* Primary Bold Gold START Button */}
              <button
                type="button"
                disabled={onlineBusy}
                onClick={() => {
                  if (gameMode === 'offline') {
                    startOfflineNow();
                  } else if (gameMode === 'wow' && activeWowMap) {
                    startWowMatch(activeWowMap);
                  } else if (onlineRoom && onlineRoom.phase === 'waiting') {
                    onlineRef.current.startRoom();
                  } else {
                    void handleOnlineAction('room:quick');
                  }
                }}
                className="tac-clip h-12 flex items-center justify-center gap-2 bg-[#f5a623] hover:bg-[#ffd166] disabled:opacity-60 text-[#0d1115] font-black text-base shadow-xl cursor-pointer transition-colors"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>
                  {gameMode === 'offline' || gameMode === 'wow'
                    ? 'ابدأ القتال'
                    : onlineBusy
                    ? 'جاري الاتصال...'
                    : onlineRoom
                    ? 'بدء الغرفة'
                    : 'لعب أونلاين'}
                </span>
              </button>
            </div>

            {/* Bottom-Left Compact Loadout / Mode Bar */}
            <div
              data-ui-interactive="true"
              className="pointer-events-auto flex flex-col items-end gap-1.5"
            >
              {onlineError && gameMode === 'online' && (
                <div className="bg-[#2b1414]/95 border border-[#ef4444] px-2.5 py-1 text-[11px] text-[#fca5a5] font-bold">
                  {onlineError}
                </div>
              )}

              <div className="tac-clip-sm bg-[#10161d]/92 border border-[#2c3742] px-2.5 py-2 flex flex-wrap items-center justify-end gap-2 shadow-xl">
                {/* Mode Toggle */}
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => {
                      setGameMode('offline');
                      setActiveWowMap(null);
                      setOnlineError(null);
                    }}
                    className={`px-2 py-1 text-[10px] font-extrabold border cursor-pointer flex items-center gap-1 ${
                      gameMode === 'offline'
                        ? 'bg-[#f5a623]/20 border-[#f5a623] text-[#ffd166]'
                        : 'bg-[#0b1015] border-[#2c3742] text-[#94a3b8]'
                    }`}
                  >
                    <Swords className="w-3 h-3" /> أوفلاين
                  </button>
                  <button
                    onClick={() => setGameMode('online')}
                    className={`px-2 py-1 text-[10px] font-extrabold border cursor-pointer flex items-center gap-1 ${
                      gameMode === 'online'
                        ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#7dd3fc]'
                        : 'bg-[#0b1015] border-[#2c3742] text-[#94a3b8]'
                    }`}
                  >
                    <Globe className="w-3 h-3" /> أونلاين
                  </button>
                </div>

                {/* Skins (with lock badge on exclusive promo skins) */}
                <div className="flex items-center gap-1">
                  {SKIN_LIST.map((s) => {
                    const unlocked = isSkinUnlocked(s.id);
                    return (
                      <button
                        key={s.id}
                        onClick={() => void handleChangeSkin(s.id)}
                        title={
                          unlocked
                            ? s.arabicName
                            : `${s.arabicName} (يُفتح عبر كود ترويجي)`
                        }
                        className={`relative w-6 h-6 rounded-xs border-2 cursor-pointer flex items-center justify-center ${
                          profile.skinId === s.id
                            ? 'border-[#f5a623] scale-110'
                            : 'border-[#334155]'
                        } ${!unlocked ? 'opacity-65' : ''}`}
                        style={{ backgroundColor: s.swatch }}
                      >
                        {!unlocked && (
                          <Lock className="w-3 h-3 text-white drop-shadow-[0_1px_2px_#000]" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Weapons */}
                <div className="hidden sm:flex items-center gap-1">
                  {WEAPON_LIST.map((w) => (
                    <button
                      key={w.id}
                      onClick={() => void handleChangeWeapon(w.id)}
                      className={`px-1.5 py-1 text-[10px] font-tactical font-bold border cursor-pointer ${
                        profile.preferredWeapon === w.id
                          ? 'bg-[#f5a623]/20 border-[#f5a623] text-[#ffd166]'
                          : 'bg-[#0b1015] border-[#2c3742] text-[#cbd5e1]'
                      }`}
                    >
                      {w.name}
                    </button>
                  ))}
                </div>

                {/* Offline Difficulty OR Online Room Controls */}
                {gameMode === 'online' ? (
                  <div className="flex items-center gap-1">
                    <input
                      type="text"
                      value={roomCodeInput}
                      onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                      placeholder="كود"
                      maxLength={6}
                      className="w-16 px-1.5 py-1 bg-[#0b1015] border border-[#2c3742] text-[10px] font-tactical text-center outline-none text-[#f4efe4]"
                    />
                    <button
                      disabled={onlineBusy}
                      onClick={() => void handleOnlineAction('room:join')}
                      className="px-2 py-1 text-[10px] font-bold bg-[#182633] border border-[#38bdf8]/55 text-[#7dd3fc] cursor-pointer"
                    >
                      انضمام
                    </button>
                    <button
                      disabled={onlineBusy}
                      onClick={() => void handleOnlineAction('room:create')}
                      className="px-2 py-1 text-[10px] font-bold bg-[#182633] border border-[#38bdf8]/55 text-[#7dd3fc] cursor-pointer"
                    >
                      إنشاء
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1">
                    {(['easy', 'normal', 'hard'] as BotDifficulty[]).map((d) => (
                      <button
                        key={d}
                        onClick={() => setDifficulty(d)}
                        className={`px-1.5 py-1 text-[10px] font-bold border cursor-pointer ${
                          difficulty === d
                            ? 'bg-[#2a343f] border-[#ffd166] text-[#ffd166]'
                            : 'bg-[#0b1015] border-[#2c3742] text-[#94a3b8]'
                        }`}
                      >
                        {d === 'easy' ? 'سهل' : d === 'normal' ? 'متوسط' : 'صعب'}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* === SCREEN 4: ACTIVE GAMEPLAY HUD === */}
      {screen === 'playing' && hud && (
        <GameHud
          hud={hud}
          layout={engineRef.current?.getActiveLayout()}
          muted={muted}
          onToggleMute={handleToggleMute}
          onResume={() => engineRef.current?.resumeGame()}
          onRestart={() => {
            if (gameMode === 'wow' && activeWowMap) {
              startWowMatch(activeWowMap);
            } else if (gameMode === 'offline') {
              startOfflineNow();
            } else {
              onlineRef.current.disconnect();
              setOnlineRoom(null);
              setScreen('lobby');
            }
          }}
          onLeaveToLobby={() => {
            onlineRef.current.disconnect();
            setOnlineRoom(null);
            setScreen('lobby');
          }}
          onTouchMove={(dx, dy) => engineRef.current?.setTouchMove(dx, dy)}
          onTouchLook={(dx, dy) => engineRef.current?.setTouchLook(dx, dy)}
          onFireHeld={(held) => engineRef.current?.setFireHeld(held)}
          onToggleAds={() => engineRef.current?.toggleAds()}
          onReload={() => engineRef.current?.triggerReload()}
          onHeal={() => engineRef.current?.triggerHeal()}
          onJump={() => engineRef.current?.triggerJump()}
          onToggleCrouch={() => engineRef.current?.toggleCrouch()}
          onSwitchSlot={(slot) => engineRef.current?.switchSlot(slot)}
        />
      )}

      {/* === SCREEN 5: MATCH RESULTS === */}
      {screen === 'results' && matchResult && (
        <div
          data-ui-interactive="true"
          className="fixed inset-0 z-30 bg-black/75 flex items-center justify-center p-4"
        >
          <div className="tac-clip w-full max-w-md bg-[#11171e] border-2 border-[#f5a623] p-5 text-center shadow-2xl">
            <div className="flex justify-center mb-1.5">
              {matchResult.won ? (
                <Trophy className="w-11 h-11 text-[#ffd166]" />
              ) : (
                <Crosshair className="w-11 h-11 text-[#ef4444]" />
              )}
            </div>
            <h2
              className={`text-2xl font-black mb-0.5 ${
                matchResult.won ? 'text-[#ffd166]' : 'text-[#f87171]'
              }`}
            >
              {matchResult.won ? 'نصر ساحق! WINNER #1' : `المركز #${matchResult.placement}`}
            </h2>
            <p className="text-xs text-[#94a3b8] mb-4">
              {matchResult.mapId in MAPS
                ? MAPS[matchResult.mapId as MapId].arabicName
                : matchResult.mapId}{' '}
              ·{' '}
              {matchResult.mode === 'online'
                ? 'مباراة أونلاين'
                : matchResult.mode === 'wow'
                ? 'خريطة WOW'
                : 'مباراة أوفلاين (بوتات)'}{' '}
              · من {matchResult.totalPlayers} مقاتل
            </p>

            <div className="grid grid-cols-3 gap-2 mb-4">
              <div className="bg-[#182029] border border-[#2c3742] p-2">
                <div className="text-[10px] text-[#94a3b8]">القتلى</div>
                <div className="font-tactical font-bold text-lg text-[#f87171]">
                  {matchResult.kills}
                </div>
              </div>
              <div className="bg-[#182029] border border-[#2c3742] p-2">
                <div className="text-[10px] text-[#94a3b8]">الضرر</div>
                <div className="font-tactical font-bold text-lg text-[#ffd166]">
                  {matchResult.damage}
                </div>
              </div>
              <div className="bg-[#182029] border border-[#2c3742] p-2">
                <div className="text-[10px] text-[#94a3b8]">البقاء</div>
                <div className="font-tactical font-bold text-lg text-[#38bdf8]">
                  {matchResult.survivedSec}s
                </div>
              </div>
            </div>

            <div className="flex items-center justify-center gap-4 mb-4 text-xs font-tactical font-bold">
              <span className="flex items-center gap-1 text-[#38bdf8]">
                <Award className="w-4 h-4" /> +{matchResult.xpEarned} XP
              </span>
              <span className="flex items-center gap-1 text-[#ffd166]">
                <Coins className="w-4 h-4" /> +{matchResult.coinsEarned} عملة
              </span>
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => {
                  if (matchResult.mode === 'wow' && activeWowMap) {
                    startWowMatch(activeWowMap);
                  } else if (matchResult.mode === 'offline') {
                    startOfflineNow();
                  } else {
                    setScreen('lobby');
                  }
                }}
                className="tac-clip-sm flex-1 py-2.5 bg-[#f5a623] hover:bg-[#ffd166] text-[#0d1115] font-black text-sm cursor-pointer"
              >
                {matchResult.mode === 'online' ? 'مباراة جديدة' : 'العب مجدداً'}
              </button>
              <button
                onClick={() => setScreen('lobby')}
                className="tac-clip-sm flex-1 py-2.5 bg-[#1d2630] hover:bg-[#273340] border border-[#3a4958] text-[#f4efe4] font-bold text-sm cursor-pointer"
              >
                العودة للوبي
              </button>
            </div>
          </div>
        </div>
      )}

      {/* === MODALS === */}
      {statsModal && profile && (
        <StatsModal
          profile={profile}
          initialTab={statsModal}
          onProfileUpdate={(next) => setProfile(next)}
          onClose={() => setStatsModal(null)}
        />
      )}

      {mapModalOpen && (
        <MapSelectModal
          selectedMapId={selectedMapId}
          onSelectMap={(id) => {
            setActiveWowMap(null);
            setSelectedMapId(id);
            if (gameMode === 'wow') setGameMode('offline');
          }}
          onOpenWow={() => setWowModalOpen(true)}
          onClose={() => setMapModalOpen(false)}
        />
      )}

      {wowModalOpen && profile && (
        <WowModal
          profile={profile}
          onPlayWowMap={(m) => startWowMatch(m)}
          onClose={() => setWowModalOpen(false)}
        />
      )}

      {promoModalOpen && profile && (
        <PromoModal
          profile={profile}
          onProfileUpdate={(next) => setProfile(next)}
          onClose={() => setPromoModalOpen(false)}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppInner />
    </ErrorBoundary>
  );
}
