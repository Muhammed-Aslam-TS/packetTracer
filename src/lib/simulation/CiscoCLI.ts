import { NetworkDevice, Cable, RoutingEntry } from '@/types/network';
import { calculateNetworkPath, findDeviceByIP } from './Engine';

export interface CLIResult {
  updatedDevice: NetworkDevice;
  output: string[];
  clearTerminal?: boolean;
}

export function processCiscoCLICommand(
  device: NetworkDevice,
  rawCmd: string,
  allDevices: NetworkDevice[],
  cables: Cable[]
): CLIResult {
  const cmd = rawCmd.trim();
  const lowerCmd = cmd.toLowerCase();
  const logs: string[] = [`${getPrompt(device)}${cmd}`];
  let dev = { ...device, routingTable: [...device.routingTable], arpTable: [...device.arpTable] };

  if (!cmd) {
    return { updatedDevice: dev, output: [] };
  }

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
    logs.push('  configure terminal         - Enter Global Configuration mode');
    logs.push('  interface <id>             - Enter Interface Configuration mode (e.g. int fa0/0)');
    logs.push('  ip address <ip> <mask>     - Assign IP address to selected interface');
    logs.push('  no shutdown                - Enable interface');
    logs.push('  shutdown                   - Disable interface');
    logs.push('  ip route <net> <mask> <hop>- Add static route entry');
    logs.push('  show ip interface brief    - Display interface status summary');
    logs.push('  show ip route              - Display routing table');
    logs.push('  show arp                   - Display ARP table');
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

  // Interface Selection
  if (lowerCmd.startsWith('interface ') || lowerCmd.startsWith('int ')) {
    if (dev.cliMode !== 'config' && dev.cliMode !== 'interface') {
      logs.push('% Command allowed only in global configuration mode');
      return { updatedDevice: dev, output: logs };
    }
    const parts = cmd.split(' ');
    const ifaceQuery = parts[1]?.toLowerCase() || '';

    const matchedIface = dev.interfaces.find(i => 
      i.id.toLowerCase() === ifaceQuery ||
      i.name.toLowerCase() === ifaceQuery ||
      i.name.toLowerCase().replace('/', '') === ifaceQuery ||
      (ifaceQuery.startsWith('fa') && i.id.startsWith('fa')) ||
      (ifaceQuery.startsWith('gi') && i.id.startsWith('gi'))
    );

    if (matchedIface) {
      dev.cliMode = 'interface';
      dev.selectedInterfaceForConfig = matchedIface.id;
      logs.push(`Configuring interface ${matchedIface.name}`);
    } else {
      logs.push(`% Invalid interface name. Available: ${dev.interfaces.map(i => i.name).join(', ')}`);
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

    dev.interfaces = dev.interfaces.map(iface => {
      if (iface.id === dev.selectedInterfaceForConfig) {
        return { ...iface, ipAddress: ip, subnetMask: mask };
      }
      return iface;
    });

    logs.push(`Assigned IP ${ip} ${mask} to interface ${dev.selectedInterfaceForConfig}`);
    return { updatedDevice: dev, output: logs };
  }

  // Interface No Shutdown / Shutdown
  if (lowerCmd === 'no shutdown' || lowerCmd === 'no shut') {
    if (dev.cliMode !== 'interface' || !dev.selectedInterfaceForConfig) {
      logs.push('% Select an interface first using "interface <name>"');
      return { updatedDevice: dev, output: logs };
    }
    dev.interfaces = dev.interfaces.map(i => 
      i.id === dev.selectedInterfaceForConfig ? { ...i, status: 'up' } : i
    );
    logs.push(`% Interface ${dev.selectedInterfaceForConfig}, changed state to UP`);
    return { updatedDevice: dev, output: logs };
  }

  if (lowerCmd === 'shutdown' || lowerCmd === 'shut') {
    if (dev.cliMode !== 'interface' || !dev.selectedInterfaceForConfig) {
      logs.push('% Select an interface first using "interface <name>"');
      return { updatedDevice: dev, output: logs };
    }
    dev.interfaces = dev.interfaces.map(i => 
      i.id === dev.selectedInterfaceForConfig ? { ...i, status: 'down' } : i
    );
    logs.push(`% Interface ${dev.selectedInterfaceForConfig}, changed state to DOWN`);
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
    if (dev.cliMode !== 'config') {
      logs.push('% Command allowed only in global configuration mode');
      return { updatedDevice: dev, output: logs };
    }
    dev.ipRoutingEnabled = true;
    dev.switchMode = 'layer3';
    logs.push('% IP Routing enabled on Multilayer Switch');
    return { updatedDevice: dev, output: logs };
  }

  if (lowerCmd === 'no ip routing') {
    if (dev.cliMode !== 'config') {
      logs.push('% Command allowed only in global configuration mode');
      return { updatedDevice: dev, output: logs };
    }
    dev.ipRoutingEnabled = false;
    logs.push('% IP Routing disabled');
    return { updatedDevice: dev, output: logs };
  }

  // VLAN creation command (e.g. "vlan 10")
  if (lowerCmd.startsWith('vlan ')) {
    if (dev.cliMode !== 'config') {
      logs.push('% Command allowed only in global configuration mode');
      return { updatedDevice: dev, output: logs };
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
        sviIp: `192.168.${vlanId}.1`,
        sviSubnetMask: '255.255.255.0',
        sviStatus: 'up'
      });
      dev.vlans = currentVlans;
      logs.push(`VLAN ${vlanId} created`);
    } else {
      logs.push(`VLAN ${vlanId} already exists`);
    }
    return { updatedDevice: dev, output: logs };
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
        if (i.id === dev.selectedInterfaceForConfig) {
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
      if (i.id === dev.selectedInterfaceForConfig) {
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

  // Show Commands
  if (lowerCmd.startsWith('show ') || lowerCmd.startsWith('sh ')) {
    const sub = lowerCmd.replace(/^sh(ow)?\s+/, '');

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
