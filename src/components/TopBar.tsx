import React from 'react';
import { AudioSourceMode } from '../types/audio';
import { PWAInstallButton } from './PWAInstallButton';

export type ActiveTab = 'console' | 'calibration' | 'background';

interface TopBarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  sourceMode: AudioSourceMode;
  onToggleLiveCapture: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  onSelectTab,
  sourceMode,
  onToggleLiveCapture,
}) => {
  const isLive = sourceMode === 'display_audio' || sourceMode === 'mic_loopback';

  const navItems: { id: ActiveTab; label: string }[] = [
    { id: 'console', label: '발소리 증폭 콘솔' },
    { id: 'calibration', label: '360° 방향 인식 보정' },
    { id: 'background', label: '백그라운드 저지연 연결' },
  ];

  return (
    <header className="w-full border-b border-slate-800/90 bg-[#0B0E14]/95 backdrop-blur-sm sticky top-0 z-30">
      <div className="max-w-[1380px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('console')}
          className="text-lg font-bold tracking-tight text-slate-50 whitespace-nowrap shrink-0 hover:text-cyan-300 transition-colors focus-visible:outline-2 focus-visible:outline-cyan-400 rounded-sm"
        >
          SonarPlay Pro
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav className="flex items-center gap-6 overflow-x-auto" aria-label="주요 메뉴">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`py-1.5 text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors focus-visible:outline-2 focus-visible:outline-cyan-400 ${
                  active
                    ? 'text-cyan-300 border-cyan-400'
                    : 'text-slate-400 border-transparent hover:text-slate-100 hover:border-slate-700'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action + Safe App Install */}
        <div className="shrink-0 flex items-center gap-2.5">
          <PWAInstallButton />
          <button
            type="button"
            onClick={onToggleLiveCapture}
            className={`px-4 py-2 text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 ${
              isLive
                ? 'bg-rose-600/90 hover:bg-rose-500 text-white'
                : 'bg-cyan-500 hover:bg-cyan-400 text-slate-950'
            }`}
          >
            {isLive ? '게임 오디오 연결 해제' : '게임 오디오 연결'}
          </button>
        </div>
      </div>
    </header>
  );
};
