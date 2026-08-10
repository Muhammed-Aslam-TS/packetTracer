'use client';

import React, { useState } from 'react';
import { X, Calculator, Hash, Server, Shield, Network } from 'lucide-react';
import { calculateSubnet } from '@/lib/simulation/ipUtils';

interface SubnetCalculatorModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SubnetCalculatorModal: React.FC<SubnetCalculatorModalProps> = ({
  isOpen,
  onClose
}) => {
  const [ipInput, setIpInput] = useState('192.168.1.1');
  const [cidrInput, setCidrInput] = useState<number>(24);

  if (!isOpen) return null;

  const result = calculateSubnet(ipInput, cidrInput);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 select-none">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-xl shadow-2xl overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/50">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
              <Calculator className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-100">IP Subnet Calculator</h2>
              <p className="text-xs text-slate-400">Cisco IPv4 CIDR Subnetting Utility</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Inputs */}
        <div className="p-6 space-y-6">
          <div className="grid grid-cols-3 gap-4">
            <div className="col-span-2 space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">IP Address</label>
              <div className="relative">
                <input
                  type="text"
                  value={ipInput}
                  onChange={(e) => setIpInput(e.target.value)}
                  className="w-full bg-slate-950 text-slate-100 border border-slate-800 rounded-xl px-3 py-2 text-sm font-mono focus:outline-none focus:border-indigo-500"
                  placeholder="e.g. 192.168.1.1"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">CIDR Prefix</label>
              <select
                value={cidrInput}
                onChange={(e) => setCidrInput(Number(e.target.value))}
                className="w-full bg-slate-950 text-slate-100 border border-slate-800 rounded-xl px-3 py-2 text-sm font-mono focus:outline-none focus:border-indigo-500 cursor-pointer"
              >
                {Array.from({ length: 31 }, (_, i) => i + 1).map((cidr) => (
                  <option key={cidr} value={cidr}>
                    /{cidr}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Results Grid */}
          <div className="grid grid-cols-2 gap-3 pt-2">
            <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800/80 space-y-1">
              <div className="flex items-center space-x-2 text-indigo-400 text-xs font-medium">
                <Network className="w-3.5 h-3.5" />
                <span>Network ID</span>
              </div>
              <p className="text-sm font-bold font-mono text-slate-100">{result.networkAddress}</p>
            </div>

            <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800/80 space-y-1">
              <div className="flex items-center space-x-2 text-amber-400 text-xs font-medium">
                <Shield className="w-3.5 h-3.5" />
                <span>Subnet Mask</span>
              </div>
              <p className="text-sm font-bold font-mono text-slate-100">{result.subnetMask}</p>
            </div>

            <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800/80 space-y-1">
              <div className="flex items-center space-x-2 text-rose-400 text-xs font-medium">
                <Server className="w-3.5 h-3.5" />
                <span>Broadcast IP</span>
              </div>
              <p className="text-sm font-bold font-mono text-slate-100">{result.broadcastAddress}</p>
            </div>

            <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800/80 space-y-1">
              <div className="flex items-center space-x-2 text-emerald-400 text-xs font-medium">
                <Hash className="w-3.5 h-3.5" />
                <span>Wildcard Mask</span>
              </div>
              <p className="text-sm font-bold font-mono text-slate-100">{result.wildcardMask}</p>
            </div>
          </div>

          {/* Usable Range & Host Count */}
          <div className="bg-gradient-to-r from-indigo-950/40 via-slate-900 to-purple-950/40 border border-indigo-500/20 rounded-2xl p-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Usable IP Host Range:</span>
              <span className="font-mono text-indigo-300 font-semibold">
                {result.firstUsableIp} - {result.lastUsableIp}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Usable Host Count:</span>
              <span className="font-mono text-emerald-400 font-bold">
                {result.usableHosts.toLocaleString()} hosts
              </span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-slate-950 border-t border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl transition-colors"
          >
            Close Calculator
          </button>
        </div>

      </div>
    </div>
  );
};
