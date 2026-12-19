import React, { useState } from 'react';
import { Check, Copy, Cpu, Download, ExternalLink, Headphones, Radio, ShieldAlert } from 'lucide-react';
import { downloadApoConfig, generateEqualizerApoConfig } from '../audio/epoExporter';
import { AudioSourceMode, DspParams } from '../types/audio';

const ACOUSTIC_PANEL_IMG = '/src/assets/images/acoustic_chamber_panel_1797688404767.jpg';

interface BackgroundGuidePanelProps {
  params: DspParams;
  sourceMode: AudioSourceMode;
  captureError: string | null;
  onStartSystemCapture: () => void;
  onStartLoopbackCapture: () => void;
  onStopCapture: () => void;
}

export const BackgroundGuidePanel: React.FC<BackgroundGuidePanelProps> = ({
  params,
  sourceMode,
  captureError,
  onStartSystemCapture,
  onStartLoopbackCapture,
  onStopCapture,
}) => {
  const [copied, setCopied] = useState(false);
  const [panelImgFailed, setPanelImgFailed] = useState(false);
  const apoText = generateEqualizerApoConfig(params);
  const isLive = sourceMode === 'display_audio' || sourceMode === 'mic_loopback';
  const isPolicyBlocked = captureError === 'IFRAME_DISPLAY_CAPTURE_BLOCKED';
  const standaloneAppUrl = typeof window !== 'undefined' ? window.location.href : '/';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(apoText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#131722] border border-slate-800/90 rounded-lg p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="text-xl font-semibold text-slate-50 tracking-tight">
            모든 PC 게임 백그라운드 동시 실행 &amp; 초저지연 연결
          </h1>
          <p className="text-sm text-slate-400 leading-relaxed">
            델타 포스, 서든어택, 발로란트, 배틀그라운드, 스팀·넥슨·라이엇 등 어떤 게임이든 창을 최소화한 상태로 실시간 발소리 증폭을 유지할 수 있습니다.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <a
            href="./manual.html"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-2 text-xs font-semibold rounded-md border border-cyan-500/50 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25 transition-colors whitespace-nowrap"
          >
            HTML 사용 설명서 열기
          </a>
          <a
            href="https://github.com/khk229241-art/Sonar/releases/latest"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-2 text-xs font-medium rounded-md border border-slate-700 bg-[#0B0E14] text-slate-200 hover:border-slate-500 transition-colors whitespace-nowrap"
          >
            GitHub Releases EXE
          </a>
        </div>
      </div>

      {captureError && (
        <div className="bg-amber-950/40 border border-amber-500/50 rounded-lg p-5 space-y-3 text-sm text-amber-100">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="font-semibold">
                {isPolicyBlocked
                  ? '미리보기 창(iframe) 보안 정책으로 화면 오디오 직접 캡처가 차단되었습니다'
                  : '오디오 연결 안내'}
              </div>
              <div className="text-xs text-amber-200/90 leading-relaxed">
                {isPolicyBlocked
                  ? 'AI Studio 미리보기 프레임 내부에서는 브라우저가 display-capture 권한을 막습니다. 아래 버튼으로 독립 탭(새 창)에서 열거나 Windows EXE를 실행하면 제한 없이 바로 연결되며, 지금 창에서도 가상 케이블 입력 또는 EqualizerAPO 적용이 가능합니다.'
                  : captureError}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pl-8">
            <a
              href={standaloneAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2 text-xs font-semibold rounded-md bg-cyan-500 hover:bg-cyan-400 text-slate-950 transition-colors inline-flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              새 탭(독립 창)에서 열어 바로 오디오 캡처하기
            </a>
            <button
              type="button"
              onClick={onStartLoopbackCapture}
              className="px-3.5 py-2 text-xs font-semibold rounded-md border border-slate-600 bg-[#0B0E14] text-slate-100 hover:border-cyan-400 transition-colors"
            >
              가상 케이블 / 마이크 루프백 연결 시도
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <div className="bg-[#131722] border border-slate-800/90 rounded-lg p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-100 flex items-center gap-2">
                <Radio className="w-4 h-4 text-cyan-400" />
                방식 1. 실시간 웹 오디오 DSP 백그라운드 구동
              </h2>
              <span className="text-xs font-mono text-cyan-300">Web Audio Interactive</span>
            </div>

            <ol className="space-y-3 text-sm text-slate-300 leading-relaxed">
              <li>
                <span className="font-mono text-cyan-400 mr-2">01.</span>
                <strong>독립 창</strong> 또는 <strong>Windows EXE</strong>에서 <strong>시스템/게임 오디오 캡처</strong>를 누른 뒤 공유 창에서 <strong>전체 화면</strong>을 고르고 <strong>&quot;시스템 오디오 공유&quot;</strong>를 체크하세요.
              </li>
              <li>
                <span className="font-mono text-cyan-400 mr-2">02.</span>
                가상 오디오 케이블(VB-Cable 등)을 쓰는 경우 <strong>가상 케이블 연결</strong>을 누르면 에코 캔슬링이 꺼진 순수 스테레오(AEC OFF)로 연결됩니다.
              </li>
              <li>
                <span className="font-mono text-cyan-400 mr-2">03.</span>
                소리가 두 번 들리지 않게 Windows 볼륨 믹서에서 게임 원본 음량을 줄이거나 가상 케이블로 보낸 뒤, 이 창을 최소화하고 게임을 즐기세요.
              </li>
            </ol>
          </div>

          <div className="space-y-2.5 pt-3 border-t border-slate-800">
            {isLive ? (
              <button
                type="button"
                onClick={onStopCapture}
                className="w-full py-2.5 px-4 text-sm font-semibold rounded-md bg-rose-600 hover:bg-rose-500 text-white transition-colors"
              >
                실시간 캡처 연결 해제 ({sourceMode === 'display_audio' ? '화면 오디오' : '루프백 입력'} 실행 중)
              </button>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={onStartSystemCapture}
                  className="py-2.5 px-4 text-xs font-semibold rounded-md bg-cyan-500 hover:bg-cyan-400 text-slate-950 transition-colors"
                >
                  시스템/게임 오디오 캡처 시작
                </button>
                <button
                  type="button"
                  onClick={onStartLoopbackCapture}
                  className="py-2.5 px-4 text-xs font-semibold rounded-md border border-slate-700 bg-[#0B0E14] text-slate-100 hover:border-cyan-400 transition-colors"
                >
                  가상 케이블 / 라인 입력 연결
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="bg-[#131722] border border-slate-800/90 rounded-lg overflow-hidden flex flex-col justify-between">
          <div className="relative h-28 overflow-hidden border-b border-slate-800">
            {!panelImgFailed ? (
              <img
                src={ACOUSTIC_PANEL_IMG}
                alt="정밀 어쿠스틱 오디오 콘솔 하드웨어"
                referrerPolicy="no-referrer"
                onError={() => setPanelImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-r from-slate-900 to-cyan-950/40 flex items-center justify-center">
                <Cpu className="w-8 h-8 text-cyan-500/40" />
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#131722] via-[#131722]/65 to-transparent" />
            <div className="absolute bottom-3 left-5 right-5 flex items-center justify-between">
              <h2 className="text-base font-semibold text-white flex items-center gap-2">
                <Headphones className="w-4 h-4 text-emerald-400" />
                방식 2. Windows 시스템 전역 &lt;1ms 커널 적용
              </h2>
              <span className="text-xs font-mono text-emerald-300">EqualizerAPO</span>
            </div>
          </div>

          <div className="p-6 flex-1 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <p className="text-xs text-slate-300 leading-relaxed">
                서든어택·델타포스·발로란트처럼 1ms 반응 속도가 중요한 게임에서는 방금 맞춘 EQ와 귓바퀴 단서·좌우 밸런스 값을 EqualizerAPO <code className="text-cyan-300">config.txt</code>로 저장해 Windows 드라이버 단에서 지연 없이 적용하세요.
              </p>

              <pre className="bg-[#080B10] border border-slate-800 rounded-md p-3 text-[11px] font-mono text-slate-300 overflow-x-auto max-h-44 leading-relaxed">
                {apoText}
              </pre>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={handleCopy}
                className="py-2.5 px-3 text-xs font-medium rounded-md border border-slate-700 bg-[#0B0E14] text-slate-200 hover:border-slate-500 transition-colors flex items-center justify-center gap-1.5"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copied ? '복사 완료' : '설정 코드 복사'}
              </button>
              <button
                type="button"
                onClick={() => downloadApoConfig(params)}
                className="py-2.5 px-3 text-xs font-semibold rounded-md bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition-colors flex items-center justify-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                config.txt 다운로드
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
