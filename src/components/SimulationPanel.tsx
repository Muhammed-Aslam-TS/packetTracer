'use client';

import React, { useState } from 'react';
import { SimulationEvent, PacketFilterOptions } from '@/types/network';
import { 
  Layers, 
  Activity, 
  Clock, 
  Filter, 
  ChevronRight,
  SlidersHorizontal,
  X
} from 'lucide-react';

interface SimulationPanelProps {
  events: SimulationEvent[];
  onClearEvents: () => void;
  filters: PacketFilterOptions;
  onUpdateFilters: (filters: PacketFilterOptions) => void;
}

export const SimulationPanel: React.FC<SimulationPanelProps> = ({
  events,
  onClearEvents,
  filters,
  onUpdateFilters
}) => {
  const [selectedEvent, setSelectedEvent] = useState<SimulationEvent | null>(null);
  const [showFilterModal, setShowFilterModal] = useState(false);

  // Filter events according to active protocol filters
  const filteredEvents = events.filter(e => {
    const t = e.packetType;
    if (t.startsWith('ICMP')) return filters.ICMP;
    if (t.startsWith('ARP')) return filters.ARP;
    if (t.startsWith('HTTP')) return filters.HTTP;
    if (t.startsWith('DNS')) return filters.DNS;
    if (t.startsWith('DHCP')) return filters.DHCP;
    return true;
  });

  return (
    <aside className="w-80 h-full bg-slate-900/95 backdrop-blur border-l border-slate-800 flex flex-col z-20 select-none">
      {/* Panel Header */}
      <div className="h-14 bg-slate-950 border-b border-slate-800 px-4 flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <Activity className="w-4 h-4 text-indigo-400" />
          <h3 className="text-xs font-bold text-slate-200 uppercase tracking-wider">
            Simulation Log
          </h3>
        </div>

        <div className="flex items-center space-x-1.5">
          <button
            onClick={() => setShowFilterModal(true)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-300 hover:bg-slate-800 border border-slate-800 transition-colors flex items-center space-x-1 text-[10px]"
            title="Edit Event Filters"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Filters</span>
          </button>

          <button
            onClick={onClearEvents}
            className="text-[10px] text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 px-2 py-1.5 rounded border border-slate-800 transition-colors"
          >
            Clear Log
          </button>
        </div>
      </div>

      {/* Events List Table */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-800/50 no-scrollbar">
        {filteredEvents.length === 0 ? (
          <div className="p-6 text-center text-slate-500 space-y-2">
            <Clock className="w-8 h-8 mx-auto text-slate-600" />
            <p className="text-xs">No simulation events recorded.</p>
            <p className="text-[10px]">Use 'Add Ping Envelope' or run CLI commands to initiate packets.</p>
          </div>
        ) : (
          filteredEvents.map(event => (
            <div
              key={event.id}
              onClick={() => setSelectedEvent(event)}
              className={`p-3 text-xs cursor-pointer transition-all hover:bg-slate-800/60 ${
                selectedEvent?.id === event.id ? 'bg-indigo-950/40 border-l-4 border-indigo-500' : ''
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] font-mono text-slate-400">{event.time}</span>
                <span
                  className={`text-[9px] font-bold px-1.5 py-0.2 rounded border ${
                    event.status === 'Success'
                      ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                      : event.status === 'In Progress'
                      ? 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30 animate-pulse'
                      : 'bg-rose-500/20 text-rose-400 border-rose-500/30'
                  }`}
                >
                  {event.status}
                </span>
              </div>

              <div className="font-semibold text-slate-200 flex items-center gap-1.5">
                <span className="text-indigo-300">{event.sourceDevice}</span>
                <ChevronRight className="w-3 h-3 text-slate-500" />
                <span className="text-cyan-300">{event.destDevice}</span>
              </div>

              <p className="text-[10px] text-slate-400 truncate mt-1">{event.info}</p>
            </div>
          ))
        )}
      </div>

      {/* OSI Layer Inspector Footer */}
      {selectedEvent && (
        <div className="h-64 bg-slate-950 border-t border-slate-800 p-3 overflow-y-auto text-xs space-y-2">
          <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
            <span className="font-bold text-indigo-400 flex items-center gap-1 text-[11px]">
              <Layers className="w-3.5 h-3.5" /> 7-Layer OSI Model Inspector
            </span>
            <button onClick={() => setSelectedEvent(null)} className="text-[10px] text-slate-400 hover:text-white">
              Close
            </button>
          </div>

          <div className="space-y-1.5 font-mono text-[10px]">
            {/* Layer 4 */}
            <div className="bg-slate-900 p-2 rounded-lg border border-slate-800">
              <span className="text-amber-400 font-bold block">{selectedEvent.osiLayers.layer4.name}</span>
              <span className="text-slate-300">{selectedEvent.osiLayers.layer4.info}</span>
            </div>

            {/* Layer 3 */}
            <div className="bg-slate-900 p-2 rounded-lg border border-slate-800">
              <span className="text-indigo-400 font-bold block">{selectedEvent.osiLayers.layer3.name}</span>
              <span className="text-slate-300">{selectedEvent.osiLayers.layer3.info}</span>
            </div>

            {/* Layer 2 */}
            <div className="bg-slate-900 p-2 rounded-lg border border-slate-800">
              <span className="text-cyan-400 font-bold block">{selectedEvent.osiLayers.layer2.name}</span>
              <span className="text-slate-300">{selectedEvent.osiLayers.layer2.info}</span>
            </div>

            {/* Layer 1 */}
            <div className="bg-slate-900 p-2 rounded-lg border border-slate-800">
              <span className="text-emerald-400 font-bold block">{selectedEvent.osiLayers.layer1.name}</span>
              <span className="text-slate-300">{selectedEvent.osiLayers.layer1.info}</span>
            </div>
          </div>
        </div>
      )}

      {/* Filter Modal */}
      {showFilterModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-80 p-4 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <div className="flex items-center space-x-2 text-indigo-400 text-xs font-bold">
                <Filter className="w-4 h-4" />
                <span>PDU Event Filters</span>
              </div>
              <button onClick={() => setShowFilterModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              {(Object.keys(filters) as (keyof PacketFilterOptions)[]).map(key => (
                <label key={key} className="flex items-center justify-between bg-slate-950 p-2.5 rounded-xl border border-slate-800 cursor-pointer">
                  <span className="text-xs font-bold text-slate-200">{key} Packets</span>
                  <input
                    type="checkbox"
                    checked={filters[key]}
                    onChange={(e) => onUpdateFilters({ ...filters, [key]: e.target.checked })}
                    className="w-4 h-4 rounded bg-slate-900 border-slate-700 text-indigo-600 focus:ring-0 cursor-pointer"
                  />
                </label>
              ))}
            </div>

            <div className="flex justify-between pt-2">
              <button
                onClick={() => onUpdateFilters({ ICMP: true, ARP: true, HTTP: true, DNS: true, DHCP: true })}
                className="text-[11px] text-indigo-400 hover:underline"
              >
                Select All
              </button>
              <button
                onClick={() => setShowFilterModal(false)}
                className="px-3 py-1.5 bg-indigo-600 text-white text-xs font-bold rounded-lg"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};
