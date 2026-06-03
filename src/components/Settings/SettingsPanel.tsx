import { useState } from 'react';
import { getLLMConfig, setLLMConfig } from '../../engine/llm';
import {
  isMuted,
  setMuted,
  getSFXVolume,
  setSFXVolume,
  isBGMMuted,
  setBGMMuted,
  getBGMVolume,
  setBGMVolume,
} from '../../audio/soundManager';

interface Props {
  onClose: () => void;
}

export function SettingsPanel({ onClose }: Props) {
  const config = getLLMConfig();
  const [endpoint, setEndpoint] = useState(config.endpoint);
  const [apiKey, setApiKey] = useState(config.apiKey);
  const [model, setModel] = useState(config.model);

  const [muted, setMutedState] = useState(isMuted());
  const [sfxVol, setSfxVol] = useState(getSFXVolume());
  const [bgmMuted, setBgmMutedState] = useState(isBGMMuted());
  const [bgmVol, setBgmVol] = useState(getBGMVolume());

  const handleSave = () => {
    setLLMConfig({ endpoint, apiKey, model });
    setMuted(muted);
    setSFXVolume(sfxVol);
    setBGMMuted(bgmMuted);
    setBGMVolume(bgmVol);
    onClose();
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 420 }}>
        <h2>设置</h2>

        {/* --- LLM --- */}
        <h3 style={{ fontSize: 13, color: '#888', marginBottom: 8, marginTop: 16 }}>LLM API</h3>
        <div className="form-group">
          <label>API Endpoint</label>
          <input
            type="text"
            value={endpoint}
            onChange={e => setEndpoint(e.target.value)}
            placeholder="https://api.openai.com/v1"
          />
        </div>
        <div className="form-group">
          <label>API Key</label>
          <input
            type="password"
            value={apiKey}
            onChange={e => setApiKey(e.target.value)}
            placeholder="sk-..."
          />
        </div>
        <div className="form-group">
          <label>Model</label>
          <input
            type="text"
            value={model}
            onChange={e => setModel(e.target.value)}
            placeholder="gpt-4o"
          />
        </div>

        {/* --- Sound --- */}
        <h3 style={{ fontSize: 13, color: '#888', marginBottom: 8, marginTop: 20 }}>音效</h3>

        <div className="form-group" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <label style={{ margin: 0 }}>音效开关</label>
          <button
            className="btn"
            onClick={() => setMutedState(!muted)}
            style={{ fontSize: 11, padding: '3px 14px' }}
          >
            {muted ? '关闭' : '开启'}
          </button>
        </div>

        <div className="form-group">
          <label>音效音量 — {Math.round(sfxVol * 100)}%</label>
          <input
            type="range"
            min="0"
            max="100"
            value={Math.round(sfxVol * 100)}
            onChange={e => setSfxVol(Number(e.target.value) / 100)}
            disabled={muted}
            style={{ width: '100%', accentColor: '#0ff' }}
          />
        </div>

        <div className="form-group" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <label style={{ margin: 0 }}>背景音乐</label>
          <button
            className="btn"
            onClick={() => setBgmMutedState(!bgmMuted)}
            style={{ fontSize: 11, padding: '3px 14px' }}
          >
            {bgmMuted ? '关闭' : '开启'}
          </button>
        </div>

        <div className="form-group">
          <label>背景音乐音量 — {Math.round(bgmVol * 100)}%</label>
          <input
            type="range"
            min="0"
            max="100"
            value={Math.round(bgmVol * 100)}
            onChange={e => setBgmVol(Number(e.target.value) / 100)}
            disabled={bgmMuted || muted}
            style={{ width: '100%', accentColor: '#0ff' }}
          />
        </div>

        <div className="modal-actions">
          <button className="btn" onClick={onClose}>取消</button>
          <button className="btn btn-primary" onClick={handleSave}>保存</button>
        </div>
      </div>
    </div>
  );
}
