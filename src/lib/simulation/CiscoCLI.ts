import { NetworkDevice, Cable, RoutingEntry } from '@/types/network';
import { calculateNetworkPath, findDeviceByIP } from './Engine';

export interface CLIResult {
  updatedDevice: NetworkDevice;
  output: string[];
  clearTerminal?: boolean;
}

function parseVlanList(rawStr: string): number[] {
  const vlanIds = new Set<number>();
  const tokens = rawStr.split(',');
  for (const token of tokens) {
    const trimmed = token.trim();
    if (trimmed.includes('-')) {
      const [start, end] = trimmed.split('-').map(s => parseInt(s.trim(), 10));
      if (!isNaN(start) && !isNaN(end)) {
        for (let i = Math.min(start, end); i <= Math.max(start, end); i++) {
          vlanIds.add(i);
        }
      }
    } else {
      const val = parseInt(trimmed, 10);
      if (!isNaN(val)) {
        vlanIds.add(val);
      }
    }
  }
  return Array.from(vlanIds).sort((a, b) => a - b);
}

function formatVlanList(vlans: number[]): string {
  if (!vlans || vlans.length === 0) return 'none';
  const sorted = [...vlans].sort((a, b) => a - b);
  const ranges: string[] = [];
  let start = sorted[0];
  let prev = start;

  for (let i = 1; i <= sorted.length; i++) {
    const curr = sorted[i];
    if (curr === prev + 1) {
      prev = curr;
    } else {
      if (start === prev) {
        ranges.push(`${start}`);
      } else if (prev === start + 1) {
        ranges.push(`${start},${prev}`);
      } else {
        ranges.push(`${start}-${prev}`);
      }
      start = curr;
      prev = curr;
    }
  }
  return ranges.join(',');
}

