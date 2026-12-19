import React, { useState } from 'react';
import { ExternalLink, MonitorDown, ShieldCheck } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ variant?: 'compact' | 'card' }> = ({ variant = 'compact' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const standaloneUrl = typeof window !== 'undefined' ? window.location.href : '/';
  const inIframe = typeof window !== 'undefined' && window.self !== window.top;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={
          variant === 'card'
            ? 'px-3.5 py-2 text-xs font-semibold rounded-md bg-cyan-500 hover:bg-cyan-400 text-slate-950 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap'
            : 'px-3 py-2 text-xs font-semibold rounded-md border border-cyan-500/50 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap'
        }
      >
        <MonitorDown className="w-3.5 h-3.5" />
        {variant === 'card' ? 'Windows 앱 안전 설치 (PC 보호 경고 없음)' : 'Windows 앱 설치'}
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className={
          variant === 'card'
            ? 'px-3.5 py-2 text-xs font-semibold rounded-md bg-cyan-500 hover:bg-cyan-400 text-slate-950 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap'
            : 'px-3 py-2 text-xs font-semibold rounded-md border border-cyan-500/50 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap'
        }
      >
        <ShieldCheck className="w-3.5 h-3.5" />
        {variant === 'card' ? 'PC 보호 경고 없이 데스크톱 앱 설치' : 'PC 보호 없이 앱 설치'}
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-lg bg-[#131722] border border-slate-700 p-6 space-y-4 text-left shadow-2xl">
            <div className="space-y-1">
              <h3 className="text-base font-semibold text-slate-100">
                Windows의 PC 보호(SmartScreen) 없이 데스크톱 앱 설치하기
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                미서명 EXE 파일을 실행할 때 뜨는 SmartScreen 경고를 피하려면 아래 브라우저 데스크톱 앱(PWA) 설치를 이용하세요. 일반 Windows 프로그램처럼 아이콘과 독립 창으로 실행됩니다.
              </p>
            </div>

            {isIOS ? (
              <p className="text-xs text-slate-300 leading-relaxed bg-[#0B0E14] border border-slate-800 rounded p-3">
                1. Safari 공유 버튼을 누릅니다.
                <br />
                2. 아래로 내려 <strong>홈 화면에 추가</strong>를 선택하세요.
              </p>
            ) : (
              <ol className="space-y-2 text-xs text-slate-300 leading-relaxed bg-[#0B0E14] border border-slate-800 rounded p-3.5 list-decimal pl-7">
                {inIframe && (
                  <li>
                    현재 미리보기 창(iframe) 내부이므로 먼저 아래 <strong>독립 창으로 열기</strong> 버튼을 눌러 Edge 또는 Chrome 새 탭에서 여세요.
                  </li>
                )}
                <li>
                  새 창 주소창 오른쪽의 <strong>앱 설치(모니터+화살표)</strong> 아이콘을 누르거나 브라우저 메뉴(⋮) → <strong>앱 → 이 사이트를 앱으로 설치</strong>를 누르세요.
                </li>
                <li>
                  EXE 파일만 따로 꼭 써야 한다면 내려받은 파일 <strong>우클릭 → 속성 → 차단 해제 체크 → 확인</strong> 후 실행하세요.
                </li>
              </ol>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              {inIframe && (
                <a
                  href={standaloneUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setShowGuide(false)}
                  className="px-3.5 py-2 text-xs font-semibold rounded bg-cyan-500 hover:bg-cyan-400 text-slate-950 transition-colors inline-flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  독립 창으로 열기 (설치 가능)
                </a>
              )}
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="px-3.5 py-2 text-xs font-medium rounded border border-slate-700 bg-[#0B0E14] text-slate-200 hover:border-slate-500 transition-colors"
              >
                닫기
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
