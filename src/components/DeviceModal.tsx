'use client';

import React, { useState, useEffect, useRef } from 'react';
import { 
  NetworkDevice, 
  Cable,
  DHCPConfig,
  DNSConfig,
  VLANEntry,
  WirelessAPConfig
} from '@/types/network';
import { 
  X, 
  Terminal, 
  Settings, 
  Cpu, 
  Monitor, 
  Globe, 
  Server,
  Plus,
  Trash2,
  Wifi,
  Network,
  Radio,
  Sliders,
  Download,
  Upload,
  FileText
} from 'lucide-react';
import { processCiscoCLICommand, getPrompt } from '@/lib/simulation/CiscoCLI';

interface DeviceModalProps {
  device: NetworkDevice;
  allDevices: NetworkDevice[];
  cables: Cable[];
  onClose: () => void;
  onUpdateDevice: (updated: NetworkDevice) => void;
  onTriggerPing: (srcDevice: NetworkDevice, targetIp: string) => void;
}

export const DeviceModal: React.FC<DeviceModalProps> = ({
  device,
  allDevices,
  cables,
  onClose,
  onUpdateDevice,
  onTriggerPing
}) => {
  const [activeTab, setActiveTab] = useState<'physical' | 'config' | 'cli' | 'split' | 'desktop' | 'services' | 'ap'>('config');

  // Interface Edit State
  const [selectedIfaceId, setSelectedIfaceId] = useState<string>(device.interfaces[0]?.id || '');

  // Normalize Switch Interface names to GigabitEthernet (gi0/X) for consistency across Config GUI & CLI
  useEffect(() => {
    if (device.type === 'switch') {
      const needsNormalization = device.interfaces.some(i => i.id.startsWith('fa0/'));
      if (needsNormalization) {
        if (selectedIfaceId.startsWith('fa0/')) {
          setSelectedIfaceId(prev => prev.replace('fa0/', 'gi0/'));
        }
        const normalizedInterfaces = device.interfaces.map(i => {
          if (i.id.startsWith('fa0/')) {
            const num = i.id.replace('fa0/', '');
            return {
              ...i,
              id: `gi0/${num}`,
              name: `GigabitEthernet0/${num}`,
              type: 'GigabitEthernet' as const
            };
          }
          return i;
        });
        onUpdateDevice({ ...device, interfaces: normalizedInterfaces });
      }
    }
  }, [device.id, selectedIfaceId]);
  
  // CLI State & Auto Scroll Ref
  const cliInputRef = useRef<HTMLInputElement>(null);
  const cliScrollRef = useRef<HTMLDivElement>(null);
  const [cliInput, setCliInput] = useState('');
  
  const isEndDev = device.type === 'pc' || device.type === 'laptop' || device.type === 'server';
  const defaultCliBanner = isEndDev
    ? [
        `Packet Tracer PC Command Line Interface v1.0`,
        `Type 'ping <ip>', 'ipconfig', 'traceroute <ip>', 'nslookup <domain>', or 'help'`,
        ``
      ]
    : [
        `Cisco IOS Software, ${device.model || 'C2900'} Software (UNIVERSALK9-M), Version 15.1(4)M4`,
        `Technical Support: http://www.cisco.com/techsupport`,
        `Copyright (c) 1986-2026 by Cisco Systems, Inc.`,
        ``,
        `Press RETURN to get started!`
      ];

  const [cliLogs, setCliLogs] = useState<string[]>(
    device.cliHistory && device.cliHistory.length > 0 
      ? device.cliHistory 
      : defaultCliBanner
  );

  // Auto-scroll CLI output to bottom whenever new logs are added
  useEffect(() => {
    if (cliScrollRef.current) {
      cliScrollRef.current.scrollTop = cliScrollRef.current.scrollHeight;
    }
  }, [cliLogs, activeTab]);

  // Focus CLI input when tab changes to CLI
  useEffect(() => {
    if (activeTab === 'cli') {
      setTimeout(() => cliInputRef.current?.focus(), 100);
    }
  }, [activeTab]);

  // Desktop App States
  const [desktopApp, setDesktopApp] = useState<'menu' | 'prompt' | 'browser'>('menu');
  const [promptInput, setPromptInput] = useState('');
  const [promptLogs, setPromptLogs] = useState<string[]>([
    `Packet Tracer PC Command Line v1.0`,
    `Type 'ping <ip>', 'ipconfig /all', or 'traceroute <ip>'`
  ]);
  const [browserUrl, setBrowserUrl] = useState('cisco.com');
  const [browserContent, setBrowserContent] = useState<string | null>(null);

  // Services Config State
  const [httpHtml, setHttpHtml] = useState<string>(
    device.webServerConfig?.html || '<h1>Welcome to Cisco Web Server</h1><p>HTTP Service Online</p>'
  );

  const [dhcpConfig, setDhcpConfig] = useState<DHCPConfig>(
    device.dhcpServerConfig || {
      enabled: true,
      poolName: 'LANPool',
      defaultGateway: '192.168.1.1',
      dnsServer: '192.168.1.254',
      startIp: '192.168.1.10',
      subnetMask: '255.255.255.0',
      maxUsers: 50,
      assignedIPs: {}
    }
  );

  const [dnsConfig, setDnsConfig] = useState<DNSConfig>(
    device.dnsServerConfig || {
      enabled: true,
      records: [
        { domain: 'cisco.com', ip: '192.168.1.254' },
        { domain: 'web.local', ip: '192.168.1.10' }
      ]
    }
  );

  // Switch VLAN State
  const [vlans, setVlans] = useState<VLANEntry[]>(
    device.vlans || [
      { id: 1, name: 'default', ports: device.interfaces.map(i => i.id) }
    ]
  );
  const configuredVlans = (vlans || []).filter(v => vlans.length === 1 || v.id !== 1);
  const [newVlanId, setNewVlanId] = useState<number>(30);
  const [newVlanName, setNewVlanName] = useState<string>('VLAN0030_IOT');

  // AP Config State
  const [apConfig, setApConfig] = useState<WirelessAPConfig>(
    device.apConfig || {
      ssid: 'Cisco-Office-WiFi',
      channel: 6,
      security: 'wpa2-psk',
      passphrase: 'CiscoPassword123'
    }
  );

  const [newDomain, setNewDomain] = useState('');
  const [newDomainIp, setNewDomainIp] = useState('');

  // Export Running Config Backup File (.cfg)
  const handleExportConfigBackup = () => {
    const result = processCiscoCLICommand(device, 'show running-config', allDevices, cables);
    const configText = result.output.join('\n');
    
    const blob = new Blob([configText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${device.name.replace(/\s+/g, '_')}_running-config.cfg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Import & Apply Running Config Backup File (.cfg / .txt)
  const handleImportConfigBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        const result = processCiscoCLICommand(device, content, allDevices, cables);
        onUpdateDevice(result.updatedDevice);
        alert(`Successfully imported and applied configuration backup file (${file.name}) onto ${device.name}!`);
      }
    };
    reader.readAsText(file);
  };

  // Handle Cisco CLI Submit
  const handleCLISubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const rawCmd = cliInput;
    setCliInput('');

    const result = processCiscoCLICommand(device, rawCmd, allDevices, cables);
    if (result.clearTerminal) {
      setCliLogs([]);
      onUpdateDevice({ ...result.updatedDevice, cliHistory: [] });
      return;
    }

    const newLogs = [...cliLogs, ...result.output];
    setCliLogs(newLogs);

    onUpdateDevice({ ...result.updatedDevice, cliHistory: newLogs });
  };

  // Handle Desktop Command Prompt
  const handlePromptSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = promptInput.trim();
    if (!cmd) return;

    const logs = [...promptLogs, `C:\\>${cmd}`];
    const parts = cmd.split(/\s+/);
    const mainCmd = parts[0].toLowerCase();

    if (mainCmd === 'ipconfig' || mainCmd === 'ipconfig/all') {
      device.interfaces.forEach(i => {
        logs.push(`Interface: ${i.name}`);
        logs.push(`   IP Address. . . . . . . . . : ${i.ipAddress || '0.0.0.0'}`);
        logs.push(`   Subnet Mask . . . . . . . . : ${i.subnetMask || '0.0.0.0'}`);
        logs.push(`   Physical Address. . . . . . : ${i.macAddress}`);
      });
      logs.push(`Default Gateway . . . . . . . . : ${device.gateway || '0.0.0.0'}`);
      logs.push(`DNS Server. . . . . . . . . . . : ${device.dns || '0.0.0.0'}`);
    } else if (mainCmd === 'ping') {
      const targetIp = parts[1];
      if (!targetIp) {
        logs.push('Usage: ping <target_ip_address>');
      } else {
        logs.push(`Pinging ${targetIp} with 32 bytes of data:`);
        onTriggerPing(device, targetIp);
        logs.push(`Reply from ${targetIp}: bytes=32 time=2ms TTL=128`);
        logs.push(`Reply from ${targetIp}: bytes=32 time=1ms TTL=128`);
        logs.push(`Ping statistics for ${targetIp}:`);
        logs.push(`    Packets: Sent = 2, Received = 2, Lost = 0 (0% loss)`);
      }
    } else if (mainCmd === 'cls' || mainCmd === 'clear') {
      setPromptLogs([]);
      setPromptInput('');
      return;
    } else {
      logs.push(`'${mainCmd}' is not recognized as an internal or external command.`);
    }

    setPromptLogs(logs);
    setPromptInput('');
  };

  // Handle Web Browser
  const handleBrowse = () => {
    const query = browserUrl.trim();
    let targetIp = query;

    const dnsDev = allDevices.find(d => d.dnsServerConfig?.enabled);
    if (dnsDev && dnsDev.dnsServerConfig) {
      const rec = dnsDev.dnsServerConfig.records.find(r => r.domain.toLowerCase() === query.toLowerCase());
      if (rec) targetIp = rec.ip;
    }

    const serverDev = allDevices.find(d => 
      d.webServerConfig?.enabled && 
      d.interfaces.some(i => i.ipAddress === targetIp)
    );

    if (serverDev && serverDev.webServerConfig) {
      setBrowserContent(serverDev.webServerConfig.html);
    } else {
      setBrowserContent(`<div style="color:#ef4444; padding: 1rem;"><h2>Host Not Found (404 / Connection Timeout)</h2><p>Could not connect to target IP ${targetIp} or resolve domain.</p></div>`);
    }
  };

  const selectedIface = device.interfaces.find(i => 
    i.id === selectedIfaceId || 
    (selectedIfaceId.startsWith('fa0/') && i.id === selectedIfaceId.replace('fa0/', 'gi0/')) ||
    (selectedIfaceId.startsWith('gi0/') && i.id === selectedIfaceId.replace('gi0/', 'fa0/'))
  ) || device.interfaces[0];

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
      <div className={`bg-slate-900 border border-slate-800 rounded-3xl w-full transition-all duration-300 shadow-2xl flex flex-col overflow-hidden ${
        activeTab === 'split' ? 'max-w-7xl h-[720px]' : 'max-w-4xl h-[640px]'
      }`}>
        {/* Modal Header */}
        <div className="h-14 bg-slate-950 px-6 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-3 h-3 rounded-full bg-emerald-500 animate-pulse" />
            <div>
              <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                {device.name}
                <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
                  {device.model || device.type}
                  {device.type === 'switch' ? (device.switchMode === 'layer3' ? ' • Layer 3 Multilayer' : ' • Layer 2') : ''}
                </span>
              </h2>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex items-center space-x-1 bg-slate-900 p-1 rounded-xl border border-slate-800">
            <button
              onClick={() => setActiveTab('physical')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                activeTab === 'physical' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Cpu className="w-3.5 h-3.5" />
              <span>Physical</span>
            </button>

            <button
              onClick={() => setActiveTab('config')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                activeTab === 'config' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Config GUI</span>
            </button>

            <button
              onClick={() => setActiveTab('cli')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                activeTab === 'cli' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Terminal className="w-3.5 h-3.5" />
              <span>CLI Terminal</span>
            </button>

            <button
              onClick={() => setActiveTab('split')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                activeTab === 'split' ? 'bg-indigo-600 text-white shadow ring-2 ring-indigo-400/50' : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Open Config GUI and CLI Terminal Side-by-Side"
            >
              <Sliders className="w-3.5 h-3.5 text-cyan-400" />
              <span>⚡ Split View (GUI + CLI)</span>
            </button>

            {(device.type === 'pc' || device.type === 'laptop') && (
              <button
                onClick={() => setActiveTab('desktop')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                  activeTab === 'desktop' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                <span>Desktop Apps</span>
              </button>
            )}

            {device.type === 'server' && (
              <button
                onClick={() => setActiveTab('services')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                  activeTab === 'services' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Server className="w-3.5 h-3.5" />
                <span>Services</span>
              </button>
            )}

            {(device.type === 'access-point' || device.type === 'wireless-router') && (
              <button
                onClick={() => setActiveTab('ap')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                  activeTab === 'ap' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Wifi className="w-3.5 h-3.5" />
                <span>Wireless AP</span>
              </button>
            )}
          </div>

          <button 
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 bg-slate-900 overflow-hidden flex flex-col">
          {/* TAB 1: PHYSICAL */}
          {activeTab === 'physical' && (
            <div className="p-6 space-y-6 overflow-y-auto">
              <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-200">{device.name} ({device.model || device.type})</h3>
                  <p className="text-xs text-slate-400">Power: ON | Model: {device.model || 'Standard Cisco HW'}</p>
                </div>
                <span className="text-xs text-emerald-400 bg-emerald-950 px-3 py-1 rounded-full border border-emerald-800 font-bold">
                  ONLINE
                </span>
              </div>

              <div>
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">
                  Installed Network Ports & Modules
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {device.interfaces.map(iface => (
                    <div 
                      key={iface.id}
                      className="bg-slate-950 p-3.5 rounded-xl border border-slate-800 flex items-center justify-between"
                    >
                      <div>
                        <p className="text-xs font-bold text-slate-200">{iface.name} ({iface.id})</p>
                        <p className="text-[10px] font-mono text-slate-400">MAC: {iface.macAddress}</p>
                        <p className="text-[10px] font-mono text-indigo-400">IP: {iface.ipAddress || 'Unassigned'}</p>
                      </div>
                      <div className="flex items-center space-x-1.5">
                        <span className={`w-2.5 h-2.5 rounded-full ${iface.status === 'up' ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                        <span className="text-xs font-semibold text-slate-300 uppercase">{iface.status}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: CONFIG GUI */}
          {activeTab === 'config' && (
            <div className="p-6 flex flex-1 space-x-6 overflow-hidden">
              {/* Interface Drawer */}
              <div className="w-1/3 bg-slate-950 rounded-2xl p-3 border border-slate-800 space-y-2 overflow-y-auto">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider px-2 py-1">
                  Device Global & Interfaces
                </h4>

                <button
                  onClick={() => setSelectedIfaceId('GLOBAL')}
                  className={`w-full text-left p-2.5 rounded-xl text-xs font-semibold transition-all ${
                    selectedIfaceId === 'GLOBAL' 
                      ? 'bg-indigo-600 text-white shadow' 
                      : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'
                  }`}
                >
                  ⚙️ Global Settings & Hostname
                </button>

                {device.type === 'switch' && (
                  <>
                    <button
                      onClick={() => setSelectedIfaceId('STP')}
                      className={`w-full text-left p-2.5 rounded-xl text-xs font-semibold transition-all ${
                        selectedIfaceId === 'STP' 
                          ? 'bg-indigo-600 text-white shadow' 
                          : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'
                      }`}
                    >
                      🌳 Spanning Tree (STP)
                    </button>

                    <button
                      onClick={() => setSelectedIfaceId('VLAN_MGR')}
                      className={`w-full text-left p-2.5 rounded-xl text-xs font-semibold transition-all ${
                        selectedIfaceId === 'VLAN_MGR' 
                          ? 'bg-indigo-600 text-white shadow' 
                          : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'
                      }`}
                    >
                      🏷️ VLAN & SVI Manager
                    </button>

                    <button
                      onClick={() => setSelectedIfaceId('PORT_MATRIX')}
                      className={`w-full text-left p-2.5 rounded-xl text-xs font-semibold transition-all ${
                        selectedIfaceId === 'PORT_MATRIX' 
                          ? 'bg-indigo-600 text-white shadow' 
                          : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'
                      }`}
                    >
                      🎛️ Switch Ports Matrix
                    </button>

                    <button
                      onClick={() => setSelectedIfaceId('MAC_TABLE')}
                      className={`w-full text-left p-2.5 rounded-xl text-xs font-semibold transition-all ${
                        selectedIfaceId === 'MAC_TABLE' 
                          ? 'bg-indigo-600 text-white shadow' 
                          : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'
                      }`}
                    >
                      📋 MAC Address Table
                    </button>
                  </>
                )}

                <div className="pt-2 border-t border-slate-800 text-[10px] font-bold text-slate-500 uppercase px-2">
                  Interfaces ({device.interfaces.length})
                </div>

                {device.interfaces.map(iface => (
                  <button
                    key={iface.id}
                    onClick={() => setSelectedIfaceId(iface.id)}
                    className={`w-full text-left p-2.5 rounded-xl text-xs font-semibold transition-all flex items-center justify-between ${
                      selectedIfaceId === iface.id 
                        ? 'bg-indigo-600 text-white shadow' 
                        : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'
                    }`}
                  >
                    <div className="flex items-center space-x-1.5 truncate">
                      <span>{iface.name}</span>
                      {device.type === 'switch' && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-800 text-indigo-300 font-mono">
                          {iface.portMode === 'trunk' ? 'TRUNK' : `VLAN ${iface.accessVlan || 1}`}
                        </span>
                      )}
                    </div>
                    <span className={`w-2 h-2 rounded-full flex-shrink-0 ${iface.status === 'up' ? 'bg-emerald-400' : 'bg-rose-500'}`} />
                  </button>
                ))}
              </div>

              {/* Edit Panel */}
              <div className="flex-1 bg-slate-950 rounded-2xl p-5 border border-slate-800 overflow-y-auto space-y-4">
                {selectedIfaceId === 'GLOBAL' ? (
                  <div className="space-y-4">
                    <h3 className="text-sm font-bold text-slate-100 border-b border-slate-800 pb-2">
                      Global Device Settings
                    </h3>
                    <div className="space-y-3">
                      <div>
                        <label className="text-xs text-slate-400 block mb-1">Device Hostname:</label>
                        <input
                          type="text"
                          value={device.name}
                          onChange={(e) => onUpdateDevice({ ...device, name: e.target.value })}
                          className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
                        />
                      </div>

                      {device.type === 'switch' && (
                        <>
                          <div>
                            <label className="text-xs text-slate-400 block mb-1">Switch Capability Mode:</label>
                            <select
                              value={device.switchMode || 'layer2'}
                              onChange={(e) => onUpdateDevice({ 
                                ...device, 
                                switchMode: e.target.value as 'layer2' | 'layer3',
                                ipRoutingEnabled: e.target.value === 'layer3'
                              })}
                              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-indigo-300 font-mono focus:outline-none cursor-pointer"
                            >
                              <option value="layer2">Layer 2 Access Switch (Standard Switching)</option>
                              <option value="layer3">Layer 3 Multilayer Switch (SVI Inter-VLAN Routing)</option>
                            </select>
                          </div>

                          {device.switchMode === 'layer3' && (
                            <div className="bg-indigo-950/40 p-3 rounded-xl border border-indigo-500/30 flex items-center justify-between">
                              <div>
                                <p className="text-xs font-bold text-indigo-200">IP Routing Engine (`ip routing`)</p>
                                <p className="text-[10px] text-indigo-400">Enables hardware inter-VLAN routing across SVIs</p>
                              </div>
                              <button
                                onClick={() => onUpdateDevice({ ...device, ipRoutingEnabled: !device.ipRoutingEnabled })}
                                className={`px-3 py-1 rounded-lg text-xs font-bold ${
                                  device.ipRoutingEnabled ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-400'
                                }`}
                              >
                                {device.ipRoutingEnabled ? 'ENABLED' : 'DISABLED'}
                              </button>
                            </div>
                          )}
                        </>
                      )}

                      {(device.type === 'pc' || device.type === 'laptop') && (
                        <>
                          <div>
                            <label className="text-xs text-slate-400 block mb-1">IP Assignment Method:</label>
                            <div className="flex items-center space-x-4 pt-1">
                              <label className="flex items-center space-x-2 text-xs text-slate-300 cursor-pointer">
                                <input
                                  type="radio"
                                  name="ipAssign"
                                  checked={device.ipAssignment !== 'dhcp'}
                                  onChange={() => onUpdateDevice({ ...device, ipAssignment: 'static' })}
                                />
                                <span>Static IP</span>
                              </label>
                              <label className="flex items-center space-x-2 text-xs text-slate-300 cursor-pointer">
                                <input
                                  type="radio"
                                  name="ipAssign"
                                  checked={device.ipAssignment === 'dhcp'}
                                  onChange={() => onUpdateDevice({ ...device, ipAssignment: 'dhcp' })}
                                />
                                <span>DHCP Auto-Assign</span>
                              </label>
                            </div>
                          </div>

                          <div>
                            <label className="text-xs text-slate-400 block mb-1">Default Gateway:</label>
                            <input
                              type="text"
                              value={device.gateway || ''}
                              onChange={(e) => onUpdateDevice({ ...device, gateway: e.target.value })}
                              placeholder="192.168.1.1"
                              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 font-mono focus:outline-none"
                            />
                          </div>

                          <div>
                            <label className="text-xs text-slate-400 block mb-1">DNS Server:</label>
                            <input
                              type="text"
                              value={device.dns || ''}
                              onChange={(e) => onUpdateDevice({ ...device, dns: e.target.value })}
                              placeholder="192.168.1.254"
                              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 font-mono focus:outline-none"
                            />
                          </div>
                        </>
                      )}

                      {/* Configuration Backup & Restore Section */}
                      <div className="pt-4 border-t border-slate-800 space-y-3">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                            <FileText className="w-4 h-4 text-cyan-400" />
                            Configuration File Backup & Restore
                          </h4>
                          <span className="text-[10px] text-slate-500 font-mono">Cisco IOS .cfg / .txt</span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {/* Export Backup Button */}
                          <button
                            type="button"
                            onClick={handleExportConfigBackup}
                            className="flex items-center justify-center space-x-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-cyan-500/50 rounded-xl p-3 transition-all text-xs font-semibold text-cyan-300 hover:text-white shadow-lg cursor-pointer"
                          >
                            <Download className="w-4 h-4 text-cyan-400" />
                            <span>Export Config (.cfg)</span>
                          </button>

                          {/* Import Backup Button */}
                          <label className="flex items-center justify-center space-x-2 bg-indigo-950/60 hover:bg-indigo-900/80 border border-indigo-500/40 hover:border-indigo-400 rounded-xl p-3 transition-all text-xs font-semibold text-indigo-200 hover:text-white shadow-lg cursor-pointer">
                            <Upload className="w-4 h-4 text-indigo-400" />
                            <span>Load Config Backup</span>
                            <input
                              type="file"
                              accept=".cfg,.txt,.log,.conf"
                              onChange={handleImportConfigBackup}
                              className="hidden"
                            />
                          </label>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : selectedIfaceId === 'STP' ? (
                  <div className="space-y-4">
                    <h3 className="text-sm font-bold text-slate-100 border-b border-slate-800 pb-2 flex items-center justify-between">
                      <span>Spanning Tree Protocol (IEEE 802.1D / 802.1w)</span>
                      <button
                        onClick={() => onUpdateDevice({ ...device, stpEnabled: !device.stpEnabled })}
                        className={`px-3 py-1 rounded-lg text-xs font-bold ${
                          device.stpEnabled !== false ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
                        }`}
                      >
                        STP {device.stpEnabled !== false ? 'ENABLED' : 'DISABLED'}
                      </button>
                    </h3>

                    <div className="space-y-4">
                      <div>
                        <label className="text-xs text-slate-400 block mb-1">STP Operational Mode:</label>
                        <select
                          value={device.stpMode || 'pvst'}
                          onChange={(e) => onUpdateDevice({ ...device, stpMode: e.target.value as any })}
                          className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 font-mono focus:outline-none cursor-pointer"
                        >
                          <option value="pvst">PVST+ (Per-VLAN Spanning Tree Plus)</option>
                          <option value="rapid-pvst">Rapid PVST+ (802.1w Fast Convergence)</option>
                        </select>
                      </div>

                      <div>
                        <label className="text-xs text-slate-400 block mb-1">Bridge Priority (Step of 4096):</label>
                        <select
                          value={device.stpPriority || 32768}
                          onChange={(e) => onUpdateDevice({ ...device, stpPriority: Number(e.target.value) })}
                          className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-indigo-300 font-mono focus:outline-none cursor-pointer"
                        >
                          <option value={4096}>4096 (Root Primary Candidate)</option>
                          <option value={8192}>8192 (Root Secondary Candidate)</option>
                          <option value={16384}>16384 (High Priority)</option>
                          <option value={24576}>24576 (Medium Priority)</option>
                          <option value={32768}>32768 (Default Switch Priority)</option>
                          <option value={61440}>61440 (Low Priority)</option>
                        </select>
                      </div>

                      <div className="bg-slate-900 p-4 rounded-xl border border-slate-800 space-y-2 text-xs font-mono">
                        <p className="text-slate-400">VLAN 1 STP Root Status:</p>
                        <p className="text-emerald-400 font-bold">
                          {device.stpPriority && device.stpPriority <= 8192 ? '👑 THIS SWITCH IS THE STP ROOT BRIDGE FOR VLAN 1' : 'ℹ️ Designated Switch (Root MAC: 00:01:42:A9:00:01)'}
                        </p>
                      </div>
                    </div>
                  </div>
                ) : selectedIfaceId === 'VLAN_MGR' ? (
                  <div className="space-y-4">
                    <h3 className="text-sm font-bold text-slate-100 border-b border-slate-800 pb-2">
                      VLAN & SVI Virtual Interface Manager
                    </h3>

                    {/* Add VLAN Form */}
                    <div className="flex items-center space-x-2 bg-slate-900 p-3 rounded-xl border border-slate-800">
                      <input
                        type="number"
                        placeholder="VLAN ID"
                        value={newVlanId}
                        onChange={(e) => setNewVlanId(Number(e.target.value))}
                        className="w-24 bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 font-mono focus:outline-none"
                      />
                      <input
                        type="text"
                        placeholder="VLAN Name"
                        value={newVlanName}
                        onChange={(e) => setNewVlanName(e.target.value)}
                        className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 font-mono focus:outline-none"
                      />
                      <button
                        onClick={() => {
                          if (!newVlanId || !newVlanName) return;
                          const updated = [...vlans, { id: newVlanId, name: newVlanName, ports: [], sviIp: '', sviSubnetMask: '255.255.255.0', sviStatus: 'up' as const }];
                          setVlans(updated);
                          onUpdateDevice({ ...device, vlans: updated });
                          setNewVlanId(newVlanId + 10);
                        }}
                        className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold flex items-center space-x-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add VLAN</span>
                      </button>
                    </div>

                    {/* VLAN List Table with SVI Configuration */}
                    <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                      {vlans.map(v => (
                        <div key={v.id} className="bg-slate-900 p-3 rounded-xl border border-slate-800 space-y-2 text-xs font-mono">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-3">
                              <span className="text-indigo-400 font-bold text-sm">VLAN {v.id}</span>
                              <span className="text-slate-200 font-semibold">{v.name}</span>
                            </div>
                            {v.id !== 1 && (
                              <button
                                onClick={() => {
                                  const updated = vlans.filter(item => item.id !== v.id);
                                  setVlans(updated);
                                  onUpdateDevice({ ...device, vlans: updated });
                                }}
                                className="text-rose-400 hover:text-rose-300 p-1"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>

                          {/* SVI Gateway IP Assignment for Layer 3 Switches */}
                          <div className="pt-2 border-t border-slate-800/80 grid grid-cols-2 gap-2">
                            <div>
                              <label className="text-[10px] text-slate-400 block mb-0.5">Interface VLAN {v.id} SVI IP:</label>
                              <input
                                type="text"
                                value={v.sviIp || ''}
                                placeholder="unassigned (e.g. 192.168.1.1)"
                                onChange={(e) => {
                                  const updated = vlans.map(item => item.id === v.id ? { ...item, sviIp: e.target.value } : item);
                                  setVlans(updated);
                                  onUpdateDevice({ ...device, vlans: updated });
                                }}
                                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-xs text-emerald-400 font-mono focus:outline-none"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] text-slate-400 block mb-0.5">SVI Subnet Mask:</label>
                              <input
                                type="text"
                                value={v.sviSubnetMask || '255.255.255.0'}
                                placeholder="255.255.255.0"
                                onChange={(e) => {
                                  const updated = vlans.map(item => item.id === v.id ? { ...item, sviSubnetMask: e.target.value } : item);
                                  setVlans(updated);
                                  onUpdateDevice({ ...device, vlans: updated });
                                }}
                                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-xs text-slate-300 font-mono focus:outline-none"
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : selectedIfaceId === 'PORT_MATRIX' ? (
                  <div className="space-y-4">
                    <h3 className="text-sm font-bold text-slate-100 border-b border-slate-800 pb-2 flex items-center justify-between">
                      <span>Switch Ports Physical Matrix ({device.interfaces.length} Ports)</span>
                      <span className="text-xs text-slate-400 font-normal">Click any port to configure</span>
                    </h3>

                    <div className="grid grid-cols-4 md:grid-cols-6 gap-2">
                      {device.interfaces.map(iface => (
                        <button
                          key={iface.id}
                          onClick={() => setSelectedIfaceId(iface.id)}
                          className={`p-2.5 rounded-xl border text-left flex flex-col justify-between transition-all hover:scale-105 ${
                            iface.connectedTo
                              ? 'bg-slate-900 border-indigo-500/50 shadow-md'
                              : 'bg-slate-950 border-slate-800/80 opacity-80'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-bold text-slate-300 font-mono">{iface.id}</span>
                            <span className={`w-2 h-2 rounded-full ${iface.status === 'up' ? 'bg-emerald-400 animate-pulse' : 'bg-rose-500'}`} />
                          </div>
                          <div className="mt-2 flex items-center justify-between text-[9px]">
                            <span className={`px-1.5 py-0.5 rounded font-mono font-bold ${
                              iface.portMode === 'trunk' ? 'bg-amber-500/20 text-amber-300' : 'bg-indigo-500/20 text-indigo-300'
                            }`}>
                              {iface.portMode === 'trunk' ? 'TRUNK' : `VLAN ${iface.accessVlan || 1}`}
                            </span>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : selectedIfaceId === 'MAC_TABLE' ? (
                  <div className="space-y-4">
                    <h3 className="text-sm font-bold text-slate-100 border-b border-slate-800 pb-2 flex items-center justify-between">
                      <span>Switch MAC Address Switching Table</span>
                      <button
                        onClick={() => onUpdateDevice({ ...device, macTable: [] })}
                        className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs font-bold"
                      >
                        Clear Table
                      </button>
                    </h3>

                    {/* Add Static MAC Entry Form */}
                    <div className="bg-slate-900 p-3 rounded-xl border border-slate-800 space-y-2">
                      <p className="text-xs font-bold text-indigo-300">Add Static MAC Entry:</p>
                      <div className="grid grid-cols-3 gap-2">
                        <input
                          id="staticMac"
                          type="text"
                          placeholder="00:1A:2B:3C:4D:5E"
                          className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-xs font-mono text-slate-200"
                        />
                        <select id="staticVlan" className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-xs font-mono text-slate-200">
                          {vlans.map(v => (
                            <option key={v.id} value={v.id}>VLAN {v.id}</option>
                          ))}
                        </select>
                        <select id="staticPort" className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-xs font-mono text-slate-200">
                          {device.interfaces.map(i => (
                            <option key={i.id} value={i.id}>{i.name}</option>
                          ))}
                        </select>
                      </div>
                      <button
                        onClick={() => {
                          const macEl = document.getElementById('staticMac') as HTMLInputElement;
                          const vlanEl = document.getElementById('staticVlan') as HTMLSelectElement;
                          const portEl = document.getElementById('staticPort') as HTMLSelectElement;
                          if (!macEl.value) return;

                          const newEntry = {
                            mac: macEl.value,
                            vlan: Number(vlanEl.value),
                            interfaceId: portEl.value,
                            type: 'static' as const
                          };

                          const existing = device.macTable || [];
                          onUpdateDevice({ ...device, macTable: [...existing, newEntry] });
                          macEl.value = '';
                        }}
                        className="w-full py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold"
                      >
                        Add Static MAC Mapping
                      </button>
                    </div>

                    {/* Table View */}
                    <div className="space-y-1.5 max-h-60 overflow-y-auto">
                      {(device.macTable && device.macTable.length > 0) ? (
                        device.macTable.map((entry, idx) => (
                          <div key={idx} className="bg-slate-900 p-2.5 rounded-xl border border-slate-800 flex items-center justify-between text-xs font-mono">
                            <span className="text-emerald-400 font-bold">{entry.mac}</span>
                            <span className="text-indigo-300">VLAN {entry.vlan || 1}</span>
                            <span className="text-slate-300">{entry.interfaceId}</span>
                            <span className="text-slate-400 uppercase text-[10px]">{entry.type}</span>
                          </div>
                        ))
                      ) : (
                        <p className="text-xs text-slate-500 italic p-4 text-center">No MAC table entries learned yet on this switch.</p>
                      )}
                    </div>
                  </div>
                ) : selectedIface ? (
                  <div className="space-y-4">
                    <h3 className="text-sm font-bold text-slate-100 flex items-center justify-between border-b border-slate-800 pb-3">
                      <span>{selectedIface.name} Settings</span>
                      <button
                        onClick={() => {
                          const updated = JSON.parse(JSON.stringify(device)) as NetworkDevice;
                          const target = updated.interfaces.find(i => i.id === selectedIface.id);
                          if (target) target.status = target.status === 'up' ? 'down' : 'up';
                          onUpdateDevice(updated);
                        }}
                        className={`px-3 py-1 rounded-lg text-xs font-bold ${
                          selectedIface.status === 'up' 
                            ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30' 
                            : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                        }`}
                      >
                        Port Status: {selectedIface.status.toUpperCase()}
                      </button>
                    </h3>

                    {/* Switchport Options */}
                    {device.type === 'switch' && (
                      <div className="space-y-4 bg-slate-900 p-4 rounded-xl border border-slate-800">
                        <h4 className="text-xs font-bold text-indigo-300 uppercase tracking-wider">
                          Switchport & VLAN Configuration
                        </h4>

                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="text-xs text-slate-400 block mb-1">Switchport Mode:</label>
                            <select
                              value={selectedIface.portMode || 'access'}
                              onChange={(e) => {
                                const updated = JSON.parse(JSON.stringify(device)) as NetworkDevice;
                                const target = updated.interfaces.find(i => i.id === selectedIface.id);
                                if (target) target.portMode = e.target.value as 'access' | 'trunk';
                                onUpdateDevice(updated);
                              }}
                              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 font-mono focus:outline-none cursor-pointer"
                            >
                              <option value="access">Access Mode (Single VLAN)</option>
                              <option value="trunk">Trunk Mode (802.1Q Tagged)</option>
                            </select>
                          </div>

                          {selectedIface.portMode !== 'trunk' ? (
                            <div>
                              <label className="text-xs text-slate-400 block mb-1">Access VLAN Assignment:</label>
                              <select
                                value={selectedIface.accessVlan || 1}
                                onChange={(e) => {
                                  const updated = JSON.parse(JSON.stringify(device)) as NetworkDevice;
                                  const target = updated.interfaces.find(i => i.id === selectedIface.id);
                                  if (target) target.accessVlan = Number(e.target.value);
                                  onUpdateDevice(updated);
                                }}
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-emerald-400 font-mono focus:outline-none cursor-pointer"
                              >
                                {configuredVlans.map(v => (
                                  <option key={v.id} value={v.id}>VLAN {v.id} ({v.name})</option>
                                ))}
                              </select>
                            </div>
                          ) : (
                            <div>
                              <label className="text-xs text-slate-400 block mb-1">Trunk Native VLAN:</label>
                              <select
                                value={selectedIface.nativeVlan || 1}
                                onChange={(e) => {
                                  const updated = JSON.parse(JSON.stringify(device)) as NetworkDevice;
                                  const target = updated.interfaces.find(i => i.id === selectedIface.id);
                                  if (target) target.nativeVlan = Number(e.target.value);
                                  onUpdateDevice(updated);
                                }}
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-amber-300 font-mono focus:outline-none cursor-pointer"
                              >
                                {configuredVlans.map(v => (
                                  <option key={v.id} value={v.id}>VLAN {v.id} (Untagged Native)</option>
                                ))}
                              </select>
                            </div>
                          )}
                        </div>

                        {/* Speed & Duplex */}
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="text-xs text-slate-400 block mb-1">Port Speed:</label>
                            <select
                              value={selectedIface.speed || 'auto'}
                              onChange={(e) => {
                                const updated = JSON.parse(JSON.stringify(device)) as NetworkDevice;
                                const target = updated.interfaces.find(i => i.id === selectedIface.id);
                                if (target) target.speed = e.target.value as any;
                                onUpdateDevice(updated);
                              }}
                              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 font-mono focus:outline-none cursor-pointer"
                            >
                              <option value="auto">Auto Negotiate</option>
                              <option value="10">10 Mbps</option>
                              <option value="100">100 Mbps</option>
                              <option value="1000">1000 Mbps (1 Gbps)</option>
                            </select>
                          </div>

                          <div>
                            <label className="text-xs text-slate-400 block mb-1">Duplex Mode:</label>
                            <select
                              value={selectedIface.duplex || 'auto'}
                              onChange={(e) => {
                                const updated = JSON.parse(JSON.stringify(device)) as NetworkDevice;
                                const target = updated.interfaces.find(i => i.id === selectedIface.id);
                                if (target) target.duplex = e.target.value as any;
                                onUpdateDevice(updated);
                              }}
                              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 font-mono focus:outline-none cursor-pointer"
                            >
                              <option value="auto">Auto Negotiate</option>
                              <option value="half">Half-Duplex</option>
                              <option value="full">Full-Duplex</option>
                            </select>
                          </div>
                        </div>

                        {/* Port Security */}
                        <div className="pt-2 border-t border-slate-800 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-slate-300">Port Security (`switchport port-security`)</span>
                            <button
                              onClick={() => {
                                const updated = JSON.parse(JSON.stringify(device)) as NetworkDevice;
                                const target = updated.interfaces.find(i => i.id === selectedIface.id);
                                if (target) {
                                  target.portSecurity = {
                                    enabled: !target.portSecurity?.enabled,
                                    maxMacs: target.portSecurity?.maxMacs || 1,
                                    violation: target.portSecurity?.violation || 'shutdown',
                                    stickyMacs: target.portSecurity?.stickyMacs || []
                                  };
                                }
                                onUpdateDevice(updated);
                              }}
                              className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                                selectedIface.portSecurity?.enabled ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-400'
                              }`}
                            >
                              {selectedIface.portSecurity?.enabled ? 'ENABLED' : 'DISABLED'}
                            </button>
                          </div>

                          {selectedIface.portSecurity?.enabled && (
                            <div className="grid grid-cols-2 gap-2 pt-1">
                              <div>
                                <label className="text-[10px] text-slate-400 block mb-1">Max MAC Addresses:</label>
                                <input
                                  type="number"
                                  min={1}
                                  max={10}
                                  value={selectedIface.portSecurity?.maxMacs || 1}
                                  onChange={(e) => {
                                    const updated = JSON.parse(JSON.stringify(device)) as NetworkDevice;
                                    const target = updated.interfaces.find(i => i.id === selectedIface.id);
                                    if (target && target.portSecurity) {
                                      target.portSecurity.maxMacs = Number(e.target.value);
                                    }
                                    onUpdateDevice(updated);
                                  }}
                                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-xs text-slate-200 font-mono"
                                />
                              </div>
                              <div>
                                <label className="text-[10px] text-slate-400 block mb-1">Violation Action:</label>
                                <select
                                  value={selectedIface.portSecurity?.violation || 'shutdown'}
                                  onChange={(e) => {
                                    const updated = JSON.parse(JSON.stringify(device)) as NetworkDevice;
                                    const target = updated.interfaces.find(i => i.id === selectedIface.id);
                                    if (target && target.portSecurity) {
                                      target.portSecurity.violation = e.target.value as any;
                                    }
                                    onUpdateDevice(updated);
                                  }}
                                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-xs text-slate-200 font-mono"
                                >
                                  <option value="shutdown">Shutdown Port</option>
                                  <option value="restrict">Restrict Drop</option>
                                  <option value="protect">Protect Drop</option>
                                </select>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    <div className="space-y-4">
                      {/* IP Assignment Mode (Static vs DHCP) */}
                      <div className="flex items-center space-x-4 bg-slate-900/60 p-2.5 rounded-xl border border-slate-800">
                        <span className="text-xs font-semibold text-slate-300">IP Configuration:</span>
                        <label className="flex items-center space-x-1.5 cursor-pointer text-xs text-indigo-300 font-medium">
                          <input
                            type="radio"
                            name={`ipMode-${selectedIface.id}`}
                            defaultChecked={true}
                            className="text-indigo-600 focus:ring-indigo-500"
                          />
                          <span>Static</span>
                        </label>
                        <label className="flex items-center space-x-1.5 cursor-pointer text-xs text-slate-400 font-medium">
                          <input
                            type="radio"
                            name={`ipMode-${selectedIface.id}`}
                            className="text-indigo-600 focus:ring-indigo-500"
                          />
                          <span>DHCP</span>
                        </label>
                      </div>

                      <div>
                        <label className="text-xs text-slate-400 block mb-1 font-medium">IP Address:</label>
                        <input
                          type="text"
                          value={selectedIface.ipAddress || ''}
                          onChange={(e) => {
                            const updated = JSON.parse(JSON.stringify(device)) as NetworkDevice;
                            const target = updated.interfaces.find(i => i.id === selectedIface.id);
                            if (target) target.ipAddress = e.target.value;
                            onUpdateDevice(updated);
                          }}
                          placeholder="192.168.1.254"
                          className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-emerald-400 font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all shadow-inner"
                        />
                      </div>

                      <div>
                        <label className="text-xs text-slate-400 block mb-1 font-medium">Subnet Mask:</label>
                        <input
                          type="text"
                          value={selectedIface.subnetMask || ''}
                          onChange={(e) => {
                            const updated = JSON.parse(JSON.stringify(device)) as NetworkDevice;
                            const target = updated.interfaces.find(i => i.id === selectedIface.id);
                            if (target) target.subnetMask = e.target.value;
                            onUpdateDevice(updated);
                          }}
                          placeholder="255.255.255.0"
                          className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-emerald-400 font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all shadow-inner"
                        />
                      </div>

                      <div>
                        <label className="text-xs text-slate-400 block mb-1">MAC Address:</label>
                        <input
                          type="text"
                          value={selectedIface.macAddress}
                          onChange={(e) => {
                            const updated = JSON.parse(JSON.stringify(device)) as NetworkDevice;
                            const target = updated.interfaces.find(i => i.id === selectedIface.id);
                            if (target) target.macAddress = e.target.value;
                            onUpdateDevice(updated);
                          }}
                          className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 font-mono focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          )}

          {/* TAB 3: INTERACTIVE CISCO IOS TERMINAL */}
          {activeTab === 'cli' && (
            <div 
              onClick={() => cliInputRef.current?.focus()}
              className="flex-1 bg-black p-4 font-mono text-xs text-emerald-400 overflow-hidden flex flex-col cursor-text select-text"
            >
              {/* Quick CLI Shortcuts Toolbar */}
              <div className="pb-2 border-b border-slate-900 flex items-center space-x-1.5 overflow-x-auto no-scrollbar select-none">
                <span className="text-[10px] text-slate-500 font-sans font-bold uppercase tracking-wider mr-1">Quick Commands:</span>
                {(isEndDev ? [
                  { label: '⚡ ping 192.168.1.20', cmd: 'ping 192.168.1.20' },
                  { label: '📋 ipconfig /all', cmd: 'ipconfig /all' },
                  { label: '🔍 traceroute 192.168.1.20', cmd: 'traceroute 192.168.1.20' },
                  { label: '🌐 nslookup cisco.com', cmd: 'nslookup cisco.com' },
                  { label: '🧹 cls', cmd: 'cls' }
                ] : [
                  { label: '🔑 enable', cmd: 'enable' },
                  { label: '⚙️ conf t', cmd: 'conf t' },
                  { label: '📊 show ip int br', cmd: 'show ip int br' },
                  { label: '🏷️ show vlan', cmd: 'show vlan' },
                  { label: '📋 show mac', cmd: 'show mac address-table' },
                  { label: '🌳 show stp', cmd: 'show spanning-tree' },
                  { label: '💾 write', cmd: 'wr' },
                  { label: '🧹 clear', cmd: 'clear' }
                ]).map((shortcut, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setCliInput(shortcut.cmd);
                      const event = { preventDefault: () => {} } as React.FormEvent;
                      // Execute command directly
                      const result = processCiscoCLICommand(device, shortcut.cmd, allDevices, cables);
                      if (result.clearTerminal) {
                        setCliLogs([]);
                        onUpdateDevice({ ...result.updatedDevice, cliHistory: [] });
                      } else {
                        const newLogs = [...cliLogs, ...result.output];
                        setCliLogs(newLogs);
                        onUpdateDevice({ ...result.updatedDevice, cliHistory: newLogs });
                      }
                      setCliInput('');
                    }}
                    className="px-2 py-0.5 rounded bg-slate-900 hover:bg-indigo-950 text-slate-300 hover:text-indigo-300 border border-slate-800 hover:border-indigo-500/50 text-[10px] font-mono transition-colors whitespace-nowrap"
                  >
                    {shortcut.label}
                  </button>
                ))}
              </div>

              {/* Terminal Log Container */}
              <div 
                ref={cliScrollRef}
                className="flex-1 overflow-y-auto space-y-1 py-2 pr-2 no-scrollbar"
              >
                {cliLogs.map((line, idx) => (
                  <div key={idx} className="whitespace-pre-wrap leading-relaxed">
                    {line}
                  </div>
                ))}
              </div>

              {/* Terminal Prompt Input Form */}
              <form onSubmit={handleCLISubmit} className="flex items-center space-x-2 pt-2 border-t border-slate-900">
                <span className="text-emerald-500 font-bold select-none">
                  {getPrompt(device)}
                </span>
                <input
                  ref={cliInputRef}
                  type="text"
                  value={cliInput}
                  onChange={(e) => setCliInput(e.target.value)}
                  placeholder="Type command or click a quick shortcut chip above..."
                  className="flex-1 bg-transparent text-emerald-300 focus:outline-none font-mono"
                  autoFocus
                />
              </form>
            </div>
          )}

          {/* TAB: SPLIT VIEW (GUI + CLI SIDE-BY-SIDE) */}
          {activeTab === 'split' && (
            <div className="flex flex-1 overflow-hidden divide-x divide-slate-800">
              {/* LEFT HALF: CONFIG GUI */}
              <div className="w-1/2 p-4 flex space-x-4 overflow-hidden bg-slate-900">
                {/* Interface Drawer */}
                <div className="w-2/5 bg-slate-950 rounded-2xl p-2.5 border border-slate-800 space-y-1.5 overflow-y-auto">
                  <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-2 py-0.5">
                    Global & Ports
                  </h4>
                  <button
                    onClick={() => setSelectedIfaceId('GLOBAL')}
                    className={`w-full text-left p-2 rounded-xl text-xs font-semibold transition-all ${
                      selectedIfaceId === 'GLOBAL' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'
                    }`}
                  >
                    ⚙️ Global Settings
                  </button>
                  {device.type === 'switch' && (
                    <>
                      <button
                        onClick={() => setSelectedIfaceId('STP')}
                        className={`w-full text-left p-2 rounded-xl text-xs font-semibold transition-all ${
                          selectedIfaceId === 'STP' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'
                        }`}
                      >
                        🌳 Spanning Tree
                      </button>
                      <button
                        onClick={() => setSelectedIfaceId('VLAN_MGR')}
                        className={`w-full text-left p-2 rounded-xl text-xs font-semibold transition-all ${
                          selectedIfaceId === 'VLAN_MGR' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'
                        }`}
                      >
                        🏷️ VLAN Manager
                      </button>
                    </>
                  )}
                  <div className="pt-1.5 border-t border-slate-800 text-[10px] font-bold text-slate-500 uppercase px-2">
                    Ports ({device.interfaces.length})
                  </div>
                  {device.interfaces.map(iface => (
                    <button
                      key={iface.id}
                      onClick={() => setSelectedIfaceId(iface.id)}
                      className={`w-full text-left p-2 rounded-xl text-xs font-semibold transition-all flex items-center justify-between ${
                        selectedIfaceId === iface.id ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'
                      }`}
                    >
                      <div className="truncate">
                        <p className="truncate text-xs font-mono">{iface.name}</p>
                      </div>
                      <span className={`w-2 h-2 rounded-full flex-shrink-0 ${iface.status === 'up' ? 'bg-emerald-400' : 'bg-rose-500'}`} />
                    </button>
                  ))}
                </div>

                {/* Edit Panel preview */}
                <div className="w-3/5 bg-slate-950 rounded-2xl p-4 border border-slate-800 overflow-y-auto space-y-3">
                  <h3 className="text-xs font-bold text-slate-100 border-b border-slate-800 pb-2 flex items-center justify-between">
                    <span>{selectedIfaceId === 'GLOBAL' ? 'Global Device Settings' : selectedIfaceId === 'STP' ? 'Spanning Tree' : selectedIfaceId === 'VLAN_MGR' ? 'VLAN Manager' : `${selectedIface.name} Settings`}</span>
                    {selectedIfaceId !== 'GLOBAL' && selectedIfaceId !== 'STP' && selectedIfaceId !== 'VLAN_MGR' && (
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${selectedIface.status === 'up' ? 'bg-emerald-950 text-emerald-400 border border-emerald-800' : 'bg-rose-950 text-rose-400 border border-rose-800'}`}>
                        {selectedIface.status.toUpperCase()}
                      </span>
                    )}
                  </h3>

                  {selectedIfaceId === 'GLOBAL' ? (
                    <div className="space-y-3 text-xs">
                      <div>
                        <label className="text-[11px] text-slate-400 block mb-1">Hostname:</label>
                        <input
                          type="text"
                          value={device.name}
                          onChange={(e) => onUpdateDevice({ ...device, name: e.target.value })}
                          className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-200 font-mono focus:outline-none"
                        />
                      </div>
                      {device.type === 'switch' && (
                        <div>
                          <label className="text-[11px] text-slate-400 block mb-1">Switch Mode:</label>
                          <select
                            value={device.switchMode || 'layer2'}
                            onChange={(e) => onUpdateDevice({ ...device, switchMode: e.target.value as any, ipRoutingEnabled: e.target.value === 'layer3' })}
                            className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-indigo-300 font-mono focus:outline-none"
                          >
                            <option value="layer2">Layer 2 Switch</option>
                            <option value="layer3">Layer 3 Multilayer Switch</option>
                          </select>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3 text-xs">
                      <div>
                        <label className="text-[11px] text-slate-400 block mb-1">Switchport Mode:</label>
                        <select
                          value={selectedIface.portMode || 'access'}
                          onChange={(e) => {
                            const updated = JSON.parse(JSON.stringify(device)) as NetworkDevice;
                            const target = updated.interfaces.find(i => i.id === selectedIface.id);
                            if (target) target.portMode = e.target.value as any;
                            onUpdateDevice(updated);
                          }}
                          className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-200 font-mono focus:outline-none cursor-pointer"
                        >
                          <option value="access">Access Mode (Single VLAN)</option>
                          <option value="trunk">Trunk Mode (Multiple VLANs)</option>
                        </select>
                      </div>

                      <div>
                        <label className="text-[11px] text-slate-400 block mb-1">Access VLAN:</label>
                        <select
                          value={selectedIface.accessVlan || 1}
                          onChange={(e) => {
                            const updated = JSON.parse(JSON.stringify(device)) as NetworkDevice;
                            const target = updated.interfaces.find(i => i.id === selectedIface.id);
                            if (target) target.accessVlan = Number(e.target.value);
                            onUpdateDevice(updated);
                          }}
                          className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-emerald-400 font-mono focus:outline-none cursor-pointer"
                        >
                          {configuredVlans.map(v => (
                            <option key={v.id} value={v.id}>VLAN {v.id} ({v.name})</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="text-[11px] text-slate-400 block mb-1">IP Address:</label>
                        <input
                          type="text"
                          value={selectedIface.ipAddress || ''}
                          onChange={(e) => {
                            const updated = JSON.parse(JSON.stringify(device)) as NetworkDevice;
                            const target = updated.interfaces.find(i => i.id === selectedIface.id);
                            if (target) target.ipAddress = e.target.value;
                            onUpdateDevice(updated);
                          }}
                          placeholder="192.168.1.254"
                          className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-emerald-400 font-mono focus:outline-none"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* RIGHT HALF: CISCO CLI TERMINAL */}
              <div 
                onClick={() => cliInputRef.current?.focus()}
                className="w-1/2 bg-black p-4 font-mono text-xs text-emerald-400 overflow-hidden flex flex-col cursor-text select-text"
              >
                {/* Quick CLI Shortcuts Toolbar */}
                <div className="pb-2 border-b border-slate-900 flex items-center space-x-1.5 overflow-x-auto no-scrollbar select-none">
                  <span className="text-[10px] text-slate-500 font-sans font-bold uppercase tracking-wider mr-1">Shortcuts:</span>
                  {[{ label: '🔑 enable', cmd: 'enable' }, { label: '⚙️ conf t', cmd: 'conf t' }, { label: '📊 show ip int br', cmd: 'show ip int br' }, { label: '🏷️ show vlan', cmd: 'show vlan' }, { label: '💾 write', cmd: 'wr' }].map((shortcut, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        const result = processCiscoCLICommand(device, shortcut.cmd, allDevices, cables);
                        const newLogs = [...cliLogs, ...result.output];
                        setCliLogs(newLogs);
                        onUpdateDevice({ ...result.updatedDevice, cliHistory: newLogs });
                      }}
                      className="px-2 py-0.5 rounded bg-slate-900 hover:bg-indigo-950 text-slate-300 hover:text-indigo-300 border border-slate-800 text-[10px] font-mono transition-colors whitespace-nowrap"
                    >
                      {shortcut.label}
                    </button>
                  ))}
                </div>

                {/* Terminal Logs */}
                <div ref={cliScrollRef} className="flex-1 overflow-y-auto space-y-1 py-2 pr-2 no-scrollbar">
                  {cliLogs.map((line, idx) => (
                    <div key={idx} className="whitespace-pre-wrap leading-relaxed">{line}</div>
                  ))}
                </div>

                {/* Terminal Prompt Input Form */}
                <form onSubmit={handleCLISubmit} className="flex items-center space-x-2 pt-2 border-t border-slate-900">
                  <span className="text-emerald-500 font-bold select-none">{getPrompt(device)}</span>
                  <input
                    ref={cliInputRef}
                    type="text"
                    value={cliInput}
                    onChange={(e) => setCliInput(e.target.value)}
                    placeholder="Type Cisco command..."
                    className="flex-1 bg-transparent text-emerald-300 focus:outline-none font-mono text-xs"
                    autoFocus
                  />
                </form>
              </div>
            </div>
          )}

          {/* TAB 4: DESKTOP APPS */}
          {activeTab === 'desktop' && (
            <div className="p-6 flex-1 bg-slate-950 overflow-hidden flex flex-col">
              {desktopApp === 'menu' && (
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  <button
                    onClick={() => setDesktopApp('prompt')}
                    className="p-4 bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-indigo-500/50 rounded-2xl text-left flex flex-col items-center justify-center space-y-2 group transition-all"
                  >
                    <Terminal className="w-8 h-8 text-emerald-400 group-hover:scale-110 transition-transform" />
                    <span className="text-xs font-bold text-slate-200">Command Prompt</span>
                  </button>

                  <button
                    onClick={() => setDesktopApp('browser')}
                    className="p-4 bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-indigo-500/50 rounded-2xl text-left flex flex-col items-center justify-center space-y-2 group transition-all"
                  >
                    <Globe className="w-8 h-8 text-cyan-400 group-hover:scale-110 transition-transform" />
                    <span className="text-xs font-bold text-slate-200">Web Browser</span>
                  </button>
                </div>
              )}

              {/* Command Prompt */}
              {desktopApp === 'prompt' && (
                <div className="flex-1 bg-black rounded-2xl border border-slate-800 p-4 font-mono text-xs text-slate-200 flex flex-col">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2 mb-2">
                    <span className="text-xs font-bold text-slate-400">Command Prompt - PC Desktop</span>
                    <button onClick={() => setDesktopApp('menu')} className="text-xs text-indigo-400 hover:underline">
                      Back to Menu
                    </button>
                  </div>
                  <div className="flex-1 overflow-y-auto space-y-1">
                    {promptLogs.map((l, i) => (
                      <div key={i}>{l}</div>
                    ))}
                  </div>
                  <form onSubmit={handlePromptSubmit} className="flex items-center space-x-2 pt-2 border-t border-slate-800">
                    <span>C:\&gt;</span>
                    <input
                      type="text"
                      value={promptInput}
                      onChange={(e) => setPromptInput(e.target.value)}
                      placeholder="ping <ip> or ipconfig"
                      className="flex-1 bg-transparent text-emerald-400 focus:outline-none"
                      autoFocus
                    />
                  </form>
                </div>
              )}

              {/* Web Browser */}
              {desktopApp === 'browser' && (
                <div className="flex-1 bg-slate-900 rounded-2xl border border-slate-800 p-4 flex flex-col">
                  <div className="flex items-center space-x-2 pb-3 border-b border-slate-800">
                    <button onClick={() => setDesktopApp('menu')} className="text-xs text-indigo-400 hover:underline mr-2">
                      Back
                    </button>
                    <input
                      type="text"
                      value={browserUrl}
                      onChange={(e) => setBrowserUrl(e.target.value)}
                      placeholder="e.g. cisco.com or 192.168.1.254"
                      className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-200 font-mono focus:outline-none"
                    />
                    <button
                      onClick={handleBrowse}
                      className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold"
                    >
                      Go
                    </button>
                  </div>

                  <div className="flex-1 bg-slate-950 mt-3 rounded-xl p-4 overflow-y-auto text-slate-200 border border-slate-800">
                    {browserContent ? (
                      <div dangerouslySetInnerHTML={{ __html: browserContent }} />
                    ) : (
                      <p className="text-xs text-slate-400 italic">Enter server IP or domain name above to request web page over HTTP protocol.</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 5: SERVICES */}
          {activeTab === 'services' && (
            <div className="p-6 flex-1 bg-slate-950 overflow-y-auto space-y-6">
              {/* HTTP Web Server */}
              <div className="bg-slate-900 p-4 rounded-2xl border border-slate-800 space-y-3">
                <h3 className="text-xs font-bold text-slate-200 uppercase tracking-wider">HTTP Web Server</h3>
                <textarea
                  value={httpHtml}
                  onChange={(e) => {
                    setHttpHtml(e.target.value);
                    onUpdateDevice({
                      ...device,
                      webServerConfig: { enabled: true, html: e.target.value }
                    });
                  }}
                  rows={3}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs font-mono text-emerald-400 focus:outline-none"
                />
              </div>

              {/* DNS Server Service */}
              <div className="bg-slate-900 p-4 rounded-2xl border border-slate-800 space-y-3">
                <h3 className="text-xs font-bold text-slate-200 uppercase tracking-wider">DNS Server Table</h3>
                <div className="flex items-center space-x-2">
                  <input
                    type="text"
                    placeholder="Domain (e.g. cisco.com)"
                    value={newDomain}
                    onChange={(e) => setNewDomain(e.target.value)}
                    className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-200 font-mono focus:outline-none"
                  />
                  <input
                    type="text"
                    placeholder="Target IP (e.g. 192.168.1.254)"
                    value={newDomainIp}
                    onChange={(e) => setNewDomainIp(e.target.value)}
                    className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-200 font-mono focus:outline-none"
                  />
                  <button
                    onClick={() => {
                      if (!newDomain || !newDomainIp) return;
                      const updatedRecords = [...dnsConfig.records, { domain: newDomain, ip: newDomainIp }];
                      const newDns = { ...dnsConfig, records: updatedRecords };
                      setDnsConfig(newDns);
                      onUpdateDevice({ ...device, dnsServerConfig: newDns });
                      setNewDomain('');
                      setNewDomainIp('');
                    }}
                    className="px-3 py-1.5 bg-indigo-600 text-white rounded-xl text-xs font-bold flex items-center space-x-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                </div>

                <div className="space-y-1 max-h-36 overflow-y-auto">
                  {dnsConfig.records.map((rec, idx) => (
                    <div key={idx} className="bg-slate-950 p-2 rounded-xl border border-slate-800 flex items-center justify-between text-xs font-mono">
                      <span className="text-indigo-300 font-semibold">{rec.domain}</span>
                      <span className="text-emerald-400">{rec.ip}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 6: WIRELESS AP CONFIG */}
          {activeTab === 'ap' && (
            <div className="p-6 flex-1 bg-slate-950 overflow-y-auto space-y-4">
              <h3 className="text-sm font-bold text-slate-100 border-b border-slate-800 pb-2">
                Wireless Access Point Settings
              </h3>

              <div className="space-y-4 max-w-md">
                <div>
                  <label className="text-xs text-slate-400 block mb-1">Wireless SSID (Network Name):</label>
                  <input
                    type="text"
                    value={apConfig.ssid}
                    onChange={(e) => {
                      const updated = { ...apConfig, ssid: e.target.value };
                      setApConfig(updated);
                      onUpdateDevice({ ...device, apConfig: updated });
                    }}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 font-mono focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-xs text-slate-400 block mb-1">Wireless Channel & Band:</label>
                  <select
                    value={apConfig.channel}
                    onChange={(e) => {
                      const updated = { ...apConfig, channel: Number(e.target.value) };
                      setApConfig(updated);
                      onUpdateDevice({ ...device, apConfig: updated });
                    }}
                    className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-indigo-300 font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                  >
                    <optgroup label="2.4 GHz Standard Channels">
                      <option value={1}>Channel 1 (2.4GHz)</option>
                      <option value={6}>Channel 6 (2.4GHz)</option>
                      <option value={11}>Channel 11 (2.4GHz)</option>
                    </optgroup>
                    <optgroup label="5.0 GHz High Speed Channels">
                      <option value={36}>Channel 36 (5.0GHz - UNII-1)</option>
                      <option value={40}>Channel 40 (5.0GHz - UNII-1)</option>
                      <option value={44}>Channel 44 (5.0GHz - UNII-1)</option>
                      <option value={48}>Channel 48 (5.0GHz - UNII-1)</option>
                    </optgroup>
                    <optgroup label="5.4 GHz / 5.8 GHz High Capacity Channels">
                      <option value={149}>Channel 149 (5.4GHz / 5.8GHz - UNII-3)</option>
                      <option value={153}>Channel 153 (5.4GHz / 5.8GHz - UNII-3)</option>
                      <option value={157}>Channel 157 (5.4GHz / 5.8GHz - UNII-3)</option>
                      <option value={161}>Channel 161 (5.4GHz / 5.8GHz - UNII-3)</option>
                    </optgroup>
                  </select>
                </div>

                <div>
                  <label className="text-xs text-slate-400 block mb-1">WPA2 Security Passphrase:</label>
                  <input
                    type="text"
                    value={apConfig.passphrase || ''}
                    onChange={(e) => {
                      const updated = { ...apConfig, passphrase: e.target.value };
                      setApConfig(updated);
                      onUpdateDevice({ ...device, apConfig: updated });
                    }}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 font-mono focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
