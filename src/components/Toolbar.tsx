'use client';

import React from 'react';
import { 
  MousePointer, 
  Cable as CableIcon, 
  Trash2, 
  Send, 
  RotateCcw, 
  Play, 
  Pause, 
  FastForward, 
  Activity,
  Layers,
  Sparkles,
  Info,
  Calculator
} from 'lucide-react';
import { CanvasMode } from '@/types/network';
import { LAB_PRESETS, LabPreset } from '@/lib/simulation/LabPresets';

interface ToolbarProps {
  mode: CanvasMode;
  setMode: (mode: CanvasMode) => void;
  isSimulating: boolean;
  setIsSimulating: (val: boolean) => void;
  isPaused: boolean;
  setIsPaused: (val: boolean) => void;
  onStepForward: () => void;
  onResetCanvas: () => void;
  onLoadLab: (preset: LabPreset) => void;
  onOpenSubnetCalc: () => void;
  activePacketCount: number;
}

export const Toolbar: React.FC<ToolbarProps> = ({
  mode,
  setMode,
  isSimulating,
  setIsSimulating,
  isPaused,
  setIsPaused,
  onStepForward,
  onResetCanvas,
  onLoadLab,
  onOpenSubnetCalc,
  activePacketCount
}) => {
  return (
    <header className="h-16 bg-slate-900 border-b border-slate-800 text-slate-100 flex items-center justify-between px-4 select-none shadow-xl z-30 relative">
      {/* Brand & Logo */}
      <div className="flex items-center space-x-3">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center shadow-lg shadow-indigo-500/20">
          <Activity className="w-6 h-6 text-white animate-pulse" />
        </div>
        <div>
          <h1 className="font-bold text-lg leading-tight bg-gradient-to-r from-white via-indigo-200 to-indigo-400 bg-clip-text text-transparent flex items-center gap-2">
            Packet Tracer Web
            <span className="text-[10px] uppercase tracking-widest px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
              v1.0 Pro
            </span>
          </h1>
          <p className="text-xs text-slate-400">Next.js Cisco Network Simulator</p>
        </div>
      </div>

      {/* Lab Selector Dropdown */}
      <div className="flex items-center space-x-2 bg-slate-800/80 px-3 py-1.5 rounded-xl border border-slate-700">
        <Sparkles className="w-4 h-4 text-amber-400" />
        <span className="text-xs font-semibold text-slate-300">Quick Lab:</span>
        <select 
          onChange={(e) => {
            const preset = LAB_PRESETS.find(p => p.id === e.target.value);
            if (preset) onLoadLab(preset);
          }}
          defaultValue=""
          className="bg-slate-900 text-xs text-indigo-300 font-medium rounded-md px-2.5 py-1 border border-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
        >
          <option value="" disabled>-- Select Preset Scenario --</option>
          {LAB_PRESETS.map(preset => (
            <option key={preset.id} value={preset.id}>
              {preset.name}
            </option>
          ))}
        </select>
      </div>

      {/* Subnet Calculator Button */}
      <button
        onClick={onOpenSubnetCalc}
        className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-indigo-300 border border-slate-700 text-xs font-semibold transition-all"
        title="Open Subnet Calculator Utility"
      >
        <Calculator className="w-4 h-4 text-indigo-400" />
        <span>Subnet Calc</span>
      </button>

      {/* Interactive Tool Buttons */}
      <div className="flex items-center space-x-1.5 bg-slate-950 p-1.5 rounded-2xl border border-slate-800 shadow-inner">
        <button
          onClick={() => setMode('select')}
          className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-all ${
            mode === 'select' 
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30' 
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
          }`}
          title="Select & Move Devices"
        >
          <MousePointer className="w-4 h-4" />
          <span>Select</span>
        </button>

        <button
          onClick={() => setMode('connect')}
          className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-all ${
            mode === 'connect' 
              ? 'bg-cyan-600 text-white shadow-md shadow-cyan-600/30' 
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
          }`}
          title="Connect Devices with Cable"
        >
          <CableIcon className="w-4 h-4" />
          <span>Connect Cable</span>
        </button>

        <button
          onClick={() => setMode('packet')}
          className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-all ${
            mode === 'packet' 
              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30 animate-pulse' 
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
          }`}
          title="Send Simple Ping ICMP Packet"
        >
          <Send className="w-4 h-4" />
          <span>Add Ping Envelope</span>
        </button>

        <button
          onClick={() => setMode('delete')}
          className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-all ${
            mode === 'delete' 
              ? 'bg-rose-600 text-white shadow-md shadow-rose-600/30' 
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
          }`}
          title="Delete Device or Cable Link"
        >
          <Trash2 className="w-4 h-4" />
          <span>Delete</span>
        </button>
      </div>

      {/* Realtime vs Simulation Mode Controls */}
      <div className="flex items-center space-x-3">
        <div className="flex items-center bg-slate-950 p-1.5 rounded-2xl border border-slate-800">
          <button
            onClick={() => {
              setIsSimulating(!isSimulating);
              if (!isSimulating) setIsPaused(false);
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
              isSimulating 
                ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/30' 
                : 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
            }`}
          >
            {isSimulating ? 'SIMULATION MODE' : 'REALTIME MODE'}
          </button>

          {isSimulating && (
            <div className="flex items-center space-x-1 ml-2 border-l border-slate-800 pl-2">
              <button
                onClick={() => setIsPaused(!isPaused)}
                className="p-1.5 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white"
                title={isPaused ? 'Play Simulation' : 'Pause Simulation'}
              >
                {isPaused ? <Play className="w-4 h-4 text-emerald-400" /> : <Pause className="w-4 h-4 text-amber-400" />}
              </button>
              <button
                onClick={onStepForward}
                className="p-1.5 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white"
                title="Step Forward (1 Frame)"
              >
                <FastForward className="w-4 h-4 text-cyan-400" />
              </button>
            </div>
          )}
        </div>

        {/* Clear Button */}
        <button
          onClick={onResetCanvas}
          className="p-2 rounded-xl text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 border border-slate-800 hover:border-rose-500/30 transition-all"
          title="Clear Topology Canvas"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
