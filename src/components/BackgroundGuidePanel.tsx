import React, { useCallback, useEffect, useState } from 'react';
import {
  Archive,
  Check,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  FileText,
  Headphones,
  Radio,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Volume2,
} from 'lucide-react';
import { downloadApoConfig, generateEqualizerApoConfig } from '../audio/epoExporter';
import { AudioSourceMode, DspParams, SonarApoStatus } from '../types/audio';
import { PWAInstallButton } from './PWAInstallButton';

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
  const [apoStatus, setApoStatus] = useState<SonarApoStatus | null>(null);
  const [adminMessage, setAdminMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const apoText = generateEqualizerApoConfig(params);
  const isLive = sourceMode === 'display_audio' || sourceMode === 'mic_loopback';
  const isPolicyBlocked = captureError === 'IFRAME_DISPLAY_CAPTURE_BLOCKED';
  const standaloneAppUrl = typeof window !== 'undefined' ? window.location.href : '/';
  const desktop = typeof window !== 'undefined' ? window.sonarDesktop : undefined;

  const refreshApoStatus = useCallback(async () => {
    if (!desktop) return;
    try {
      const status = await desktop.checkApoStatus();
      setApoStatus(status);
    } catch {
      // ignore desktop bridge probe failure
    }
  }, [desktop]);

  useEffect(() => {
    void refreshApoStatus();
  }, [refreshApoStatus]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(apoText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleApplyAdminDriver = async () => {
    if (!desktop) return;
    const res = await desktop.applyApoDirectly(apoText);
    if (res.ok) {
      if (isLive) {
        onStopCapture();
      }
      setAdminMessage({
        ok: true,
        text: `EqualizerAPO 드라이버(${res.configPath ?? 'config.txt'})에 관리자 권한으로 직접 적용했습니다. 실시간 루프백을 자동 종료하여 이중 소리 없이 0ms대로 작동합니다.`,
      });
      await refreshApoStatus();
    } else {
      setAdminMessage({
        ok: false,
        text: res.error ?? 'EqualizerAPO 경로에 쓰지 못했습니다.',
      });
    }
  };

  const handleRestoreBackup = async () => {
    if (!desktop) return;
    const res = await desktop.restoreApoBackup();
    if (res.ok) {
      setAdminMessage({ ok: true, text: '백업해 둔 기존 EqualizerAPO 설정으로 복원했습니다.' });
    } else {
      setAdminMessage({ ok: false, text: res.error ?? '복원 실패' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#131722] border border-slate-800/90 rounded-lg p-6 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="text-xl font-semibold text-slate-50 tracking-tight">
            모든 PC 게임 백그라운드 동시 실행 &amp; 이중 소리 0% 관리자 적용
          </h1>
          <p className="text-sm text-slate-400 leading-relaxed">
            관리자 권한이 포함된 무설치 EXE 또는 ZIP 패키지를 직접 내려받아 배포·실행하면 이중 소리(메아리) 없이 드라이버 단에서 초저지연으로 작동합니다.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <PWAInstallButton variant="card" />
          <a
            href="./downloads/SonarPlay-Pro-1.0.0-Portable.exe"
            download="SonarPlay-Pro-1.0.0-Portable.exe"
            className="px-3.5 py-2 text-xs font-semibold rounded-md bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Windows 포터블 EXE 받기
          </a>
          <a
            href="./downloads/SonarPlay-Pro-Package.zip"
            download="SonarPlay-Pro-Package.zip"
            className="px-3.5 py-2 text-xs font-semibold rounded-md border border-cyan-500/50 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Archive className="w-3.5 h-3.5" />
            EXE + 설명서 ZIP 받기
          </a>
          <a
            href="./manual.pdf"
            download="SonarPlay-Pro-Manual.pdf"
            className="px-3.5 py-2 text-xs font-semibold rounded-md border border-cyan-500/50 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5" />
            PDF 설명서 다운로드
          </a>
          <a
            href="./manual.html"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-2 text-xs font-medium rounded-md border border-slate-700 bg-[#0B0E14] text-slate-200 hover:border-slate-500 transition-colors whitespace-nowrap"
          >
            웹 설명서 (HTML)
          </a>
        </div>
      </div>

      {!desktop && (
        <div className="bg-[#131722] border border-cyan-500/35 rounded-lg p-5 space-y-3 text-xs text-slate-300">
          <div className="flex items-center gap-2 text-sm font-semibold text-cyan-200">
            <ShieldCheck className="w-4 h-4 text-cyan-400 shrink-0" />
            Windows의 PC 보호(SmartScreen) 및 백신 일시 해제 &amp; 다시 켜기 방법
          </div>
          <p className="leading-relaxed text-slate-400">
            오픈소스 EXE 파일은 첫 실행 시 Windows Defender SmartScreen(&quot;Windows의 PC 보호&quot;) 경고가 뜰 수 있습니다. 아래 3가지 방법 중 하나를 선택하세요.
          </p>
          <ul className="space-y-2 text-slate-300 list-disc pl-5">
            <li>
              <strong>방법 1 (가장 안전 · 권장)</strong>: 내려받은 파일 <strong>우클릭 → [속성] → 하단 &quot;차단 해제(K)&quot; 체크 → [확인]</strong> 후 실행하거나, 경고 창에서 <strong>[추가 정보] → [실행]</strong>을 누르세요. (PowerShell: <code>Unblock-File .\SonarPlay-Pro-1.0.0-Portable.exe</code>)
            </li>
            <li>
              <strong>방법 2 (CMD 관리자 권한으로 SmartScreen 일시 끄기 &amp; 다시 켜기)</strong>:
              <br />
              <span className="text-slate-400">• 일시 끄기: </span><code className="text-cyan-300 select-all">reg add &quot;HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\Explorer&quot; /v &quot;SmartScreenEnabled&quot; /t REG_SZ /d &quot;Off&quot; /f</code>
              <br />
              <span className="text-slate-400">• 다시 켜기(복원): </span><code className="text-emerald-300 select-all">reg add &quot;HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\Explorer&quot; /v &quot;SmartScreenEnabled&quot; /t REG_SZ /d &quot;RequireAdmin&quot; /f</code>
            </li>
            <li>
              <strong>방법 3 (PowerShell 관리자 권한으로 실시간 감시 일시 끄기 &amp; 다시 켜기)</strong>:
              <br />
              <span className="text-slate-400">• 실시간 감시 끄기: </span><code className="text-cyan-300 select-all">Set-MpPreference -DisableRealtimeMonitoring $true</code>
              <br />
              <span className="text-slate-400">• 실시간 감시 다시 켜기(복원): </span><code className="text-emerald-300 select-all">Set-MpPreference -DisableRealtimeMonitoring $false</code>
            </li>
          </ul>
        </div>
      )}

      {sourceMode === 'display_audio' && (
        <div className="bg-amber-950/35 border border-amber-500/50 rounded-lg p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs text-amber-100">
          <div className="flex items-start gap-2.5">
            <Volume2 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="font-semibold text-amber-200">
                소리가 두 번(메아리처럼) 들리나요?
              </div>
              <p className="text-amber-100/85 leading-relaxed">
                Windows 루프백 캡처 중에는 게임 원본 소리와 SonarPlay 증폭 소리가 동시에 재생됩니다. 아래 <strong>관리자 드라이버 직접 적용(EqualizerAPO)</strong>을 누르면 루프백이 자동으로 꺼지고 이중 소리 0% 상태로 전환됩니다.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            {desktop && (
              <button
                type="button"
                onClick={handleApplyAdminDriver}
                className="px-3 py-1.5 text-xs font-semibold rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition-colors"
              >
                드라이버 직접 적용 &amp; 루프백 끄기
              </button>
            )}
            <button
              type="button"
              onClick={onStopCapture}
              className="px-3 py-1.5 text-xs font-semibold rounded border border-amber-500/50 bg-[#0B0E14] text-amber-200 hover:border-amber-300 transition-colors"
            >
              루프백 소리 끄기
            </button>
          </div>
        </div>
      )}

      {desktop && (
        <div className="bg-[#131722] border border-emerald-500/40 rounded-lg p-5 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
              <div>
                <h2 className="text-base font-semibold text-slate-100">
                  Windows 관리자 권한 데스크톱 모드 (이중 소리 0% 제어)
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  권한 상태: {apoStatus?.isAdmin ? '관리자 권한(Admin) 활성' : '일반 권한'} · EqualizerAPO:{' '}
                  {apoStatus?.installed ? '설치 확인됨' : '미설치'} · 가상 케이블(VB-Cable):{' '}
                  {apoStatus?.hasVbCable ? '설치 확인됨' : '미설치'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void desktop.openAppVolume()}
                className="px-3 py-1.5 text-xs font-medium rounded border border-slate-700 bg-[#0B0E14] text-slate-200 hover:border-cyan-400 transition-colors flex items-center gap-1.5"
              >
                <Sliders className="w-3.5 h-3.5 text-cyan-400" />
                앱별 출력 분리 (ms-settings)
              </button>
              <button
                type="button"
                onClick={() => void desktop.openVolumeMixer()}
                className="px-3 py-1.5 text-xs font-medium rounded border border-slate-700 bg-[#0B0E14] text-slate-200 hover:border-cyan-400 transition-colors"
              >
                Windows 볼륨 믹서
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-800/80">
            <button
              type="button"
              onClick={handleApplyAdminDriver}
              className="px-4 py-2 text-xs font-semibold rounded-md bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition-colors"
            >
              관리자 권한으로 오디오 드라이버에 직접 적용 (이중 소리 0% · &lt;1ms)
            </button>

            {apoStatus?.hasBackup && (
              <button
                type="button"
                onClick={handleRestoreBackup}
                className="px-3.5 py-2 text-xs font-medium rounded-md border border-slate-700 bg-[#0B0E14] text-slate-200 hover:border-slate-500 transition-colors flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                원본 오디오 설정 복원
              </button>
            )}

            {apoStatus?.hasConfigurator && (
              <button
                type="button"
                onClick={() => void desktop.openApoConfigurator()}
                className="px-3.5 py-2 text-xs font-medium rounded-md border border-slate-700 bg-[#0B0E14] text-slate-200 hover:border-slate-500 transition-colors"
              >
                EqualizerAPO 장치 선택기 열기
              </button>
            )}

            {!apoStatus?.installed && (
              <button
                type="button"
                onClick={() =>
                  void desktop.openExternalUrl('https://sourceforge.net/projects/equalizerapo/files/latest/download')
                }
                className="px-3.5 py-2 text-xs font-medium rounded-md border border-cyan-500/40 bg-cyan-500/10 text-cyan-200 hover:bg-cyan-500/20 transition-colors"
              >
                EqualizerAPO 무료 설치하기
              </button>
            )}
          </div>

          {adminMessage && (
            <div
              className={`text-xs rounded-md px-3.5 py-2.5 border ${
                adminMessage.ok
                  ? 'bg-emerald-950/35 border-emerald-500/40 text-emerald-200'
                  : 'bg-rose-950/35 border-rose-500/40 text-rose-200'
              }`}
            >
              {adminMessage.text}
            </div>
          )}
        </div>
      )}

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
                  ? 'AI Studio 미리보기 프레임 내부에서는 브라우저가 display-capture 권한을 막습니다. 아래 버튼으로 독립 탭(새 창)에서 열거나 상단의 Windows 관리자 EXE를 내려받아 실행하면 제한 없이 바로 연결됩니다.'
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
                방식 1. 실시간 웹 오디오 DSP &amp; 가상 케이블 분리
              </h2>
              <span className="text-xs font-mono text-cyan-300">Web Audio Interactive</span>
            </div>

            <ol className="space-y-3 text-sm text-slate-300 leading-relaxed">
              <li>
                <span className="font-mono text-cyan-400 mr-2">01.</span>
                <strong>이중 소리 없는 실시간 분리 (권장)</strong>: Windows <strong>앱별 출력 설정</strong>에서 게임 출력을 <code>CABLE Input</code>으로 두고, SonarPlay에서 <strong>가상 케이블 연결</strong>을 누르면 헤드셋으로 증폭 소리만 1번 출력됩니다.
              </li>
              <li>
                <span className="font-mono text-cyan-400 mr-2">02.</span>
                <strong>가상 케이블 없이 테스트할 때</strong>: <strong>독립 창</strong> 또는 <strong>Windows EXE</strong>에서 <strong>시스템/게임 오디오 캡처</strong>를 누르세요 (EXE는 자체 오디오 루프백 피드백을 자동 차단합니다).
              </li>
              <li>
                <span className="font-mono text-cyan-400 mr-2">03.</span>
                전체 화면 게임에서도 백그라운드 절전 방지(<code>backgroundThrottling: false</code>)와 Windows <strong>High 우선순위</strong>로 오디오 스레드가 끊기지 않습니다.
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
                방식 2. Windows 관리자 &lt;1ms 커널 적용 (이중 소리 0%)
              </h2>
              <span className="text-xs font-mono text-emerald-300">EqualizerAPO</span>
            </div>
          </div>

          <div className="p-6 flex-1 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <p className="text-xs text-slate-300 leading-relaxed">
                관리자 권한 EXE에서는 1클릭으로 <code>C:\Program Files\EqualizerAPO\config\config.txt</code>를 직접 덮어쓰며, 기존 설정은 자동 백업됩니다. 별도 재생 스트림을 만들지 않아 <strong>이중 소리(메아리) 현상이 원천적으로 0%</strong>입니다.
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
              {desktop ? (
                <button
                  type="button"
                  onClick={handleApplyAdminDriver}
                  className="py-2.5 px-3 text-xs font-semibold rounded-md bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition-colors flex items-center justify-center gap-1.5"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  관리자 드라이버 직접 적용
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => downloadApoConfig(params)}
                  className="py-2.5 px-3 text-xs font-semibold rounded-md bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition-colors flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  config.txt 다운로드
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