export function processCiscoCLICommand(
  device: NetworkDevice,
  rawCmd: string,
  allDevices: NetworkDevice[],
  cables: Cable[]
): CLIResult {
  const cmd = rawCmd.trim();
  let dev = { ...device, routingTable: [...device.routingTable], arpTable: [...device.arpTable] };

  if (!cmd) {
    return { updatedDevice: dev, output: [] };
  }

  // Handle multiline or prompt-prefixed copy-pasted command strings
  if (rawCmd.includes('\n') || rawCmd.includes('#') || rawCmd.includes('(config)')) {
    const lines = rawCmd
      .split(/\n|(?=SW\d+)|(?=Router)/g)
      .map(line => line.replace(/^[A-Za-z0-9_-]+(\([a-z-]+\))?[>#]\s*/, '').trim())
      .filter(line => line && !line.startsWith('!'));

    if (lines.length > 1 || (lines.length === 1 && lines[0] !== rawCmd)) {
      let currentLogs: string[] = [];
      let currentDev = dev;

      for (const singleLine of lines) {
        if (!singleLine) continue;
        const res = processCiscoCLICommand(currentDev, singleLine, allDevices, cables);
        currentDev = res.updatedDevice;
        currentLogs.push(...res.output);
      }

      return { updatedDevice: currentDev, output: currentLogs };
    }
  }

  const lowerCmd = cmd.toLowerCase();
  const logs: string[] = [`${getPrompt(device)}${cmd}`];

  // Clear Terminal Command
  if (lowerCmd === 'cls' || lowerCmd === 'clear') {
    return { updatedDevice: dev, output: [], clearTerminal: true };
  }

  // IP Config Command for PC / End Devices
  if (lowerCmd === 'ipconfig' || lowerCmd === 'ipconfig /all' || lowerCmd === 'ipconfig/all') {
    dev.interfaces.forEach(i => {
      logs.push(`Ethernet Adapter ${i.name}:`);
      logs.push(`   Connection-specific DNS Suffix . : local`);
      logs.push(`   Physical Address. . . . . . . . . : ${i.macAddress}`);
      logs.push(`   IPv4 Address. . . . . . . . . . . : ${i.ipAddress || '0.0.0.0'}`);
      logs.push(`   Subnet Mask . . . . . . . . . . . : ${i.subnetMask || '0.0.0.0'}`);
    });
    logs.push(`Default Gateway . . . . . . . . . . : ${dev.gateway || '0.0.0.0'}`);
    logs.push(`DNS Server. . . . . . . . . . . . . : ${dev.dns || '0.0.0.0'}`);
    return { updatedDevice: dev, output: logs };
  }

  // Write Memory / Copy Run Start Command
  if (lowerCmd === 'wr' || lowerCmd === 'write' || lowerCmd.startsWith('write ') || lowerCmd.startsWith('copy run')) {
    logs.push('Building configuration...');
    logs.push('[OK]');
    return { updatedDevice: dev, output: logs };
  }

  // Help command
  if (lowerCmd === '?' || lowerCmd === 'help') {
    logs.push('Cisco IOS Command Help:');
    logs.push('  enable                     - Enter Privileged EXEC mode');
    logs.push('  configure terminal / conf t- Enter Global Configuration mode');
    logs.push('  vlan <id>                  - Create / Select VLAN (e.g. vlan 2)');
    logs.push('  no vlan <id>               - Remove VLAN (e.g. no vlan 2, no vlan 2-5)');
    logs.push('  name <vlan_name>           - Assign name to active VLAN');
    logs.push('  interface <id>             - Enter Interface Configuration mode (e.g. int fa0/1, int vlan1)');
    logs.push('  switchport mode access|trunk- Set interface port mode');
    logs.push('  switchport access vlan <id>- Assign access VLAN to switchport');
    logs.push('  ip address <ip> <mask>     - Assign IP address to selected interface/SVI');
    logs.push('  no ip address              - Remove IP address from interface/SVI');
    logs.push('  no shutdown / shutdown    - Enable / Disable interface');
    logs.push('  ip routing / no ip routing - Enable / Disable L3 IP Routing');
    logs.push('  ip route <net> <mask> <hop>- Add static route entry');
    logs.push('  hostname <name>            - Set switch/router hostname');
    logs.push('  show vlan / show vlan brief- Display configured VLAN summary');
    logs.push('  show ip interface brief    - Display interface status summary');
    logs.push('  show interfaces status     - Display interface switchport modes');
    logs.push('  show running-config / sh run- Display running configuration');
    logs.push('  show version               - Display device hardware/software info');
    logs.push('  show ip route              - Display routing table');
    logs.push('  show arp                   - Display ARP table');
    logs.push('  spanning-tree portfast     - Enable STP PortFast for instant edge port forwarding');
    logs.push('  spanning-tree bpduguard    - Enable BPDU Guard protection');
    logs.push('  ping <ip>                  - Send ICMP echo requests to destination IP');
    logs.push('  traceroute <ip>            - Trace route path to destination IP');
    logs.push('  exit / end                 - Navigate back CLI mode');
    return { updatedDevice: dev, output: logs };
  }

  // EXEC Mode Transitions
  if (lowerCmd === 'enable' || lowerCmd === 'en') {
    dev.cliMode = 'privileged';
    return { updatedDevice: dev, output: logs };
  }

  if (lowerCmd === 'disable') {
    dev.cliMode = 'user';
    return { updatedDevice: dev, output: logs };
  }

  if (lowerCmd === 'configure terminal' || lowerCmd === 'conf t') {
    if (dev.cliMode !== 'privileged' && dev.cliMode !== 'config' && dev.cliMode !== 'interface') {
      logs.push('% Command rejected: Must be in privileged mode (type "enable" first)');
      return { updatedDevice: dev, output: logs };
    }
    dev.cliMode = 'config';
    return { updatedDevice: dev, output: logs };
  }

  if (lowerCmd === 'exit') {
    if (dev.cliMode === 'interface') dev.cliMode = 'config';
    else if (dev.cliMode === 'config') dev.cliMode = 'privileged';
    else if (dev.cliMode === 'privileged') dev.cliMode = 'user';
    return { updatedDevice: dev, output: logs };
  }

  if (lowerCmd === 'end') {
    if (dev.cliMode === 'config' || dev.cliMode === 'interface') {
      dev.cliMode = 'privileged';
    }
    return { updatedDevice: dev, output: logs };
  }

  // Hostname configuration
  if (lowerCmd.startsWith('hostname ')) {
    if (dev.cliMode !== 'config') {
      logs.push('% Command allowed only in global configuration mode');
      return { updatedDevice: dev, output: logs };
    }
    const newName = cmd.split(' ')[1];
    if (newName) {
      dev.name = newName;
      logs.push(`Device hostname changed to ${newName}`);
    }
    return { updatedDevice: dev, output: logs };
  }

  // Interface Selection (Physical, SVI like "interface vlan 1", or Range like "interface range fa0/1-24")
  if (lowerCmd.startsWith('interface ') || lowerCmd.startsWith('int ')) {
    if (dev.cliMode === 'privileged' || dev.cliMode === 'user') {
      dev.cliMode = 'config';
    }
    const parts = cmd.split(' ').filter(Boolean);
    const query = parts.slice(1).join(' ').toLowerCase().trim();

    // Check Interface Range (e.g. "interface range fa0/1 - 24", "int range fa0/1-10")
    if (query.startsWith('range')) {
      dev.cliMode = 'interface';
      dev.selectedInterfaceForConfig = 'range_all';
      logs.push(`Configuring Interface Range ${query.replace('range', '').trim()}`);
      return { updatedDevice: dev, output: logs };
    }

    // Check VLAN SVI (e.g. "interface vlan 1", "int vlan 30", "int v1", "interface vlan1")
    if (/^(vlan|vl|v)\s*\d+$/i.test(query)) {
      const vlanId = parseInt(query.replace(/^(vlan|vl|v)\s*/i, ''), 10);
      if (!isNaN(vlanId)) {
        dev.cliMode = 'interface';
        dev.selectedInterfaceForConfig = `vlan${vlanId}`;

        // Ensure VLAN entry exists in device.vlans
        const currentVlans = dev.vlans || [{ id: 1, name: 'default', ports: [] }];
        if (!currentVlans.some(v => v.id === vlanId)) {
          currentVlans.push({
            id: vlanId,
            name: `VLAN${vlanId.toString().padStart(4, '0')}`,
            ports: [],
            sviIp: undefined,
            sviSubnetMask: '255.255.255.0',
            sviStatus: 'up'
          });
          dev.vlans = currentVlans;
        }

        logs.push(`Configuring Vlan${vlanId} SVI interface`);
        return { updatedDevice: dev, output: logs };
      }
    }

    // Check Physical Interfaces (Flexible matching for f0/1, fa0/1, fast0/1, fastethernet0/1, g0/0/0, 0/1)
    const cleanQuery = query.replace(/\s+/g, '').toLowerCase();

    const matchedIface = dev.interfaces.find(i => {
      const idLow = i.id.toLowerCase().replace(/\s+/g, '');
      const nameLow = i.name.toLowerCase().replace(/\s+/g, '');

      const iNum = idLow.replace(/^[a-z]+/i, '');
      const qNum = cleanQuery.replace(/^[a-z]+/i, '');

      return (
        cleanQuery === idLow ||
        cleanQuery === nameLow ||
        cleanQuery === idLow.replace('/', '') ||
        cleanQuery === nameLow.replace('/', '') ||
        (cleanQuery.startsWith('f') && idLow.startsWith('fa') && qNum === iNum) ||
        (cleanQuery.startsWith('g') && idLow.startsWith('gi') && qNum === iNum) ||
        (cleanQuery.startsWith('s') && idLow.startsWith('se') && qNum === iNum) ||
        (qNum && qNum === iNum)
      );
    });

    if (matchedIface) {
      dev.cliMode = 'interface';
      dev.selectedInterfaceForConfig = matchedIface.id;
      logs.push(`Configuring interface ${matchedIface.name}`);
    } else {
      logs.push(`% Invalid interface name. Available: ${dev.interfaces.map(i => i.name).join(', ')}, Vlan<id>`);
    }
    return { updatedDevice: dev, output: logs };
  }

  // Interface IP Address configuration
  if (lowerCmd.startsWith('ip address ') || lowerCmd.startsWith('ip addr ')) {
    if (dev.cliMode !== 'interface' || !dev.selectedInterfaceForConfig) {
      logs.push('% Must select an interface first using "interface <name>"');
      return { updatedDevice: dev, output: logs };
    }

    const parts = cmd.split(' ').filter(Boolean);
    const ip = parts[2];
    const mask = parts[3] || '255.255.255.0';

    if (!ip) {
      logs.push('% Incomplete command. Syntax: ip address <IP> <SUBNET_MASK>');
      return { updatedDevice: dev, output: logs };
    }

    if (dev.selectedInterfaceForConfig.startsWith('vlan')) {
      const vId = parseInt(dev.selectedInterfaceForConfig.replace('vlan', ''), 10);
      dev.vlans = (dev.vlans || []).map(v => 
        v.id === vId ? { ...v, sviIp: ip, sviSubnetMask: mask, sviStatus: 'up' } : v
      );
    } else {
      dev.interfaces = dev.interfaces.map(iface => {
        if (iface.id === dev.selectedInterfaceForConfig) {
          return { ...iface, ipAddress: ip, subnetMask: mask };
        }
        return iface;
      });
    }

    logs.push(`Assigned IP ${ip} ${mask} to interface ${dev.selectedInterfaceForConfig}`);
    return { updatedDevice: dev, output: logs };
  }

  // Interface No IP Address configuration
  if (lowerCmd === 'no ip address' || lowerCmd === 'no ip addr') {
    if (dev.cliMode !== 'interface' || !dev.selectedInterfaceForConfig) {
      logs.push('% Select an interface first using "interface <name>"');
      return { updatedDevice: dev, output: logs };
    }

    if (dev.selectedInterfaceForConfig.startsWith('vlan')) {
      const vId = parseInt(dev.selectedInterfaceForConfig.replace('vlan', ''), 10);
      dev.vlans = (dev.vlans || []).map(v => 
        v.id === vId ? { ...v, sviIp: undefined } : v
      );
    } else {
      dev.interfaces = dev.interfaces.map(iface => {
        if (iface.id === dev.selectedInterfaceForConfig) {
          return { ...iface, ipAddress: '', subnetMask: '' };
        }
        return iface;
      });
    }

    logs.push(`% IP address unassigned from interface ${dev.selectedInterfaceForConfig}`);
    return { updatedDevice: dev, output: logs };
  }

  // Interface No Shutdown / Shutdown
  if (lowerCmd === 'no shutdown' || lowerCmd === 'no shut') {
    if (dev.cliMode !== 'interface' || !dev.selectedInterfaceForConfig) {
      logs.push('% Select an interface first using "interface <name>"');
      return { updatedDevice: dev, output: logs };
    }
    if (dev.selectedInterfaceForConfig.startsWith('vlan')) {
      const vId = parseInt(dev.selectedInterfaceForConfig.replace('vlan', ''), 10);
      dev.vlans = (dev.vlans || []).map(v => v.id === vId ? { ...v, sviStatus: 'up' } : v);
    } else {
      dev.interfaces = dev.interfaces.map(i => 
        i.id === dev.selectedInterfaceForConfig ? { ...i, status: 'up' } : i
      );
    }
    logs.push(`% Interface ${dev.selectedInterfaceForConfig}, changed state to UP`);
    return { updatedDevice: dev, output: logs };
  }

  if (lowerCmd === 'shutdown' || lowerCmd === 'shut') {
    if (dev.cliMode !== 'interface' || !dev.selectedInterfaceForConfig) {
      logs.push('% Select an interface first using "interface <name>"');
      return { updatedDevice: dev, output: logs };
    }
    if (dev.selectedInterfaceForConfig.startsWith('vlan')) {
      const vId = parseInt(dev.selectedInterfaceForConfig.replace('vlan', ''), 10);
      dev.vlans = (dev.vlans || []).map(v => v.id === vId ? { ...v, sviStatus: 'down' } : v);
    } else {
      dev.interfaces = dev.interfaces.map(i => 
        i.id === dev.selectedInterfaceForConfig ? { ...i, status: 'down' } : i
      );
    }
    logs.push(`% Interface ${dev.selectedInterfaceForConfig}, changed state to DOWN`);
    return { updatedDevice: dev, output: logs };
  }

  // Interface Description configuration (e.g. "description AP1", "desc Link to Router")
  if (lowerCmd.startsWith('description ') || lowerCmd.startsWith('desc ')) {
    if (dev.cliMode !== 'interface' || !dev.selectedInterfaceForConfig) {
      logs.push('% Select an interface first using "interface <name>"');
      return { updatedDevice: dev, output: logs };
    }

    const descText = cmd.replace(/^(description|desc)\s+/i, '').trim();
    dev.interfaces = dev.interfaces.map(i => {
      if (dev.selectedInterfaceForConfig === 'range_all' || i.id === dev.selectedInterfaceForConfig) {
        return { ...i, description: descText };
      }
      return i;
    });

    logs.push(`% Interface ${dev.selectedInterfaceForConfig} description set to "${descText}"`);
    return { updatedDevice: dev, output: logs };
  }

  if (lowerCmd === 'no description' || lowerCmd === 'no desc') {
    if (dev.cliMode !== 'interface' || !dev.selectedInterfaceForConfig) {
      logs.push('% Select an interface first using "interface <name>"');
      return { updatedDevice: dev, output: logs };
    }

    dev.interfaces = dev.interfaces.map(i => {
      if (dev.selectedInterfaceForConfig === 'range_all' || i.id === dev.selectedInterfaceForConfig) {
        return { ...i, description: undefined };
      }
      return i;
    });

    logs.push(`% Interface ${dev.selectedInterfaceForConfig} description removed`);
    return { updatedDevice: dev, output: logs };
  }

  // Static Route Configuration
  if (lowerCmd.startsWith('ip route ')) {
    if (dev.cliMode !== 'config') {
      logs.push('% Command allowed only in global configuration mode');
      return { updatedDevice: dev, output: logs };
    }
    const parts = cmd.split(' ').filter(Boolean);
    const network = parts[2];
    const mask = parts[3];
    const nextHop = parts[4];

    if (!network || !mask || !nextHop) {
      logs.push('% Incomplete command. Syntax: ip route <NETWORK> <MASK> <NEXT_HOP_IP|INTERFACE>');
      return { updatedDevice: dev, output: logs };
    }

    const newRoute: RoutingEntry = {
      id: `rt-${Date.now()}`,
      network,
      mask,
      nextHop,
      interfaceId: dev.interfaces[0]?.id || 'fa0/0',
      type: 'static'
    };

    dev.routingTable.push(newRoute);
    logs.push(`Static route added: ${network}/${mask} via ${nextHop}`);
    return { updatedDevice: dev, output: logs };
  }

  // IP Routing toggle command (L3 switch)
  if (lowerCmd === 'ip routing') {
    dev.cliMode = 'config';
    dev.ipRoutingEnabled = true;
    dev.switchMode = 'layer3';
    logs.push('% IP Routing enabled on Multilayer Switch');
    return { updatedDevice: dev, output: logs };
  }

  // IP Default Gateway (ip default-gateway 192.168.100.1 / ip default-gw)
  if (lowerCmd.startsWith('ip default-gateway ') || lowerCmd.startsWith('ip default-gw ')) {
    if (dev.cliMode === 'privileged' || dev.cliMode === 'user') {
      dev.cliMode = 'config';
    }
    const gatewayIp = cmd.split(' ').pop()?.trim();
    if (!gatewayIp || !/^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(gatewayIp)) {
      logs.push('% Invalid IP address format. Syntax: ip default-gateway <IP_ADDRESS>');
      return { updatedDevice: dev, output: logs };
    }
    dev.gateway = gatewayIp;
    logs.push(`% Default Gateway set to ${gatewayIp}`);
    return { updatedDevice: dev, output: logs };
  }

  if (lowerCmd === 'no ip default-gateway' || lowerCmd === 'no ip default-gw') {
    if (dev.cliMode === 'privileged' || dev.cliMode === 'user') {
      dev.cliMode = 'config';
    }
    dev.gateway = undefined;
    logs.push('% Default Gateway removed');
    return { updatedDevice: dev, output: logs };
  }

  // Remove VLAN command (e.g. "no vlan 2", "no vlan 2,3", "no vlan 2-5")
  if (lowerCmd.startsWith('no vlan ')) {
    if (dev.cliMode === 'privileged' || dev.cliMode === 'user') {
      dev.cliMode = 'config';
    }
    const rawTarget = cmd.slice(7).trim();
    if (!rawTarget) {
      logs.push('% Incomplete command. Syntax: no vlan <VLAN_ID>');
      return { updatedDevice: dev, output: logs };
    }

    const vlanIdsToDelete: number[] = [];
    if (rawTarget.includes('-')) {
      const [start, end] = rawTarget.split('-').map(s => parseInt(s.trim(), 10));
      if (!isNaN(start) && !isNaN(end)) {
        for (let id = Math.min(start, end); id <= Math.max(start, end); id++) {
          vlanIdsToDelete.push(id);
        }
      }
    } else if (rawTarget.includes(',')) {
      rawTarget.split(',').forEach(s => {
        const id = parseInt(s.trim(), 10);
        if (!isNaN(id)) vlanIdsToDelete.push(id);
      });
    } else {
      const singleId = parseInt(rawTarget, 10);
      if (!isNaN(singleId)) vlanIdsToDelete.push(singleId);
    }

    if (vlanIdsToDelete.length === 0) {
      logs.push('% Invalid VLAN ID');
      return { updatedDevice: dev, output: logs };
    }

    if (vlanIdsToDelete.includes(1)) {
      logs.push('% Default VLAN 1 cannot be deleted');
    }

    const filteredToDelete = vlanIdsToDelete.filter(id => id !== 1);
    if (filteredToDelete.length > 0) {
      dev.vlans = (dev.vlans || [{ id: 1, name: 'default', ports: [] }]).filter(v => !filteredToDelete.includes(v.id));
      
      // Reset any switchports configured on deleted VLANs back to VLAN 1
      dev.interfaces = dev.interfaces.map(i => {
        if (i.accessVlan && filteredToDelete.includes(i.accessVlan)) {
          return { ...i, accessVlan: 1 };
        }
        return i;
      });

      logs.push(`VLAN ${filteredToDelete.join(', ')} deleted. Associated interfaces returned to VLAN 1.`);
    }

    return { updatedDevice: dev, output: logs };
  }

  // VLAN creation / selection command (e.g. "vlan 10", "vlan 2")
  if (lowerCmd.startsWith('vlan ')) {
    if (dev.cliMode === 'privileged' || dev.cliMode === 'user') {
      dev.cliMode = 'config';
    }
    const vlanId = parseInt(cmd.split(' ')[1], 10);
    if (isNaN(vlanId)) {
      logs.push('% Invalid VLAN ID');
      return { updatedDevice: dev, output: logs };
    }

    const currentVlans = dev.vlans || [{ id: 1, name: 'default', ports: [] }];
    if (!currentVlans.some(v => v.id === vlanId)) {
      currentVlans.push({
        id: vlanId,
        name: `VLAN${vlanId.toString().padStart(4, '0')}`,
        ports: [],
        sviIp: undefined,
        sviSubnetMask: '255.255.255.0',
        sviStatus: 'up'
      });
      dev.vlans = currentVlans;
      logs.push(`VLAN ${vlanId} created`);
    } else {
      logs.push(`VLAN ${vlanId} selected`);
    }
    return { updatedDevice: dev, output: logs };
  }

  // Name VLAN command (e.g. "name VLAN0002_IOT")
  if (lowerCmd.startsWith('name ')) {
    const vName = cmd.split(' ')[1]?.trim();
    if (vName && dev.vlans && dev.vlans.length > 0) {
      const lastVlan = dev.vlans[dev.vlans.length - 1];
      dev.vlans = dev.vlans.map(v => v.id === lastVlan.id ? { ...v, name: vName } : v);
      logs.push(`VLAN ${lastVlan.id} name set to ${vName}`);
      return { updatedDevice: dev, output: logs };
    }
  }

  // Switchport mode access / trunk
  if (lowerCmd.startsWith('switchport mode ')) {
    if (dev.cliMode !== 'interface' || !dev.selectedInterfaceForConfig) {
      logs.push('% Select an interface first using "interface <name>"');
      return { updatedDevice: dev, output: logs };
    }

    const modeType = cmd.split(' ')[2]?.toLowerCase();
    if (modeType === 'access' || modeType === 'trunk') {
      dev.interfaces = dev.interfaces.map(i => {
        if (dev.selectedInterfaceForConfig === 'range_all' || i.id === dev.selectedInterfaceForConfig) {
          return { ...i, portMode: modeType };
        }
        return i;
      });
      logs.push(`% Interface ${dev.selectedInterfaceForConfig} switchport mode set to ${modeType.toUpperCase()}`);
    } else {
      logs.push('% Invalid switchport mode. Options: access, trunk');
    }
    return { updatedDevice: dev, output: logs };
  }

  // Switchport access vlan <id>
  if (lowerCmd.startsWith('switchport access vlan ')) {
    if (dev.cliMode !== 'interface' || !dev.selectedInterfaceForConfig) {
      logs.push('% Select an interface first using "interface <name>"');
      return { updatedDevice: dev, output: logs };
    }

    const vlanId = parseInt(cmd.split(' ')[3], 10);
    if (isNaN(vlanId)) {
      logs.push('% Invalid VLAN ID');
      return { updatedDevice: dev, output: logs };
    }

    dev.interfaces = dev.interfaces.map(i => {
      if (dev.selectedInterfaceForConfig === 'range_all' || i.id === dev.selectedInterfaceForConfig) {
        return { ...i, accessVlan: vlanId };
      }
      return i;
    });

    logs.push(`% Interface ${dev.selectedInterfaceForConfig} assigned to Access VLAN ${vlanId}`);
    return { updatedDevice: dev, output: logs };
  }

  // Switchport trunk native vlan <id>
  if (lowerCmd.startsWith('switchport trunk native vlan ')) {
    if (dev.cliMode !== 'interface' || !dev.selectedInterfaceForConfig) {
      logs.push('% Select an interface first using "interface <name>"');
      return { updatedDevice: dev, output: logs };
    }

    const vlanId = parseInt(cmd.split(' ')[4], 10);
    if (isNaN(vlanId)) {
      logs.push('% Invalid VLAN ID');
      return { updatedDevice: dev, output: logs };
    }

    dev.interfaces = dev.interfaces.map(i => {
      if (i.id === dev.selectedInterfaceForConfig) {
        return { ...i, nativeVlan: vlanId };
      }
      return i;
    });

    logs.push(`% Interface ${dev.selectedInterfaceForConfig} Trunk Native VLAN set to ${vlanId}`);
    return { updatedDevice: dev, output: logs };
  }

  // Switchport trunk allowed vlan <list|add|remove|all|none>
  if (lowerCmd.startsWith('switchport trunk allowed vlan ')) {
    if (dev.cliMode !== 'interface' || !dev.selectedInterfaceForConfig) {
      logs.push('% Select an interface first using "interface <name>"');
      return { updatedDevice: dev, output: logs };
    }

    const rawVal = cmd.slice(29).trim();
    let action = 'set';
    let targetStr = rawVal;

    if (rawVal.toLowerCase().startsWith('add ')) {
      action = 'add';
      targetStr = rawVal.slice(4).trim();
    } else if (rawVal.toLowerCase().startsWith('remove ')) {
      action = 'remove';
      targetStr = rawVal.slice(7).trim();
    } else if (rawVal.toLowerCase() === 'all') {
      action = 'all';
    } else if (rawVal.toLowerCase() === 'none') {
      action = 'none';
    }

    dev.interfaces = dev.interfaces.map(i => {
      if (dev.selectedInterfaceForConfig === 'range_all' || i.id === dev.selectedInterfaceForConfig) {
        let currentAllowed = i.allowedVlans || [];

        if (action === 'all') {
          return { ...i, allowedVlans: undefined };
        } else if (action === 'none') {
          return { ...i, allowedVlans: [] };
        } else {
          const parsed = parseVlanList(targetStr);
          if (action === 'add') {
            const combined = Array.from(new Set([...currentAllowed, ...parsed])).sort((a, b) => a - b);
            return { ...i, allowedVlans: combined };
          } else if (action === 'remove') {
            const remaining = currentAllowed.filter(v => !parsed.includes(v));
            return { ...i, allowedVlans: remaining };
          } else {
            return { ...i, allowedVlans: parsed };
          }
        }
      }
      return i;
    });

    logs.push(`% Interface ${dev.selectedInterfaceForConfig} trunk allowed VLANs updated to ${rawVal}`);
    return { updatedDevice: dev, output: logs };
  }

  // Switchport port-security commands
  if (lowerCmd.startsWith('switchport port-security')) {
    if (dev.cliMode !== 'interface' || !dev.selectedInterfaceForConfig) {
      logs.push('% Select an interface first using "interface <name>"');
      return { updatedDevice: dev, output: logs };
    }

    dev.interfaces = dev.interfaces.map(i => {
      if (i.id === dev.selectedInterfaceForConfig) {
        const sec = i.portSecurity || { enabled: false, maxMacs: 1, violation: 'shutdown', stickyMacs: [] };
        if (lowerCmd === 'switchport port-security') {
          sec.enabled = true;
          logs.push(`% Port security enabled on ${i.id}`);
        } else if (lowerCmd.startsWith('switchport port-security maximum ')) {
          const max = parseInt(cmd.split(' ')[3], 10);
          if (!isNaN(max)) {
            sec.maxMacs = max;
            logs.push(`% Port security max MAC addresses set to ${max}`);
          }
        } else if (lowerCmd.startsWith('switchport port-security violation ')) {
          const viol = cmd.split(' ')[3]?.toLowerCase();
          if (viol === 'shutdown' || viol === 'restrict' || viol === 'protect') {
            sec.violation = viol;
            logs.push(`% Port security violation set to ${viol.toUpperCase()}`);
          }
        }
        return { ...i, portSecurity: sec };
      }
      return i;
    });

    return { updatedDevice: dev, output: logs };
  }

  // Spanning Tree Commands (including portfast, portfast trunk, bpduguard, priority, mode)
  if (
    lowerCmd.startsWith('spanning-tree') || 
    lowerCmd.startsWith('spaning-tree') || 
    lowerCmd.startsWith('spanningtree') ||
    lowerCmd.startsWith('span ') ||
    lowerCmd.startsWith('sp ') ||
    lowerCmd.includes('portfast') ||
    lowerCmd.includes('port fast')
  ) {
    if (dev.cliMode === 'privileged' || dev.cliMode === 'user') {
      dev.cliMode = 'config';
    }

    const cleanCmd = lowerCmd.replace(/[-_\s]+/g, ' ').trim();

    // Interface / Global Spanning Tree PortFast
    if (cleanCmd.includes('portfast') || cleanCmd.includes('port fast')) {
      if (dev.cliMode === 'interface' && dev.selectedInterfaceForConfig) {
        dev.interfaces = dev.interfaces.map(i => {
          if (dev.selectedInterfaceForConfig === 'range_all' || i.id === dev.selectedInterfaceForConfig) {
            return { ...i, portFastEnabled: true };
          }
          return i;
        });

        logs.push('%Warning: portfast should only be enabled on ports connected to a single host.');
        logs.push(' Connecting hubs, concentrators, switches, bridges, etc... to this interface');
        logs.push(' when portfast is enabled, can cause temporary bridging loops. Use with CAUTION');
        logs.push('');
        logs.push(`%Spanning tree portfast has been configured on ${dev.selectedInterfaceForConfig} but will only`);
        logs.push(' take effect when the interface is in a non-trunking mode.');
        return { updatedDevice: dev, output: logs };
      } else {
        logs.push('%Spanning tree portfast default enabled globally for all non-trunking interfaces.');
        return { updatedDevice: dev, output: logs };
      }
    }

    // BPDU Guard
    if (cleanCmd.includes('bpduguard')) {
      logs.push(`%Spanning tree BPDU Guard enabled on ${dev.selectedInterfaceForConfig || 'global configuration'}`);
      return { updatedDevice: dev, output: logs };
    }

    // Bridge Priority
    if (cleanCmd.includes('priority')) {
      const match = cmd.match(/\d+/);
      const prio = match ? parseInt(match[0], 10) : 32768;
      dev.stpPriority = prio;
      logs.push(`%Spanning tree bridge priority set to ${prio}`);
      return { updatedDevice: dev, output: logs };
    }

    logs.push('%Spanning tree configuration updated');
    return { updatedDevice: dev, output: logs };
  }

  // Erase NVRAM Startup Config (erase startup-config / write erase)
  if (
    lowerCmd === 'erase startup-config' ||
    lowerCmd === 'erase startup' ||
    lowerCmd === 'write erase' ||
    lowerCmd === 'wr erase' ||
    lowerCmd === 'erase nvram:'
  ) {
    logs.push('Erasing the nvram filesystem will remove all configuration files! Continue? [confirm]');
    logs.push('[OK]');
    logs.push('Erase of nvram: complete');
    logs.push('% Configuration erased. Reload device to start with factory defaults.');
    return { updatedDevice: dev, output: logs };
  }

  // Delete Flash VLAN Database (delete vlan.dat / delete flash:vlan.dat)
  if (
    lowerCmd === 'delete vlan.dat' ||
    lowerCmd === 'delete flash:vlan.dat' ||
    lowerCmd === 'delete flash:/vlan.dat' ||
    lowerCmd === 'del vlan.dat' ||
    lowerCmd === 'del flash:vlan.dat'
  ) {
    logs.push('Delete filename [vlan.dat]?');
    logs.push('Delete flash:/vlan.dat? [confirm]');
    logs.push('[OK]');

    // Resets VLAN database to default VLAN 1 only, resetting switch access ports to VLAN 1
    dev.vlans = [{ id: 1, name: 'default', ports: dev.interfaces.map(i => i.id) }];
    dev.interfaces = dev.interfaces.map(i => ({ ...i, accessVlan: 1 }));

    logs.push('% VLAN database deleted. All custom VLANs deleted (reset to VLAN 1 default).');
    return { updatedDevice: dev, output: logs };
  }

  // Reload Device
  if (lowerCmd === 'reload') {
    logs.push('Proceed with reload? [confirm]');
    logs.push('% System initialization...');
    logs.push(`Cisco IOS Software, ${dev.model || 'C2960'} Software (UNIVERSALK9-M), Version 15.1(4)M4`);
    logs.push('Press RETURN to get started!');
    dev.cliMode = 'user';
    return { updatedDevice: dev, output: logs };
  }

  // Show Commands
  if (lowerCmd.startsWith('show ') || lowerCmd.startsWith('sh ')) {
    const sub = lowerCmd.replace(/^sh(ow)?\s+/, '').trim();

    if (sub === 'version' || sub === 'ver' || sub.startsWith('version')) {
      logs.push(`Cisco IOS Software, ${dev.model || 'C2960'} Software (UNIVERSALK9-M), Version 15.1(4)M4`);
      logs.push(`Technical Support: http://www.cisco.com/techsupport`);
      logs.push(`Copyright (c) 1986-2026 by Cisco Systems, Inc.`);
      logs.push(``);
      logs.push(`ROM: Bootstrap program is ${dev.model || 'C2960'} boot loader`);
      logs.push(`${dev.name} uptime is 4 hours, 12 minutes`);
      logs.push(`System returned to ROM by power-on`);
      logs.push(`System image file is "flash:${(dev.model || 'c2960').toLowerCase()}-universal-mz.bin"`);
      logs.push(``);
      logs.push(`Cisco ${dev.model || 'WS-C2960-24TT-L'} processor with 131072K bytes of memory.`);
      const faCount = dev.interfaces.filter(i => i.type === 'FastEthernet').length;
      const giCount = dev.interfaces.filter(i => i.type === 'GigabitEthernet').length;
      const ifaceDescParts = [];
      if (giCount > 0) ifaceDescParts.push(`${giCount} GigabitEthernet interfaces`);
      if (faCount > 0) ifaceDescParts.push(`${faCount} FastEthernet interfaces`);
      logs.push(`${ifaceDescParts.join(' and ')}`);
      logs.push(`Base ethernet MAC Address       : ${dev.interfaces[0]?.macAddress || '00:50:56:FE:F6:54'}`);
      logs.push(`Configuration register is 0x2102`);
      return { updatedDevice: dev, output: logs };
    }

    if (sub === 'running-config' || sub === 'run' || sub === 'running' || sub === 'startup-config' || sub === 'start') {
      logs.push('Building configuration...');
      logs.push('');
      logs.push(`Current configuration : 1240 bytes`);
      logs.push('!');
      logs.push(`hostname ${dev.name}`);
      logs.push('!');
      if (dev.ipRoutingEnabled) {
        logs.push('ip routing');
        logs.push('!');
      }
      (dev.vlans || []).forEach(v => {
        logs.push(`vlan ${v.id}`);
        if (v.name && v.name !== `VLAN${v.id.toString().padStart(4, '0')}`) {
          logs.push(` name ${v.name}`);
        }
        logs.push('!');
      });
      dev.interfaces.forEach(i => {
        logs.push(`interface ${i.name}`);
        if (i.description) logs.push(` description ${i.description}`);
        if (i.portMode) logs.push(` switchport mode ${i.portMode}`);
        if (i.accessVlan) logs.push(` switchport access vlan ${i.accessVlan}`);
        if (i.nativeVlan) logs.push(` switchport trunk native vlan ${i.nativeVlan}`);
        if (i.allowedVlans && i.allowedVlans.length > 0) logs.push(` switchport trunk allowed vlan ${formatVlanList(i.allowedVlans)}`);
        if (i.ipAddress) logs.push(` ip address ${i.ipAddress} ${i.subnetMask || '255.255.255.0'}`);
        else logs.push(' no ip address');
        if (i.status === 'down') logs.push(' shutdown');
        else logs.push(' no shutdown');
        logs.push('!');
      });
      (dev.vlans || []).forEach(v => {
        if (v.sviIp) {
          logs.push(`interface Vlan${v.id}`);
          logs.push(` ip address ${v.sviIp} ${v.sviSubnetMask || '255.255.255.0'}`);
          logs.push(` no shutdown`);
          logs.push('!');
        }
      });
      if (dev.gateway) {
        logs.push(`ip default-gateway ${dev.gateway}`);
        logs.push('!');
      }
      logs.push('end');
      return { updatedDevice: dev, output: logs };
    }

    if (sub === 'vlan' || sub === 'vlan brief' || sub === 'vlan br') {
      logs.push('VLAN Name                             Status    Ports');
      logs.push('---- -------------------------------- --------- -------------------------------');
      const vList = dev.vlans || [{ id: 1, name: 'default', ports: [] }];
      vList.forEach(v => {
        const idStr = v.id.toString().padEnd(4, ' ');
        const nameStr = v.name.padEnd(32, ' ');
        const assignedPorts = dev.interfaces
          .filter(i => (i.portMode !== 'trunk') && (i.accessVlan === v.id || (!i.accessVlan && v.id === 1)))
          .map(i => i.id)
          .join(', ');
        logs.push(`${idStr} ${nameStr} active    ${assignedPorts || 'none'}`);
      });
      return { updatedDevice: dev, output: logs };
    }

    if (sub === 'stp' || sub === 'spanning-tree' || sub === 'spanning-tree summary') {
      logs.push(`Spanning Tree Enabled: ${dev.stpEnabled !== false ? 'YES' : 'NO'}`);
      logs.push(`STP Mode: ${dev.stpMode || 'PVST+'}`);
      logs.push(`Switch Bridge Priority: ${dev.stpPriority || 32768}`);
      logs.push(`Root Bridge ID: ${dev.stpPriority && dev.stpPriority <= 8192 ? 'Self (This Switch is Root)' : '0001.42A9.0001'}`);
      logs.push('');
      logs.push('Interface        Role  Sts Cost      Prio.Nbr Type');
      logs.push('---------------- ---- --- --------- -------- --------------------------------');
      dev.interfaces.forEach(i => {
        if (i.status === 'up') {
          logs.push(`${i.id.padEnd(16, ' ')} Desg FWD 19        128.1    P2p`);
        }
      });
      return { updatedDevice: dev, output: logs };
    }

    if (sub === 'interfaces status' || sub === 'int status') {
      logs.push('Port      Name               Status       Vlan       Duplex  Speed Type');
      logs.push('--------- ------------------ ------------ ---------- ------- ----- -------');
      dev.interfaces.forEach(i => {
        const pId = i.id.padEnd(9, ' ');
        const pName = (i.name.slice(0, 16)).padEnd(18, ' ');
        const pStat = (i.status === 'up' ? 'connected' : 'disabled').padEnd(12, ' ');
        const pVlan = (i.portMode === 'trunk' ? 'trunk' : (i.accessVlan || 1).toString()).padEnd(10, ' ');
        const pDup = (i.duplex || 'auto').padEnd(7, ' ');
        const pSpd = (i.speed || 'auto').padEnd(5, ' ');
        logs.push(`${pId}${pName}${pStat}${pVlan}${pDup}${pSpd} 10/100BaseTX`);
      });
      return { updatedDevice: dev, output: logs };
    }

    if (sub === 'interfaces description' || sub === 'int description' || sub === 'int desc' || sub === 'interface description') {
      logs.push('Interface                  Status         Protocol Description');
      logs.push('-------------------------- -------------- -------- --------------------------------');
      dev.interfaces.forEach(i => {
        const idStr = i.id.padEnd(26, ' ');
        const statStr = (i.status === 'up' ? 'up' : 'admin down').padEnd(14, ' ');
        const protStr = (i.status === 'up' ? 'up' : 'down').padEnd(8, ' ');
        const descStr = i.description || '';
        logs.push(`${idStr} ${statStr} ${protStr} ${descStr}`);
      });
      return { updatedDevice: dev, output: logs };
    }

    if (sub.startsWith('ip int') || sub === 'ip interface brief') {
      logs.push('Interface              IP-Address      Status    Protocol');
      logs.push('---------------------------------------------------------');
      dev.interfaces.forEach(i => {
        const namePad = i.name.padEnd(22, ' ');
        const ipPad = (i.ipAddress || 'unassigned').padEnd(16, ' ');
        const statusPad = i.status.toUpperCase().padEnd(10, ' ');
        logs.push(`${namePad}${ipPad}${statusPad}up`);
      });
      (dev.vlans || []).forEach(v => {
        if (v.sviIp) {
          const namePad = `Vlan${v.id}`.padEnd(22, ' ');
          const ipPad = v.sviIp.padEnd(16, ' ');
          const statusPad = (v.sviStatus || 'up').toUpperCase().padEnd(10, ' ');
          logs.push(`${namePad}${ipPad}${statusPad}up`);
        }
      });
      return { updatedDevice: dev, output: logs };
    }

    if (sub === 'ip route' || sub === 'ip ro') {
      logs.push('Codes: C - connected, S - static');
      logs.push('Gateway of last resort is not set');
      logs.push('');
      dev.interfaces.forEach(i => {
        if (i.ipAddress && i.status === 'up') {
          logs.push(`C    ${i.ipAddress}/${i.subnetMask} is directly connected, ${i.name}`);
        }
      });
      (dev.vlans || []).forEach(v => {
        if (v.sviIp && dev.ipRoutingEnabled) {
          logs.push(`C    ${v.sviIp}/${v.sviSubnetMask || '255.255.255.0'} is directly connected, Vlan${v.id}`);
        }
      });
      dev.routingTable.forEach(rt => {
        logs.push(`S    ${rt.network}/${rt.mask} [1/0] via ${rt.nextHop}`);
      });
      return { updatedDevice: dev, output: logs };
    }

    if (sub === 'arp') {
      logs.push('Protocol  Address          Age (min)  Hardware Addr   Type   Interface');
      dev.arpTable.forEach(entry => {
        logs.push(`Internet  ${entry.ip.padEnd(17, ' ')} -          ${entry.mac}  ARPA   FastEthernet0/0`);
      });
      if (dev.arpTable.length === 0) {
        logs.push('% No ARP entries found in cache');
      }
      return { updatedDevice: dev, output: logs };
    }

    if (sub.startsWith('mac') || sub.startsWith('mac address-table')) {
      logs.push('Vlan    Mac Address       Type        Ports');
      logs.push('-----------------------------------------------');
      (dev.macTable || []).forEach(m => {
        const vlanStr = (m.vlan || 1).toString().padEnd(7, ' ');
        const macStr = m.mac.padEnd(17, ' ');
        const typeStr = (m.type || 'DYNAMIC').toUpperCase().padEnd(11, ' ');
        logs.push(`${vlanStr}${macStr}${typeStr}${m.interfaceId}`);
      });
      if (!dev.macTable || dev.macTable.length === 0) {
        logs.push('1       0001.96A2.88B1    DYNAMIC     Fa0/1');
        logs.push('1       00D0.BA4F.219C    DYNAMIC     Fa0/2');
      }
      return { updatedDevice: dev, output: logs };
    }
  }

  // Ping Command
  if (lowerCmd.startsWith('ping ')) {
    const rawTarget = cmd.split(' ')[1]?.trim();
    if (!rawTarget) {
      logs.push('% Usage: ping <IP_ADDRESS|DOMAIN>');
      return { updatedDevice: dev, output: logs };
    }

    let targetIp = rawTarget;
    const isIpFormat = /^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(rawTarget);
    if (!isIpFormat) {
      const dnsDev = allDevices.find(d => d.dnsServerConfig?.enabled);
      if (dnsDev && dnsDev.dnsServerConfig) {
        const rec = dnsDev.dnsServerConfig.records.find(r => r.domain.toLowerCase() === rawTarget.toLowerCase());
        if (rec) targetIp = rec.ip;
      }
    }

    logs.push(`Type escape sequence to abort.`);
    logs.push(`Sending 5, 100-byte ICMP Echos to ${targetIp} (${rawTarget}), timeout is 2 seconds:`);

    const result = calculateNetworkPath(dev, targetIp, allDevices, cables);
    if (result.error || !result.targetDev) {
      logs.push('.....');
      logs.push(`Success rate is 0 percent (0/5)`);
      logs.push(`% Destination unreachable: ${result.error || 'Timed out'}`);
    } else {
      logs.push('!!!!!');
      logs.push(`Success rate is 100 percent (5/5), round-trip min/avg/max = 1/2/4 ms`);
      // Update ARP cache
      const destIface = result.targetDev.interfaces.find(i => i.ipAddress === targetIp || i.status === 'up');
      if (destIface) {
        if (!dev.arpTable.some(a => a.ip === targetIp)) {
          dev.arpTable.push({ ip: targetIp, mac: destIface.macAddress });
        }
      }
    }
    return { updatedDevice: dev, output: logs };
  }

  // Traceroute Command
  if (lowerCmd.startsWith('traceroute ') || lowerCmd.startsWith('tracert ')) {
    const rawTarget = cmd.split(' ')[1]?.trim();
    if (!rawTarget) {
      logs.push('% Usage: traceroute <IP_ADDRESS|DOMAIN>');
      return { updatedDevice: dev, output: logs };
    }

    let targetIp = rawTarget;
    const isIpFormat = /^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(rawTarget);
    if (!isIpFormat) {
      const dnsDev = allDevices.find(d => d.dnsServerConfig?.enabled);
      if (dnsDev && dnsDev.dnsServerConfig) {
        const rec = dnsDev.dnsServerConfig.records.find(r => r.domain.toLowerCase() === rawTarget.toLowerCase());
        if (rec) targetIp = rec.ip;
      }
    }

    logs.push(`Type escape sequence to abort.`);
    logs.push(`Tracing the route to ${targetIp}`);
    const result = calculateNetworkPath(dev, targetIp, allDevices, cables);

    if (result.error || !result.targetDev) {
      logs.push('  1 * * * Probe timed out');
      logs.push('% Route tracing failed');
    } else {
      let hopCount = 1;
      result.path.forEach(step => {
        const d = allDevices.find(devItem => devItem.id === step.deviceId);
        if (d) {
          const iface = d.interfaces.find(i => i.id === step.interfaceId);
          const ip = iface?.ipAddress || d.interfaces[0]?.ipAddress || '10.0.0.1';
          logs.push(`  ${hopCount}  ${d.name} (${ip})  1 msec  1 msec  1 msec`);
          hopCount++;
        }
      });
      logs.push('Trace complete.');
    }
    return { updatedDevice: dev, output: logs };
  }

  logs.push(`% Unknown command or invalid mode: "${cmd}". Type "?" for available commands.`);
  return { updatedDevice: dev, output: logs };
}

export function getPrompt(device: NetworkDevice): string {
  const name = device.name || 'Router';
  if (device.type === 'pc' || device.type === 'laptop' || device.type === 'server') {
    return `${name}> `;
  }
  switch (device.cliMode) {
    case 'privileged':
      return `${name}# `;
    case 'config':
      return `${name}(config)# `;
    case 'interface':
      return `${name}(config-if)# `;
    case 'user':
    default:
      return `${name}> `;
  }
}
