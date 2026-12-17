import { useEffect, useRef, useState } from 'react';
import { Camera, Keyboard, Mic, Settings, Volume2, X } from 'lucide-react';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import type { MediaSettingsState, SettingsTab } from '../../types/auth';

interface DeviceSettingsModalProps {
  open: boolean;
  initialTab: SettingsTab;
  settings: MediaSettingsState;
  onUpdateSettings: (patch: Partial<MediaSettingsState>) => void;
  onClose: () => void;
}

const MODULES: Array<{ id: SettingsTab; label: string; icon: typeof Mic; description: string }> = [
  {
    id: 'mic',
    label: 'Micrófono',
    icon: Mic,
    description: 'Dispositivo de entrada, volumen y supresión de ruido',
  },
  {
    id: 'camera',
    label: 'Cámara',
    icon: Camera,
    description: 'Dispositivo de video y calidad de transmisión HD',
  },
  {
    id: 'sound',
    label: 'Sonido',
    icon: Volume2,
    description: 'Salida de audio, volumen general y silencio local',
  },
  {
    id: 'general',
    label: 'Configuración',
    icon: Settings,
    description: 'Preferencias generales de la aplicación y accesibilidad',
  },
];

export default function DeviceSettingsModal({
  open,
  initialTab,
  settings,
  onUpdateSettings,
  onClose,
}: DeviceSettingsModalProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useFocusTrap(dialogRef, open, onClose);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab, open]);

  useEffect(() => {
    if (!open) return;

    if (navigator.mediaDevices?.enumerateDevices) {
      navigator.mediaDevices
        .enumerateDevices()
        .then((list) => setDevices(list))
        .catch(() => {});
    }
  }, [open]);

  if (!open) return null;

  const audioInputs = devices.filter((d) => d.kind === 'audioinput');
  const videoInputs = devices.filter((d) => d.kind === 'videoinput');
  const audioOutputs = devices.filter((d) => d.kind === 'audiooutput');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        ref={dialogRef}
        className="relative z-10 w-full max-w-[680px] rounded-[14px] bg-[#252830] border border-white/[0.12] shadow-[0_28px_80px_rgba(0,0,0,0.75)] overflow-hidden grid grid-cols-1 sm:grid-cols-[200px_1fr] animate-form-fade"
      >
        {/* Left Modules Navigation */}
        <nav
          aria-label="Módulos de configuración"
          className="bg-[#1b1e25] border-b sm:border-b-0 sm:border-r border-white/[0.08] p-3.5 space-y-1"
        >
          <p
            id="settings-modal-title"
            className="px-2 pb-2 text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#8f9ef0]"
          >
            Módulos de ajustes
          </p>
          {MODULES.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`w-full px-3 py-2.5 rounded-[7px] flex items-center gap-2.5 text-[12.5px] font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-[#5865f2] text-white'
                    : 'text-slate-300 hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right Module Content */}
        <div className="p-5 sm:p-6 flex flex-col justify-between min-h-[340px]">
          <div>
            <div className="flex items-start justify-between gap-2 pb-4 border-b border-white/[0.08]">
              <div>
                <h2 className="text-[18px] font-bold text-white">
                  {MODULES.find((m) => m.id === activeTab)?.label}
                </h2>
                <p className="text-[12px] text-[#9ea3b0] mt-0.5">
                  {MODULES.find((m) => m.id === activeTab)?.description}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar configuración"
                className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/[0.08] cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {activeTab === 'mic' && (
              <div className="mt-5 space-y-4">
                <div>
                  <label
                    htmlFor="select-mic"
                    className="block text-[11px] font-bold uppercase tracking-[0.06em] text-[#c2c7d4]"
                  >
                    Dispositivo de entrada
                  </label>
                  <select
                    id="select-mic"
                    value={settings.selectedMicId}
                    onChange={(e) => onUpdateSettings({ selectedMicId: e.target.value })}
                    className="w-full mt-1.5 h-[38px] rounded-[5px] bg-[#1a1c22] border border-white/[0.1] px-3 text-[12.5px] text-white focus:border-[#5865f2] focus:outline-none"
                  >
                    <option value="default">Micrófono predeterminado del sistema</option>
                    {audioInputs.map((d, idx) => (
                      <option key={d.deviceId || idx} value={d.deviceId}>
                        {d.label || `Micrófono ${idx + 1}`}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="flex items-center justify-between text-[12px]">
                    <label htmlFor="range-mic-vol" className="font-semibold text-slate-200">
                      Volumen del micrófono
                    </label>
                    <span className="font-mono text-[#8f9ef0]">{settings.micVolume}%</span>
                  </div>
                  <input
                    id="range-mic-vol"
                    type="range"
                    min={0}
                    max={100}
                    value={settings.micVolume}
                    onChange={(e) => onUpdateSettings({ micVolume: Number(e.target.value) })}
                    className="w-full mt-2 accent-[#5865f2] cursor-pointer"
                  />
                </div>

                <label className="flex items-center justify-between rounded-[8px] bg-[#1c1f27] border border-white/[0.07] px-3.5 py-2.5 cursor-pointer">
                  <span className="text-[12.5px] text-slate-200">Supresión de ruido ambiental</span>
                  <input
                    type="checkbox"
                    checked={settings.noiseSuppression}
                    onChange={(e) => onUpdateSettings({ noiseSuppression: e.target.checked })}
                    className="w-4 h-4 accent-[#5865f2]"
                  />
                </label>

                <label className="flex items-center justify-between rounded-[8px] bg-[#1c1f27] border border-white/[0.07] px-3.5 py-2.5 cursor-pointer">
                  <span className="text-[12.5px] text-slate-200">Cancelación de eco</span>
                  <input
                    type="checkbox"
                    checked={settings.echoCancellation}
                    onChange={(e) => onUpdateSettings({ echoCancellation: e.target.checked })}
                    className="w-4 h-4 accent-[#5865f2]"
                  />
                </label>
              </div>
            )}

            {activeTab === 'camera' && (
              <div className="mt-5 space-y-4">
                <div>
                  <label
                    htmlFor="select-cam"
                    className="block text-[11px] font-bold uppercase tracking-[0.06em] text-[#c2c7d4]"
                  >
                    Dispositivo de cámara
                  </label>
                  <select
                    id="select-cam"
                    value={settings.selectedCamId}
                    onChange={(e) => onUpdateSettings({ selectedCamId: e.target.value })}
                    className="w-full mt-1.5 h-[38px] rounded-[5px] bg-[#1a1c22] border border-white/[0.1] px-3 text-[12.5px] text-white focus:border-[#5865f2] focus:outline-none"
                  >
                    <option value="default">Cámara predeterminada del sistema</option>
                    {videoInputs.map((d, idx) => (
                      <option key={d.deviceId || idx} value={d.deviceId}>
                        {d.label || `Cámara ${idx + 1}`}
                      </option>
                    ))}
                  </select>
                </div>

                <label className="flex items-center justify-between rounded-[8px] bg-[#1c1f27] border border-white/[0.07] px-3.5 py-2.5 cursor-pointer">
                  <span className="text-[12.5px] text-slate-200">Video fluido en HD (720p)</span>
                  <input
                    type="checkbox"
                    checked={settings.hdVideo}
                    onChange={(e) => onUpdateSettings({ hdVideo: e.target.checked })}
                    className="w-4 h-4 accent-[#5865f2]"
                  />
                </label>

                <label className="flex items-center justify-between rounded-[8px] bg-[#1c1f27] border border-white/[0.07] px-3.5 py-2.5 cursor-pointer">
                  <span className="text-[12.5px] text-slate-200">Cámara encendida en la sala</span>
                  <input
                    type="checkbox"
                    checked={settings.camEnabled}
                    onChange={(e) => onUpdateSettings({ camEnabled: e.target.checked })}
                    className="w-4 h-4 accent-[#5865f2]"
                  />
                </label>
              </div>
            )}

            {activeTab === 'sound' && (
              <div className="mt-5 space-y-4">
                <div>
                  <label
                    htmlFor="select-speaker"
                    className="block text-[11px] font-bold uppercase tracking-[0.06em] text-[#c2c7d4]"
                  >
                    Dispositivo de salida (altavoces / audífonos)
                  </label>
                  <select
                    id="select-speaker"
                    value={settings.selectedSpeakerId}
                    onChange={(e) => onUpdateSettings({ selectedSpeakerId: e.target.value })}
                    className="w-full mt-1.5 h-[38px] rounded-[5px] bg-[#1a1c22] border border-white/[0.1] px-3 text-[12.5px] text-white focus:border-[#5865f2] focus:outline-none"
                  >
                    <option value="default">Salida de audio predeterminada</option>
                    {audioOutputs.map((d, idx) => (
                      <option key={d.deviceId || idx} value={d.deviceId}>
                        {d.label || `Altavoz ${idx + 1}`}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="flex items-center justify-between text-[12px]">
                    <label htmlFor="range-out-vol" className="font-semibold text-slate-200">
                      Volumen general de la reunión
                    </label>
                    <span className="font-mono text-[#8f9ef0]">{settings.outputVolume}%</span>
                  </div>
                  <input
                    id="range-out-vol"
                    type="range"
                    min={0}
                    max={100}
                    value={settings.outputVolume}
                    onChange={(e) => onUpdateSettings({ outputVolume: Number(e.target.value) })}
                    className="w-full mt-2 accent-[#5865f2] cursor-pointer"
                  />
                </div>

                <label className="flex items-center justify-between rounded-[8px] bg-[#1c1f27] border border-white/[0.07] px-3.5 py-2.5 cursor-pointer">
                  <span className="text-[12.5px] text-slate-200">Audio de salida habilitado</span>
                  <input
                    type="checkbox"
                    checked={settings.soundEnabled}
                    onChange={(e) => onUpdateSettings({ soundEnabled: e.target.checked })}
                    className="w-4 h-4 accent-[#5865f2]"
                  />
                </label>
              </div>
            )}

            {activeTab === 'general' && (
              <div className="mt-5 space-y-3 text-[12.5px] text-slate-200">
                <div className="rounded-[8px] bg-[#1c1f27] border border-white/[0.07] p-3.5">
                  <p className="font-semibold text-white flex items-center gap-2">
                    <Keyboard className="w-4 h-4 text-[#5a9bff]" aria-hidden="true" />
                    <span>Atajos de teclado para T2 y T3 (compatibles con NVDA/JAWS)</span>
                  </p>
                  <ul className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11.5px] text-slate-300 list-none p-0 m-0">
                    <li><kbd className="px-1.5 py-0.5 rounded bg-white/10 text-white font-mono">Alt + M</kbd> Silenciar / activar micrófono</li>
                    <li><kbd className="px-1.5 py-0.5 rounded bg-white/10 text-white font-mono">Alt + V</kbd> Encender / apagar cámara</li>
                    <li><kbd className="px-1.5 py-0.5 rounded bg-white/10 text-white font-mono">Alt + S</kbd> Silenciar / activar sonido</li>
                    <li><kbd className="px-1.5 py-0.5 rounded bg-white/10 text-white font-mono">Alt + C</kbd> Abrir / cerrar chat</li>
                    <li><kbd className="px-1.5 py-0.5 rounded bg-white/10 text-white font-mono">Alt + L</kbd> Salir de la reunión</li>
                    <li><kbd className="px-1.5 py-0.5 rounded bg-white/10 text-white font-mono">Esc</kbd> Cerrar menús y modales</li>
                  </ul>
                </div>
                <div className="rounded-[8px] bg-[#1c1f27] border border-white/[0.07] p-3.5">
                  <p className="font-semibold text-white">Accesibilidad WCAG 2.2 Nivel AA</p>
                  <p className="mt-1 text-[11.5px] text-slate-300">
                    Trampas de foco en modales, anuncios de voz automáticos en regiones ARIA live,
                    contraste ≥ 4.5:1 y objetivos táctiles ≥ 24×24 px.
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="mt-6 flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-4 h-[38px] rounded-[6px] bg-[#5865f2] hover:bg-[#4c58db] text-[12.5px] font-semibold text-white transition cursor-pointer"
            >
              Listo
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
