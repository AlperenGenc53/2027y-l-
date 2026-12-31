import { useCallback, useEffect, useState } from 'react';
import { MISSIONS, MissionMeta, Screen } from './data/gameData';
import {
  SavedProgress,
  clearProgress,
  isMissionUnlocked,
  loadProgress,
  saveProgress,
} from './utils/storage';
import { sound } from './utils/sound';
import { StarfieldCanvas } from './components/StarfieldCanvas';
import { LoadingScreen } from './components/LoadingScreen';
import { HeroLanding } from './components/HeroLanding';
import { MissionHub } from './components/MissionHub';
import { MissionHeader } from './components/MissionHeader';
import { MissionCompleteModal } from './components/MissionCompleteModal';
import { SettingsModal } from './components/SettingsModal';
import { FinalCelebration } from './components/FinalCelebration';
import { LiliumGarden } from './games/LiliumGarden';
import { RhythmGame } from './games/RhythmGame';
import { MysteryBoxes } from './games/MysteryBoxes';
import { BalloonPop } from './games/BalloonPop';
import { MysteryDoors } from './games/MysteryDoors';
import { MemoryCards } from './games/MemoryCards';
import { FinalVault } from './games/FinalVault';

export default function App() {
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState<SavedProgress>(() => loadProgress());
  const [screen, setScreen] = useState<Screen>('landing');
  const [activeMissionId, setActiveMissionId] = useState<number>(1);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [completedModal, setCompletedModal] = useState<{
    mission: MissionMeta;
    isFirstClear: boolean;
  } | null>(null);

  // Sync audio engine with persisted preference & volume
  useEffect(() => {
    sound.setEnabled(progress.soundEnabled);
    sound.setVolume(progress.volume);
  }, [progress.soundEnabled, progress.volume]);

  // Brief loading curtain on initial mount
  useEffect(() => {
    const id = window.setTimeout(() => setLoading(false), 750);
    return () => window.clearTimeout(id);
  }, []);

  const persistUpdate = useCallback((updater: (prev: SavedProgress) => SavedProgress) => {
    setProgress((prev) => {
      const next = updater(prev);
      saveProgress(next);
      return next;
    });
  }, []);

  const handleToggleSound = useCallback(() => {
    sound.unlock();
    persistUpdate((prev) => {
      const nextVal = !prev.soundEnabled;
      sound.setEnabled(nextVal);
      if (nextVal) sound.click();
      return { ...prev, soundEnabled: nextVal };
    });
  }, [persistUpdate]);

  const handleVolumeChange = useCallback(
    (vol: number) => {
      const clamped = Math.max(0, Math.min(1, vol));
      sound.setVolume(clamped);
      if (clamped > 0 && !progress.soundEnabled) {
        sound.setEnabled(true);
      }
      persistUpdate((prev) => ({
        ...prev,
        volume: clamped,
        soundEnabled: clamped > 0 ? true : prev.soundEnabled,
      }));
    },
    [persistUpdate, progress.soundEnabled]
  );

  const handleStartFromLanding = () => {
    setScreen('hub');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectMission = (missionId: number) => {
    if (!isMissionUnlocked(missionId, progress.completedMissions)) return;
    setActiveMissionId(missionId);
    setScreen('mission');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCompleteMission = useCallback(
    (missionId: number, extra?: { rhythmScore?: number; balloonScore?: number; memoryMoves?: number }) => {
      const mission = MISSIONS.find((m) => m.id === missionId);
      if (!mission) return;

      const isFirstClear = !progress.completedMissions.includes(missionId);

      persistUpdate((prev) => {
        const nextCompleted = prev.completedMissions.includes(missionId)
          ? prev.completedMissions
          : [...prev.completedMissions, missionId].sort((a, b) => a - b);

        // Save hidden digit only once for missions 1..4 (never duplicate on replay)
        const nextDigits =
          missionId >= 1 && missionId <= 4 && !prev.collectedDigitMissions.includes(missionId)
            ? [...prev.collectedDigitMissions, missionId].sort((a, b) => a - b)
            : prev.collectedDigitMissions;

        return {
          ...prev,
          completedMissions: nextCompleted,
          collectedDigitMissions: nextDigits,
          bestRhythmScore:
            extra?.rhythmScore !== undefined
              ? Math.max(prev.bestRhythmScore, extra.rhythmScore)
              : prev.bestRhythmScore,
          bestBalloonScore:
            extra?.balloonScore !== undefined
              ? Math.max(prev.bestBalloonScore, extra.balloonScore)
              : prev.bestBalloonScore,
          bestMemoryMoves:
            extra?.memoryMoves !== undefined
              ? prev.bestMemoryMoves === null
                ? extra.memoryMoves
                : Math.min(prev.bestMemoryMoves, extra.memoryMoves)
              : prev.bestMemoryMoves,
        };
      });

      if (missionId === 7) {
        persistUpdate((prev) => ({ ...prev, finaleSeen: true }));
        setScreen('finale');
        window.scrollTo({ top: 0 });
        return;
      }

      sound.missionComplete();
      setCompletedModal({ mission, isFirstClear });
    },
    [progress.completedMissions, persistUpdate]
  );

  const handleNextAfterModal = () => {
    if (!completedModal) return;
    const nextId = completedModal.mission.id + 1;
    setCompletedModal(null);
    if (nextId <= 7) {
      setActiveMissionId(nextId);
      setScreen('mission');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      setScreen('finale');
      window.scrollTo({ top: 0 });
    }
  };

  const handleResetAll = () => {
    const fresh = clearProgress();
    sound.setEnabled(fresh.soundEnabled);
    setProgress(fresh);
    setSettingsOpen(false);
    setCompletedModal(null);
    setActiveMissionId(1);
    setScreen('landing');
    window.scrollTo({ top: 0 });
  };

  const activeMission = MISSIONS.find((m) => m.id === activeMissionId) ?? MISSIONS[0];

  return (
    <div className="relative min-h-screen w-full bg-[#060e21] text-[#f4f8ff]">
      <LoadingScreen visible={loading} />

      {/* Gentle continuous starfield behind hub & games */}
      {screen !== 'finale' && <StarfieldCanvas density={screen === 'landing' ? 65 : 48} />}

      {screen === 'landing' && (
        <HeroLanding
          completedCount={progress.completedMissions.length}
          onStart={handleStartFromLanding}
          onOpenFinale={() => setScreen('finale')}
        />
      )}

      {screen === 'hub' && (
        <MissionHub
          completedMissions={progress.completedMissions}
          collectedDigitMissions={progress.collectedDigitMissions}
          soundEnabled={progress.soundEnabled}
          onToggleSound={handleToggleSound}
          onSelectMission={handleSelectMission}
          onBackToLanding={() => setScreen('landing')}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenFinale={() => setScreen('finale')}
        />
      )}

      {screen === 'mission' && (
        <div className="relative z-10 flex min-h-screen flex-col">
          <MissionHeader
            missionId={activeMission.id}
            title={activeMission.title}
            completedCount={progress.completedMissions.length}
            soundEnabled={progress.soundEnabled}
            onToggleSound={handleToggleSound}
            onBackToMenu={() => {
              setCompletedModal(null);
              setScreen('hub');
            }}
          />

          <main className="flex flex-1 flex-col justify-center pb-12">
            {activeMissionId === 1 && (
              <LiliumGarden key="m1" onComplete={() => handleCompleteMission(1)} />
            )}
            {activeMissionId === 2 && (
              <RhythmGame
                key="m2"
                volume={progress.soundEnabled ? progress.volume : 0}
                onChangeVolume={handleVolumeChange}
                onComplete={(score) => handleCompleteMission(2, { rhythmScore: score })}
              />
            )}
            {activeMissionId === 3 && (
              <MysteryBoxes key="m3" onComplete={() => handleCompleteMission(3)} />
            )}
            {activeMissionId === 4 && (
              <BalloonPop
                key="m4"
                onComplete={(score) => handleCompleteMission(4, { balloonScore: score })}
              />
            )}
            {activeMissionId === 5 && (
              <MysteryDoors key="m5" onComplete={() => handleCompleteMission(5)} />
            )}
            {activeMissionId === 6 && (
              <MemoryCards
                key="m6"
                onComplete={(moves) => handleCompleteMission(6, { memoryMoves: moves })}
              />
            )}
            {activeMissionId === 7 && (
              <FinalVault
                key="m7"
                collectedDigitMissions={progress.collectedDigitMissions}
                onUnlockSuccess={() => handleCompleteMission(7)}
              />
            )}
          </main>
        </div>
      )}

      {screen === 'finale' && (
        <FinalCelebration
          soundEnabled={progress.soundEnabled}
          onToggleSound={handleToggleSound}
          onBackToMenu={() => setScreen('hub')}
        />
      )}

      {completedModal && (
        <MissionCompleteModal
          mission={completedModal.mission}
          isFirstClear={completedModal.isFirstClear}
          collectedDigitMissions={progress.collectedDigitMissions}
          onNext={handleNextAfterModal}
          onMenu={() => {
            setCompletedModal(null);
            setScreen('hub');
          }}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          progress={progress}
          onToggleSound={handleToggleSound}
          onChangeVolume={handleVolumeChange}
          onResetAll={handleResetAll}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}
