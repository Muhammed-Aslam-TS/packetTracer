'use client';

import React, { useState } from 'react';
import { X, Calculator, Hash, Server, Shield, Network, Split, Layers, Copy, Check } from 'lucide-react';
import { calculateSubnet, divideSubnetNetwork, cidrToMask } from '@/lib/simulation/ipUtils';

interface SubnetCalculatorModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SubnetCalculatorModal: React.FC<SubnetCalculatorModalProps> = ({
  isOpen,
  onClose
}) => {
  const [activeTab, setActiveTab] = useState<'calculator' | 'divider'>('calculator');

  // Single Subnet Calc States
  const [ipInput, setIpInput] = useState('192.168.1.1');
  const [cidrInput, setCidrInput] = useState<number>(24);

  // Subnet Divider States
  const [baseIp, setBaseIp] = useState('192.168.1.0');
  const [baseCidr, setBaseCidr] = useState<number>(24);
  const [targetCidr, setTargetCidr] = useState<number>(26);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  if (!isOpen) return null;

  const singleResult = calculateSubnet(ipInput, cidrInput);

  // Divider Calculations
  const effectiveTargetCidr = targetCidr > baseCidr ? targetCidr : Math.min(baseCidr + 1, 30);
  const dividedSubnets = divideSubnetNetwork(baseIp, baseCidr, effectiveTargetCidr);
  const totalSubnetsGenerated = Math.pow(2, effectiveTargetCidr - baseCidr);
  const targetSubnetMask = cidrToMask(effectiveTargetCidr);

  const handleCopySubnet = (text: string, index: number) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 select-none">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header with Navigation Tabs */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/80">
          <div className="flex items-center space-x-4">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
              <Calculator className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-100">IP Subnet & Division Suite</h2>
              <p className="text-xs text-slate-400">Cisco IPv4 CIDR Calculator & Subnet Divider</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Switcher Bar */}
        <div className="px-6 pt-3 bg-slate-950/50 border-b border-slate-800 flex space-x-4">
          <button
            onClick={() => setActiveTab('calculator')}
            className={`pb-3 text-xs font-bold flex items-center space-x-2 border-b-2 transition ${
              activeTab === 'calculator'
                ? 'border-indigo-500 text-indigo-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Calculator className="w-4 h-4" />
            <span>Single Subnet Calculator</span>
          </button>

          <button
            onClick={() => setActiveTab('divider')}
            className={`pb-3 text-xs font-bold flex items-center space-x-2 border-b-2 transition ${
              activeTab === 'divider'
                ? 'border-indigo-500 text-indigo-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Split className="w-4 h-4" />
            <span>Subnet Divider (Subnet Mask Splitter)</span>
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 scrollbar-thin scrollbar-thumb-slate-700 scrollbar-track-slate-900">
          
          {/* TAB 1: Single Subnet Calculator */}
          {activeTab === 'calculator' && (
            <div className="space-y-6">
              <div className="grid grid-cols-3 gap-4">
                <div className="col-span-2 space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300">IP Address</label>
                  <input
                    type="text"
                    value={ipInput}
                    onChange={(e) => setIpInput(e.target.value)}
                    className="w-full bg-slate-950 text-slate-100 border border-slate-800 rounded-xl px-3 py-2 text-sm font-mono focus:outline-none focus:border-indigo-500"
                    placeholder="e.g. 192.168.1.1"
                  />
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
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800/80 space-y-1">
                  <div className="flex items-center space-x-2 text-indigo-400 text-xs font-medium">
                    <Network className="w-3.5 h-3.5" />
                    <span>Network ID</span>
                  </div>
                  <p className="text-sm font-bold font-mono text-slate-100">{singleResult.networkAddress}</p>
                </div>

                <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800/80 space-y-1">
                  <div className="flex items-center space-x-2 text-amber-400 text-xs font-medium">
                    <Shield className="w-3.5 h-3.5" />
                    <span>Subnet Mask</span>
                  </div>
                  <p className="text-sm font-bold font-mono text-slate-100">{singleResult.subnetMask}</p>
                </div>

                <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800/80 space-y-1">
                  <div className="flex items-center space-x-2 text-rose-400 text-xs font-medium">
                    <Server className="w-3.5 h-3.5" />
                    <span>Broadcast IP</span>
                  </div>
                  <p className="text-sm font-bold font-mono text-slate-100">{singleResult.broadcastAddress}</p>
                </div>

                <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800/80 space-y-1">
                  <div className="flex items-center space-x-2 text-emerald-400 text-xs font-medium">
                    <Hash className="w-3.5 h-3.5" />
                    <span>Wildcard Mask</span>
                  </div>
                  <p className="text-sm font-bold font-mono text-slate-100">{singleResult.wildcardMask}</p>
                </div>
              </div>

              {/* Usable Range & Host Count */}
              <div className="bg-gradient-to-r from-indigo-950/40 via-slate-900 to-purple-950/40 border border-indigo-500/20 rounded-2xl p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Usable IP Host Range:</span>
                  <span className="font-mono text-indigo-300 font-semibold">
                    {singleResult.firstUsableIp} - {singleResult.lastUsableIp}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Usable Host Count:</span>
                  <span className="font-mono text-emerald-400 font-bold">
                    {singleResult.usableHosts.toLocaleString()} hosts
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: Subnet Divider (Mask Splitter) */}
          {activeTab === 'divider' && (
            <div className="space-y-6">
              
              {/* Division Setup Panel */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300">Base Network IP</label>
                  <input
                    type="text"
                    value={baseIp}
                    onChange={(e) => setBaseIp(e.target.value)}
                    className="w-full bg-slate-950 text-slate-100 border border-slate-800 rounded-xl px-3 py-2 text-sm font-mono focus:outline-none focus:border-indigo-500"
                    placeholder="e.g. 192.168.1.0"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300">Original Network Mask</label>
                  <select
                    value={baseCidr}
                    onChange={(e) => {
                      const newBase = Number(e.target.value);
                      setBaseCidr(newBase);
                      if (targetCidr <= newBase) setTargetCidr(Math.min(newBase + 1, 30));
                    }}
                    className="w-full bg-slate-950 text-slate-100 border border-slate-800 rounded-xl px-3 py-2 text-sm font-mono focus:outline-none focus:border-indigo-500 cursor-pointer"
                  >
                    {Array.from({ length: 29 }, (_, i) => i + 1).map((cidr) => (
                      <option key={cidr} value={cidr}>
                        /{cidr} ({cidrToMask(cidr)})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300">Divide Into (New Subnet Mask)</label>
                  <select
                    value={effectiveTargetCidr}
                    onChange={(e) => setTargetCidr(Number(e.target.value))}
                    className="w-full bg-slate-950 text-slate-100 border border-slate-800 rounded-xl px-3 py-2 text-sm font-mono focus:outline-none focus:border-indigo-500 cursor-pointer"
                  >
                    {Array.from({ length: 30 - baseCidr }, (_, i) => baseCidr + i + 1).map((cidr) => {
                      const subnets = Math.pow(2, cidr - baseCidr);
                      const hosts = Math.pow(2, 32 - cidr) - 2;
                      return (
                        <option key={cidr} value={cidr}>
                          /{cidr} - {subnets} Subnets ({hosts > 0 ? hosts : 1} hosts each)
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>

              {/* Subnet Division Summary Cards */}
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800/80 space-y-1 text-center">
                  <span className="text-[11px] font-medium text-slate-400 block">Total Subnets Created</span>
                  <span className="text-lg font-bold font-mono text-indigo-400">{totalSubnetsGenerated}</span>
                </div>

                <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800/80 space-y-1 text-center">
                  <span className="text-[11px] font-medium text-slate-400 block">New Subnet Mask</span>
                  <span className="text-sm font-bold font-mono text-amber-300">{targetSubnetMask}</span>
                </div>

                <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800/80 space-y-1 text-center">
                  <span className="text-[11px] font-medium text-slate-400 block">Usable Hosts / Subnet</span>
                  <span className="text-lg font-bold font-mono text-emerald-400">
                    {dividedSubnets[0]?.usableHosts || 0}
                  </span>
                </div>
              </div>

              {/* Generated Subnets Table */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center space-x-2">
                    <Layers className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Divided Subnet Ranges Breakdown</span>
                  </h3>
                  <span className="text-[11px] text-slate-400 font-mono">
                    Base: {baseIp}/{baseCidr} &rarr; /{effectiveTargetCidr}
                  </span>
                </div>

                <div className="border border-slate-800 rounded-2xl overflow-hidden bg-slate-950">
                  <div className="max-h-60 overflow-y-auto scrollbar-thin scrollbar-thumb-slate-800">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="bg-slate-900 text-slate-400 font-mono sticky top-0 border-b border-slate-800">
                        <tr>
                          <th className="py-2.5 px-3">Subnet #</th>
                          <th className="py-2.5 px-3">Network IP / CIDR</th>
                          <th className="py-2.5 px-3">Usable IP Range</th>
                          <th className="py-2.5 px-3">Broadcast IP</th>
                          <th className="py-2.5 px-3 text-center">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60 font-mono text-slate-200">
                        {dividedSubnets.map((sub, idx) => (
                          <tr key={sub.id} className="hover:bg-slate-900/60 transition">
                            <td className="py-2 px-3 text-indigo-400 font-bold">Subnet #{sub.id}</td>
                            <td className="py-2 px-3 font-semibold text-slate-100">
                              {sub.networkAddress}/{sub.cidrPrefix}
                            </td>
                            <td className="py-2 px-3 text-emerald-400">{sub.usableRange}</td>
                            <td className="py-2 px-3 text-rose-400">{sub.broadcastAddress}</td>
                            <td className="py-2 px-3 text-center">
                              <button
                                onClick={() => handleCopySubnet(`${sub.networkAddress}/${sub.cidrPrefix}`, idx)}
                                className="p-1 rounded bg-slate-800 hover:bg-indigo-600/30 text-slate-300 hover:text-indigo-300 transition"
                                title="Copy Subnet IP"
                              >
                                {copiedIndex === idx ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

            </div>
          )}

        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3 bg-slate-950 border-t border-slate-800 flex justify-between items-center text-xs text-slate-500">
          <span>NetSim Cisco IPv4 Subnet Calculator Suite</span>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl transition-colors"
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
};
