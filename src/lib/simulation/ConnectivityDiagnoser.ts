import { NetworkDevice, Cable } from '@/types/network';

export interface DiagnosticIssue {
  id: string;
  severity: 'error' | 'warning' | 'info';
  cableId?: string;
  dev1Id: string;
  dev1Name: string;
  iface1Name: string;
  dev2Id: string;
  dev2Name: string;
  iface2Name: string;
  title: string;
  description: string;
  fixAction?: {
    label: string;
    type: 'align_vlan' | 'enable_trunk' | 'enable_port' | 'fix_ip';
    data: any;
  };
}

export function diagnoseNetworkTopology(
  devices: NetworkDevice[],
  cables: Cable[]
): DiagnosticIssue[] {
  const issues: DiagnosticIssue[] = [];

  cables.forEach((cable) => {
    const dev1 = devices.find(d => d.id === cable.fromDeviceId);
    const dev2 = devices.find(d => d.id === cable.toDeviceId);

    if (!dev1 || !dev2) return;

    const iface1 = dev1.interfaces.find(i => i.id === cable.fromInterfaceId);
    const iface2 = dev2.interfaces.find(i => i.id === cable.toInterfaceId);

    if (!iface1 || !iface2) return;

    // Check 1: Interface Shutdown / Down Status
    if (iface1.status === 'down' || iface2.status === 'down' || cable.status === 'down') {
      issues.push({
        id: `diag-down-${cable.id}`,
        severity: 'error',
        cableId: cable.id,
        dev1Id: dev1.id,
        dev1Name: dev1.name,
        iface1Name: iface1.name,
        dev2Id: dev2.id,
        dev2Name: dev2.name,
        iface2Name: iface2.name,
        title: `Port Shutdown on ${iface1.status === 'down' ? dev1.name : dev2.name}`,
        description: `Interface ${iface1.status === 'down' ? `${dev1.name} (${iface1.name})` : `${dev2.name} (${iface2.name})`} is administratively DOWN ('shutdown'). No packets can flow.`,
        fixAction: {
          label: '⚡ Enable Ports (no shutdown)',
          type: 'enable_port',
          data: { dev1Id: dev1.id, iface1Id: iface1.id, dev2Id: dev2.id, iface2Id: iface2.id, cableId: cable.id }
        }
      });
    }

    // Check 2: Switch-to-Switch VLAN Mismatch
    if (dev1.type === 'switch' && dev2.type === 'switch') {
      const mode1 = iface1.portMode || 'access';
      const mode2 = iface2.portMode || 'access';
      const vlan1 = iface1.accessVlan || 1;
      const vlan2 = iface2.accessVlan || 1;

      if (mode1 === 'access' && mode2 === 'access' && vlan1 !== vlan2) {
        issues.push({
          id: `diag-vlan-${cable.id}`,
          severity: 'error',
          cableId: cable.id,
          dev1Id: dev1.id,
          dev1Name: dev1.name,
          iface1Name: iface1.name,
          dev2Id: dev2.id,
          dev2Name: dev2.name,
          iface2Name: iface2.name,
          title: `Access VLAN Mismatch (VLAN ${vlan1} vs VLAN ${vlan2})`,
          description: `${dev1.name} (${iface1.name}) is on VLAN ${vlan1}, while ${dev2.name} (${iface2.name}) is on VLAN ${vlan2}. Traffic between these switches is blocked!`,
          fixAction: {
            label: `⚡ Set Switch-to-Switch Link to Trunk Mode`,
            type: 'enable_trunk',
            data: { dev1Id: dev1.id, iface1Id: iface1.id, dev2Id: dev2.id, iface2Id: iface2.id }
          }
        });
      }
    }

    // Check 3: Switch-to-EndDevice / AP VLAN Mismatch
    if (dev1.type === 'switch' && (dev2.type === 'pc' || dev2.type === 'laptop' || dev2.type === 'access-point' || dev2.type === 'server')) {
      const switchVlan = iface1.accessVlan || 1;
      if (dev2.interfaces[0]?.ipAddress && dev1.vlans) {
        const matchingSvi = dev1.vlans.find(v => v.id === switchVlan);
        if (matchingSvi && matchingSvi.sviIp) {
          const switchSubnet = matchingSvi.sviIp.split('.').slice(0, 3).join('.');
          const devSubnet = dev2.interfaces[0].ipAddress.split('.').slice(0, 3).join('.');
          if (switchSubnet !== devSubnet) {
            // Find correct VLAN ID on switch matching devSubnet
            const correctVlan = dev1.vlans.find(v => v.sviIp && v.sviIp.split('.').slice(0, 3).join('.') === devSubnet);
            issues.push({
              id: `diag-sub-${cable.id}`,
              severity: 'warning',
              cableId: cable.id,
              dev1Id: dev1.id,
              dev1Name: dev1.name,
              iface1Name: iface1.name,
              dev2Id: dev2.id,
              dev2Name: dev2.name,
              iface2Name: dev2.interfaces[0]?.name || 'fa0',
              title: `VLAN Assignment Mismatch for ${dev2.name}`,
              description: `${dev2.name} IP is ${dev2.interfaces[0].ipAddress} (${devSubnet}.0/24), but ${dev1.name} port (${iface1.name}) is assigned to VLAN ${switchVlan} (${matchingSvi.name}: ${matchingSvi.sviIp}).`,
              fixAction: {
                label: `⚡ Change ${dev1.name} (${iface1.name}) to VLAN ${correctVlan ? correctVlan.id : 'Matching'}`,
                type: 'align_vlan',
                data: { switchId: dev1.id, switchIfaceId: iface1.id, vlanId: correctVlan ? correctVlan.id : 1 }
              }
            });
          }
        }
      }
    }
  });

  return issues;
}
