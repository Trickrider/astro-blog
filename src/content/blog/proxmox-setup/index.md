---
title: "Setting up Proxmox for a Home Lab with VLANs and pfSense"
date: "2025-11-08"
excerpt: "Segment your homelab with VLANs on a single-NIC Proxmox host and pfSense as the virtual router."
cover: ./image.png
---
## Introduction

A homelab is more than virtualization—it’s about **network design**. With only one network interface card (NIC) it’s tempting to keep a flat network, but flat networks mix all devices together and are hard to secure. **Virtual LANs (VLANs)** carve a physical network into isolated broadcast domains; a VLAN‑aware switch tags frames so VLAN 10 stays separate from VLAN 20[virtualizationhowto.com](https://www.virtualizationhowto.com/2023/12/proxmox-vlan-configuration-management-ip-bridge-and-virtual-machines/#:~:text=What%20are%20VLANs%3F). In this tutorial you’ll build a **virtual router** with pfSense on Proxmox using a single Ethernet port. By enabling VLAN tagging on Proxmox’s bridge, configuring a trunk port on your switch and setting up pfSense to route between VLANs and the internet, you’ll create a flexible segmented network on compact hardware.

## Prerequisites

- **Hardware:** A Proxmox VE 8.x host with a single Ethernet port. The default bridge (vmbr0) functions as a virtual switch [virtualizationhowto.com](https://www.virtualizationhowto.com/2023/12/proxmox-vlan-configuration-management-ip-bridge-and-virtual-machines/#:~:text=Linux%20Bridge%3A%C2%A0A%20Linux%20bridge%20enables,as%20a%20single%20network%20device).

- **Managed switch:** Must support 802.1Q tagging; configure the port to Proxmox as a **trunk** carrying multiple VLANs while leaving other ports as access for individual devices [virtualizationhowto.com](https://www.virtualizationhowto.com/2025/10/home-lab-networking-101-vlans-subnets-and-segmentation-for-beginners/#:~:text=There%20are%20two%20key%20types,how%20those%20come%20into%20play).

- **pfSense ISO:** Download the latest pfSense Community Edition and upload it to Proxmox.

- **VLAN plan:** Decide which VLANs you need (e.g., 10 = management, 20 = servers, 30 = IoT) and align your IP addressing scheme accordingly (10.1.10.0/24 for VLAN 10, 10.1.20.0/24 for VLAN 20, etc.)[virtualizationhowto.com](https://www.virtualizationhowto.com/2025/10/home-lab-networking-101-vlans-subnets-and-segmentation-for-beginners/#:~:text=,0%2F24).

- **Physical network:** Tag the Proxmox switch port for all VLANs you intend to use and ensure the WAN VLAN reaches your internet gateway; trunk ports carry tagged traffic while access ports send untagged frames [virtualizationhowto.com](https://www.virtualizationhowto.com/2025/10/home-lab-networking-101-vlans-subnets-and-segmentation-for-beginners/#:~:text=There%20are%20two%20key%20types,how%20those%20come%20into%20play).

## Installing Proxmox (brief recap)

If you’re starting from scratch, download the Proxmox VE installer and install it on your hardware. During installation you assign a static IP to the default Linux bridge (vmbr0). This bridge ties your physical NIC to the Proxmox host and its virtual machines. Once installed, log in to the **Proxmox Web UI**.

> **Tip:** The network configuration lives in /etc/network/interfaces. The default entry for the bridge looks similar to:

auto vmbr0

iface vmbr0 inet static

address 10.1.149.52/24

gateway 10.1.149.1

bridge-ports enp1s0

bridge-stp off

bridge-fd 0

The key is that vmbr0 bridges the physical port (enp1s0) to the rest of the system [virtualizationhowto.com](https://www.virtualizationhowto.com/2025/01/proxmox-network-configuration-for-beginners-including-vlans/#:~:text=You%20can%20change%20the%C2%A0IP%20address%C2%A0that,UI%20and%20then%20restart%20networking). We’ll modify this file later to make the bridge VLAN‑aware.

## Creating VLANs and Making the Bridge VLAN‑aware

Proxmox can forward 802.1Q traffic when its bridge is VLAN‑aware. In the web UI, edit vmbr0 and tick **VLAN aware** [virtualizationhowto.com](https://www.virtualizationhowto.com/2023/12/proxmox-vlan-configuration-management-ip-bridge-and-virtual-machines/#:~:text=Make%20the%20default%20Proxmox%20VE,aware), then restart networking. This turns vmbr0 into a trunk that accepts VLAN IDs 2–4094[virtualizationhowto.com](https://www.virtualizationhowto.com/2023/12/proxmox-vlan-configuration-management-ip-bridge-and-virtual-machines/#:~:text=Make%20the%20default%20Proxmox%20VE,aware). You can define specific VLANs by editing /etc/network/interfaces and adding bridge‑vlan‑aware yes with a list of allowed IDs [virtualizationhowto.com](https://www.virtualizationhowto.com/2025/01/proxmox-network-configuration-for-beginners-including-vlans/#:~:text=Making%20your%20Linux%20Bridge%20VLAN,aware). Create sub‑interfaces such as vmbr0.10 for the management network and assign IPs there. Once configured, restart networking or reboot.

### Configure the switch port

Your Proxmox host connects to a managed switch. Configure the switch port as a **trunk**, tagging all VLANs you plan to use. Without matching tags on the switch, frames carrying VLAN IDs will be dropped [virtualizationhowto.com](https://www.virtualizationhowto.com/2023/12/proxmox-vlan-configuration-management-ip-bridge-and-virtual-machines/#:~:text=One%20point%20to%20note%20at,the%20frames%20will%20be%20discarded). Access ports on the switch should be set to the appropriate VLAN for devices that don’t tag frames (like a laptop on VLAN 20).

## Installing pfSense on Proxmox

pfSense will act as your **virtual router**, receiving tagged traffic from vmbr0 and routing between VLANs and the internet. Upload the pfSense ISO to Proxmox, create a VM using the ISO with the **q35** machine type and **VirtIO** drivers [docs.netgate.com](https://docs.netgate.com/pfsense/en/latest/recipes/virtualize-proxmox-ve.html#:~:text=), and allocate around 2 vCPUs and 2–4 GB RAM. Add two network devices: one **WAN** interface attached to the untagged VLAN (the native network) and one **LAN/trunk** interface attached to vmbr0 so pfSense sees the VLAN tags. Boot the VM, skip VLAN assignment by typing n and assign vtnet0 to WAN and vtnet1 to LAN [docs.netgate.com](https://docs.netgate.com/pfsense/en/latest/recipes/virtualize-proxmox-ve.html#:~:text=After%20the%20virtual%20machine%20reboots%2C,a%20prompt%20to%20assign%20interfaces). After installation, disable hardware checksum offload under **System → Advanced → Networking** [docs.netgate.com](https://docs.netgate.com/pfsense/en/latest/recipes/virtualize-proxmox-ve.html#:~:text=Disable%20Hardware%20Checksums%20with%20Proxmox,VE%20VirtIO%C2%B6). You can then browse to pfSense’s web interface at 192.168.1.1 and run the setup wizard.

## Creating VLANs in pfSense

In pfSense, each VLAN is treated like a separate interface with its own IP and DHCP scope. Open **Interfaces → Assignments → VLANs** and add a VLAN for each network by selecting the LAN/trunk interface (vtnet1), entering the VLAN tag (e.g., 10 or 20) and giving it a description [docs.netgate.com](https://docs.netgate.com/pfsense/en/latest/vlan/configuration.html#:~:text=To%20configure%20VLANs%20in%20the,firewall%20GUI). After adding your VLANs, return to **Interface Assignments** and assign each VLAN from the *Available Ports* list [docs.netgate.com](https://docs.netgate.com/pfsense/en/latest/vlan/configuration.html#:~:text=To%20assign%20the%20VLANs%20to,interfaces)—this creates OPT interfaces. Enable each interface, name it (e.g., LAN10_MGMT), assign a static IP (10.1.10.1/24 for VLAN 10, 10.1.20.1/24 for VLAN 20) and optionally enable DHCP. pfSense will now route traffic between VLANs, but inter‑VLAN traffic is blocked by default. To allow communication, add firewall rules under **Firewall → Rules** on each interface: create a pass rule that allows traffic from the network to any destination. You can refine these rules later to restrict IoT devices or servers from accessing management networks [virtualizationhowto.com](https://www.virtualizationhowto.com/2025/10/home-lab-networking-101-vlans-subnets-and-segmentation-for-beginners/#:~:text=Network%20segmentation%20and%20why%20it,matters%20in%20the%20home%20lab).

## Connecting Virtual Machines to VLANs

When you create virtual machines for your homelab, their network interfaces need VLAN tags so they attach to the correct subnet. Proxmox exposes a **VLAN Tag** field when adding a NIC to a VM. For example, to place a web server on VLAN 20:

1.  In the VM’s **Hardware** tab, click **Add → Network Device**.

2.  Choose **Bridge:** vmbr0 and set **VLAN Tag:** 20. Keep the model as VirtIO.

3.  Boot the VM and set its IP (or let pfSense’s DHCP hand one out). The server will now be on the 10.1.20.0/24 network and pfSense will route its traffic through the VLAN‑aware bridge [virtualizationhowto.com](https://www.virtualizationhowto.com/2025/01/proxmox-network-configuration-for-beginners-including-vlans/#:~:text=VM%20with%20VLAN%20tag).

Repeat the process for other VMs, assigning the appropriate VLAN tag. Ensure the switch port remains a trunk so all VLANs reach the host [virtualizationhowto.com](https://www.virtualizationhowto.com/2025/10/home-lab-networking-101-vlans-subnets-and-segmentation-for-beginners/#:~:text=There%20are%20two%20key%20types,how%20those%20come%20into%20play).

## Testing and Conclusion

At this point your homelab networking stack is fully virtualized and segmented. You’ve enabled VLAN tagging on Proxmox, configured the Linux bridge to accept multiple VLANs, and created VLAN subinterfaces for management. pfSense runs as a VM with a trunk port, and you created VLAN interfaces inside pfSense for each subnet [docs.netgate.com](https://docs.netgate.com/pfsense/en/latest/vlan/configuration.html#:~:text=To%20configure%20VLANs%20in%20the,firewall%20GUI). Firewall rules now allow or restrict traffic between those networks.

To test the setup:

1.  Spin up a new VM, attach its NIC to vmbr0 and tag it for VLAN 20. Confirm it receives a 10.1.20.x address from pfSense’s DHCP.

2.  Ping pfSense’s gateway (e.g., 10.1.20.1) and verify connectivity. Then ping another VLAN gateway (e.g., 10.1.10.1) to test inter‑VLAN routing—this should succeed or fail depending on your firewall rules.

3.  Access the internet from the VM to ensure pfSense is correctly routing outbound traffic through the WAN interface.

By combining **Proxmox** with **pfSense** and **VLANs**, you’ve created an efficient homelab using a single NIC. This setup mirrors enterprise network design—segmented, secure and highly flexible. You can easily add more VLANs, services or even VPNs without adding more physical hardware. Enjoy exploring your new homelab!
